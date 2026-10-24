// @file internal/logic/sql_tool/executor.go
// @description 查询执行器：白名单校验、超时与取消、LIMIT 注入、结果集收集与可编辑性元数据填充。

package sql_tool

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"sync"
	"time"

	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// rawDBHandle 原生 *sql.DB 连接句柄（用于保序读取结果列名与原生类型）。
var (
	rawDBOnce   sync.Once
	rawDBHandle *sql.DB
	rawDBErr    error
)

// rawDB 基于默认数据库配置惰性构建共享的原生连接池。
// GoFrame 的 gdb.Result 基于 map 存储会丢失列顺序，SQL 工具需要保序列名与原生扫描类型，
// 因此查询读取走 database/sql 原生通道（连接参数沿用 database.default 配置）。
func rawDB() (*sql.DB, error) {
	rawDBOnce.Do(func() {
		db := g.DB()
		node := db.GetConfig()
		rawDBHandle, rawDBErr = db.Open(node)
		if rawDBErr != nil {
			return
		}
		if node.MaxOpenConnCount > 0 {
			rawDBHandle.SetMaxOpenConns(node.MaxOpenConnCount)
		}
		if node.MaxIdleConnCount > 0 {
			rawDBHandle.SetMaxIdleConns(node.MaxIdleConnCount)
		}
	})
	return rawDBHandle, rawDBErr
}

// queryExecutor 查询/执行共用的数据库句柄（*sql.DB 与 *sql.Tx 均满足）。
type queryExecutor interface {
	QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error)
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
}

// Query 执行 SQL：逐条校验、逐条执行并分别返回结果集。
// 查询语句强制追加 LIMIT（EXPLAIN 除外）；数据变更语句返回受影响行数。
// 含数据变更时整体包裹在单个事务中，任一语句失败即回滚，避免部分生效。
func (s *sSqlTool) Query(ctx context.Context, sqlText, requestId string) (*model.QueryResponse, error) {
	stmts := SplitStatements(sqlText)
	if err := ValidateStatements(sqlText); err != nil {
		return nil, err
	}

	cfg := loadSqlToolConfig(ctx)
	queryCtx, cancel := context.WithTimeout(ctx, cfg.Timeout)
	queryRegistry.Register(requestId, cancel)
	defer queryRegistry.Release(requestId)

	handle, err := rawDB()
	if err != nil {
		g.Log().Errorf(ctx, "[sql-tool] 初始化查询连接失败: %v", err)
		return nil, codes.SqlToolExecutionFailed
	}

	var (
		exec queryExecutor = handle
		tx   *sql.Tx
	)
	if HasWriteStatement(sqlText) {
		tx, err = handle.BeginTx(queryCtx, nil)
		if err != nil {
			return nil, mapQueryError(ctx, err)
		}
		exec = tx
	}

	resp := &model.QueryResponse{Results: []model.ResultSet{}}
	for i, stmt := range stmts {
		rs, execErr := execStatement(queryCtx, exec, stmt, i, cfg)
		if execErr != nil {
			if tx != nil {
				_ = tx.Rollback()
			}
			return nil, execErr
		}
		resp.Results = append(resp.Results, *rs)
	}
	if tx != nil {
		if commitErr := tx.Commit(); commitErr != nil {
			return nil, mapQueryError(ctx, commitErr)
		}
	}

	// 可编辑性判定：仅当恰好一条只读语句且命中纯单表 SELECT
	if len(resp.Results) == 1 && len(stmts) == 1 && !resp.Results[0].Write {
		s.fillEditableInfo(resp, &resp.Results[0], stmts[0])
	}
	return resp, nil
}

// HasWriteStatement 判断输入中是否包含数据变更语句（供控制器做写权限校验）。
func (s *sSqlTool) HasWriteStatement(sqlText string) bool {
	return HasWriteStatement(sqlText)
}

