// @file internal/logic/sql_tool/metadata.go
// @description 数据库元数据缓存：启动预热、information_schema 加载、RWMutex 内存缓存与表可操作性判定。

package sql_tool

import (
	"context"
	"regexp"
	"strings"
	"sync"
	"time"

	"opsboard-backend/internal/model"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// systemSchemaPrefixes 系统库前缀（禁止读取元数据展示与写操作）。
var systemSchemaPrefixes = []string{
	"information_schema.", "mysql.", "performance_schema.", "sys.",
}

// identifierPattern 合法标识符（用于拼接 SHOW CREATE VIEW 前的双保险校验）。
var identifierPattern = regexp.MustCompile(`^[A-Za-z0-9_$]+$`)

// binaryDataTypes binary/blob 类列的 DATA_TYPE 集合。
var binaryDataTypes = map[string]bool{
	"binary": true, "varbinary": true, "tinyblob": true,
	"blob": true, "mediumblob": true, "longblob": true,
}

// tableInfo 单表缓存信息（含列索引与主键）。
type tableInfo struct {
	Name        string
	Comment     string
	IsView      bool
	Columns     map[string]model.ColumnMeta // key: 列名小写
	OrderedCols []string                    // 列名（按 ORDINAL_POSITION 顺序，原文大小写）
	PkColumns   []string
	HasVersion  bool
}

// metadataCache 元数据内存缓存。
type metadataCache struct {
	mu        sync.RWMutex
	refreshMu sync.Mutex   // 刷新操作串行化
	ready     bool
	database  string
	version   string
	tables    []model.TableMeta
	views     []model.ViewMeta
	index     map[string]*tableInfo // key: 表名小写
}

// metaCache 包级元数据缓存单例。
var metaCache = &metadataCache{index: make(map[string]*tableInfo)}

// Warmup 启动异步预热：失败仅记录日志，不阻塞启动流程。
func (m *metadataCache) Warmup(ctx context.Context) {
	warmCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	if _, err := m.Refresh(warmCtx); err != nil {
		g.Log().Warningf(context.Background(), "[sql-tool] 元数据预热失败（不阻塞启动）: %v", err)
	}
}

// Snapshot 读取缓存快照；缓存未就绪时同步触发一次加载（首请求兜底）。
func (m *metadataCache) Snapshot(ctx context.Context) *model.MetaResponse {
	m.mu.RLock()
	if m.ready {
		resp := &model.MetaResponse{
			Database: m.database,
			Tables:   m.tables,
			Views:    m.views,
		}
		m.mu.RUnlock()
		return resp
	}
	m.mu.RUnlock()
	if resp, err := m.Refresh(ctx); err == nil {
		return resp
	}
	return &model.MetaResponse{Tables: []model.TableMeta{}, Views: []model.ViewMeta{}}
}

// Refresh 从 information_schema 重新加载当前库的表/视图/字段并替换缓存。
func (m *metadataCache) Refresh(ctx context.Context) (*model.MetaResponse, error) {
	m.refreshMu.Lock()
	defer m.refreshMu.Unlock()

	db := g.DB()
	dbName, err := db.GetValue(ctx, "SELECT DATABASE()")
	if err != nil {
		return nil, err
	}
	version, err := db.GetValue(ctx, "SELECT VERSION()")
	if err != nil {
		return nil, err
	}

	tableRows, err := db.GetAll(ctx,
		"SELECT TABLE_NAME, TABLE_TYPE, TABLE_COMMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME",
		dbName.String())
	if err != nil {
		return nil, err
	}
	columnRows, err := db.GetAll(ctx,
		"SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, DATA_TYPE, IS_NULLABLE, COLUMN_KEY, COLUMN_DEFAULT, COLUMN_COMMENT, EXTRA "+
			"FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, ORDINAL_POSITION",
		dbName.String())
	if err != nil {
		return nil, err
	}

	// 组装表/列结构
	index := make(map[string]*tableInfo)
	var tables []model.TableMeta
	var views []model.ViewMeta
	viewNames := make([]string, 0)
	for _, row := range tableRows {
		name := row["TABLE_NAME"].String()
		tableType := row["TABLE_TYPE"].String()
		comment := row["TABLE_COMMENT"].String()
		info := &tableInfo{
			Name:    name,
			Comment: comment,
			IsView:  tableType == "VIEW",
			Columns: make(map[string]model.ColumnMeta),
		}
		index[strings.ToLower(name)] = info
		if info.IsView {
			views = append(views, model.ViewMeta{Name: name, Comment: comment})
			viewNames = append(viewNames, name)
		} else {
			tables = append(tables, model.TableMeta{Name: name, Comment: comment, Columns: []model.ColumnMeta{}})
		}
	}
	for _, row := range columnRows {
		info, ok := index[strings.ToLower(row["TABLE_NAME"].String())]
		if !ok {
			continue
		}
		meta := buildColumnMeta(row)
		info.Columns[strings.ToLower(meta.Name)] = meta
		info.OrderedCols = append(info.OrderedCols, meta.Name)
		if meta.Pk {
			info.PkColumns = append(info.PkColumns, meta.Name)
		}
		if strings.EqualFold(meta.Name, "version") {
			info.HasVersion = true
		}
	}
	// 填充表列列表（保持 ORDINAL_POSITION 顺序）
	for i := range tables {
		if info, ok := index[strings.ToLower(tables[i].Name)]; ok {
			tables[i].Columns = orderedColumns(info)
		}
	}
	// 视图定义
	for i := range views {
		definition := loadViewDefinition(ctx, viewNames[i])
		views[i].Definition = definition
	}

	resp := &model.MetaResponse{
		Database: dbName.String(),
		Tables:   tables,
		Views:    views,
	}
	if resp.Tables == nil {
		resp.Tables = []model.TableMeta{}
	}
	if resp.Views == nil {
		resp.Views = []model.ViewMeta{}
	}

	m.mu.Lock()
	m.ready = true
	m.database = dbName.String()
	m.version = version.String()
	m.tables = tables
	m.views = views
	m.index = index
	m.mu.Unlock()
	return resp, nil
}

// DatabaseName 返回缓存中的当前库名（缓存未就绪时返回空串）。
func (m *metadataCache) DatabaseName() string {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.database
}

// Connection 返回连接信息；缓存未就绪时现场探测。
func (m *metadataCache) Connection(ctx context.Context) *model.ConnectionInfo {
	m.mu.RLock()
	ready, database, version := m.ready, m.database, m.version
	m.mu.RUnlock()
	if ready && database != "" {
		return &model.ConnectionInfo{Database: database, Version: version, Status: "connected"}
	}
	db := g.DB()
	dbName, err := db.GetValue(ctx, "SELECT DATABASE()")
	if err != nil {
		return &model.ConnectionInfo{Status: "unavailable"}
	}
	ver, _ := db.GetValue(ctx, "SELECT VERSION()")
	return &model.ConnectionInfo{Database: dbName.String(), Version: ver.String(), Status: "connected"}
}

// IsEditableTable 判定表是否允许通过写接口操作：
// 当前库 BASE TABLE、非系统库，且缓存已就绪。
func (m *metadataCache) IsEditableTable(name string) bool {
	normalized := strings.ToLower(strings.TrimSpace(name))
	for _, prefix := range systemSchemaPrefixes {
		if strings.HasPrefix(normalized, prefix) {
			return false
		}
	}
	if idx := strings.IndexByte(normalized, '.'); idx >= 0 {
		normalized = normalized[idx+1:]
	}
	if normalized == "" {
		return false
	}
	m.mu.RLock()
	defer m.mu.RUnlock()
	if !m.ready {
		return false
	}
	info, ok := m.index[normalized]
	return ok && !info.IsView
}

// lookupTable 按表名取缓存信息（表名大小写不敏感）。
func (m *metadataCache) lookupTable(name string) *tableInfo {
	normalized := strings.ToLower(strings.TrimSpace(name))
	if idx := strings.IndexByte(normalized, '.'); idx >= 0 {
		normalized = normalized[idx+1:]
	}
	m.mu.RLock()
	defer m.mu.RUnlock()
	if !m.ready {
		return nil
	}
	return m.index[normalized]
}

// buildColumnMeta 从 information_schema.COLUMNS 行构造列元数据。
func buildColumnMeta(row gdb.Record) model.ColumnMeta {
	dataTypeName := row["DATA_TYPE"].String()
	nullable := strings.EqualFold(row["IS_NULLABLE"].String(), "YES")
	pk := strings.EqualFold(row["COLUMN_KEY"].String(), "PRI")
	autoInc := strings.Contains(strings.ToUpper(row["EXTRA"].String()), "AUTO_INCREMENT")
	binary := binaryDataTypes[strings.ToLower(dataTypeName)]
	generated := strings.Contains(strings.ToUpper(row["EXTRA"].String()), "GENERATED")
	def := row["COLUMN_DEFAULT"]
	var defaultVal *string
	if !def.IsNil() {
		v := def.String()
		defaultVal = &v
	}
	var commentVal *string
	if c := row["COLUMN_COMMENT"].String(); c != "" {
		commentVal = &c
	}
	return model.ColumnMeta{
		Name:          row["COLUMN_NAME"].String(),
		Type:          row["COLUMN_TYPE"].String(),
		Nullable:      nullable,
		Key:           row["COLUMN_KEY"].String(),
		Default:       defaultVal,
		Comment:       commentVal,
		Extra:         row["EXTRA"].String(),
		Editable:      !pk && !autoInc && !binary && !generated,
		Pk:            pk,
		AutoIncrement: autoInc,
		Binary:        binary,
	}
}

// orderedColumns 按 ORDINAL_POSITION 顺序导出列元数据列表。
func orderedColumns(info *tableInfo) []model.ColumnMeta {
	cols := make([]model.ColumnMeta, 0, len(info.OrderedCols))
	for _, name := range info.OrderedCols {
		if meta, ok := info.Columns[strings.ToLower(name)]; ok {
			cols = append(cols, meta)
		}
	}
	return cols
}

// loadViewDefinition 加载视图定义（SHOW CREATE VIEW 的 AS 之后部分）。
func loadViewDefinition(ctx context.Context, viewName string) string {
	if !identifierPattern.MatchString(viewName) {
		return ""
	}
	val, err := g.DB().GetValue(ctx, "SHOW CREATE VIEW `"+viewName+"`")
	if err != nil {
		g.Log().Warningf(ctx, "[sql-tool] 加载视图定义失败: %s, err: %v", viewName, err)
		return ""
	}
	createSql := strings.TrimSpace(val.String())
	// 剥离 "CREATE ... VIEW `name` AS " 前缀，仅保留查询体
	upper := strings.ToUpper(createSql)
	if idx := strings.Index(upper, " AS "); idx >= 0 {
		return strings.TrimSpace(createSql[idx+4:])
	}
	return createSql
}