// execStatement 执行单条语句并收集结果集。
// 数据变更语句返回 Write 结果集（受影响行数），查询语句返回行列数据。
func execStatement(ctx context.Context, exec queryExecutor, stmt string, index int, cfg sqlToolConfig) (*model.ResultSet, error) {
	start := gtime.TimestampMilli()

	if IsWriteStatement(stmt) {
		res, err := exec.ExecContext(ctx, stmt)
		if err != nil {
			return nil, mapQueryError(ctx, err)
		}
		affected, _ := res.RowsAffected()
		return &model.ResultSet{
			Index:        index,
			Columns:      []model.ColumnMeta{},
			Rows:         [][]any{},
			RowCount:     int(affected),
			AffectedRows: affected,
			Write:        true,
			ElapsedMs:    gtime.TimestampMilli() - start,
		}, nil
	}

	runSql := stmt
	if !IsExplainStatement(stmt) && !HasLimitToken(stmt) {
		runSql = stmt + " LIMIT " + itoa(cfg.MaxRows)
	}

	rows, err := exec.QueryContext(ctx, runSql)
	if err != nil {
		return nil, mapQueryError(ctx, err)
	}
	defer rows.Close()

	rs := &model.ResultSet{
		Index:   index,
		Columns: []model.ColumnMeta{},
		Rows:    [][]any{},
	}

	// 列元数据（保序）
	if colTypes, ctErr := rows.ColumnTypes(); ctErr == nil {
		for _, ct := range colTypes {
			rs.Columns = append(rs.Columns, model.ColumnMeta{
				Name:   ct.Name(),
				Type:   strings.ToUpper(ct.DatabaseTypeName()),
				Binary: isBinaryDbType(ct.DatabaseTypeName()),
			})
		}
	}

	// 行数据收集：超过 maxRows 停止扫描并标记截断
	scanVals := make([]any, len(rs.Columns))
	ptrs := make([]any, len(rs.Columns))
	for i := range scanVals {
		ptrs[i] = &scanVals[i]
	}
	for rows.Next() {
		if len(rs.Rows) >= cfg.MaxRows {
			rs.Truncated = true
			break
		}
		if err := rows.Scan(ptrs...); err != nil {
			return nil, mapQueryError(ctx, err)
		}
		row := make([]any, len(scanVals))
		for i, v := range scanVals {
			row[i] = convertCellValue(v)
		}
		rs.Rows = append(rs.Rows, row)
	}
	if err := rows.Err(); err != nil {
		return nil, mapQueryError(ctx, err)
	}

	rs.RowCount = len(rs.Rows)
	rs.ElapsedMs = gtime.TimestampMilli() - start
	return rs, nil
}

// fillEditableInfo 对纯单表 SELECT 结果填充可编辑性元数据（表/列/主键/乐观锁标记）。
func (s *sSqlTool) fillEditableInfo(resp *model.QueryResponse, rs *model.ResultSet, stmt string) {
	table, ok := DetectEditable(stmt)
	if !ok {
		return
	}
	info := metaCache.lookupTable(table)
	if info == nil || !metaCache.IsEditableTable(table) {
		return
	}
	// 结果列必须能对应到表元数据（SELECT * / 纯列引用时满足）
	columns := make([]model.ColumnMeta, len(rs.Columns))
	resultColSet := make(map[string]bool, len(rs.Columns))
	for i, c := range rs.Columns {
		cm, found := info.Columns[strings.ToLower(c.Name)]
		if !found {
			return
		}
		merged := cm
		merged.Type = c.Type // 展示层保留执行返回的列类型
		columns[i] = merged
		resultColSet[strings.ToLower(c.Name)] = true
	}
	pkColumns := make([]string, 0, len(info.PkColumns))
	for _, pk := range info.PkColumns {
		if resultColSet[strings.ToLower(pk)] {
			pkColumns = append(pkColumns, pk)
		}
	}
	resp.Columns = columns
	resp.PkColumns = pkColumns
	resp.HasVersion = info.HasVersion
	// 有主键且主键列全部出现在结果中才可编辑
	if len(info.PkColumns) > 0 && len(pkColumns) == len(info.PkColumns) {
		resp.Editable = true
		resp.Table = info.Name
	}
}

// mapQueryError 将数据库层错误脱敏映射为业务错误码（原始错误仅落内部日志）。
func mapQueryError(ctx context.Context, err error) error {
	if errors.Is(err, context.DeadlineExceeded) {
		return codes.SqlToolQueryTimeout
	}
	if errors.Is(err, context.Canceled) {
		return codes.SqlToolQueryCancelled
	}
	g.Log().Errorf(ctx, "[sql-tool] SQL 执行失败: %v", err)
	return codes.SqlToolExecutionFailed
}

// convertCellValue 将原生扫描值转换为可 JSON 序列化的基础类型，
// 长文本按阈值截断（[]byte/BLOB 转 string 展示）。
func convertCellValue(v any) any {
	switch val := v.(type) {
	case nil:
		return nil
	case bool:
		return val
	case int64:
		return val
	case float64:
		return val
	case string:
		return truncateCellValue(val)
	case []byte:
		return truncateCellValue(string(val))
	case time.Time:
		return val.Format("2006-01-02 15:04:05")
	default:
		return truncateCellValue(gtime.New(val).String())
	}
}

// truncateCellValue 超过阈值时按字符截断并附加截断标记。
func truncateCellValue(s string) string {
	runes := []rune(s)
	if len(runes) <= cellValueLimitRunes {
		return s
	}
	return string(runes[:cellValueLimitRunes]) + "…[truncated]"
}

// isBinaryDbType 判断数据库列类型名是否为二进制类型。
func isBinaryDbType(typeName string) bool {
	t := strings.ToUpper(typeName)
	return strings.Contains(t, "BINARY") || strings.Contains(t, "BLOB")
}

// itoa 简单整数转字符串（避免循环内 fmt 开销）。
func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	var buf [20]byte
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}
