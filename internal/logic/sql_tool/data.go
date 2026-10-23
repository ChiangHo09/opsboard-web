// @file internal/logic/sql_tool/data.go
// @description 图形化数据编辑：单表插入/更新/删除/批量更新，统一表与列安全校验、乐观锁与审计。

package sql_tool

import (
	"context"
	"strings"

	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// resolveEditableTable 校验目标表允许写操作，返回其缓存信息（含列元数据与主键列）。
func resolveEditableTable(table string) (*tableInfo, error) {
	if !metaCache.IsEditableTable(table) {
		return nil, codes.WithDetail(codes.SqlToolTableNotAllowed, table)
	}
	info := metaCache.lookupTable(table)
	if info == nil {
		return nil, codes.WithDetail(codes.SqlToolTableNotAllowed, table)
	}
	return info, nil
}

// lookupColumn 按列名（大小写不敏感）取列元数据。
func lookupColumn(info *tableInfo, name string) (model.ColumnMeta, bool) {
	cm, ok := info.Columns[strings.ToLower(strings.TrimSpace(name))]
	return cm, ok
}

// buildSafePk 校验主键 map：列必须全部属于表主键且完整覆盖主键列，
// 返回使用规范列名的安全主键值。
func buildSafePk(info *tableInfo, pk map[string]interface{}) (map[string]interface{}, error) {
	if len(pk) == 0 {
		return nil, codes.WithDetail(codes.InvalidParams, "主键不能为空")
	}
	safe := make(map[string]interface{}, len(pk))
	for _, pkCol := range info.PkColumns {
		cm, ok := lookupColumn(info, pkCol)
		if !ok {
			return nil, codes.WithDetail(codes.SqlToolTableNotAllowed, info.Name)
		}
		v, exists := pk[pkCol]
		if !exists {
			// 兼容前端提交大小写不一致的列名
			for k, kv := range pk {
				if strings.EqualFold(k, pkCol) {
					v, exists = kv, true
					break
				}
			}
		}
		if !exists {
			return nil, codes.WithDetail(codes.InvalidParams, "主键缺少列: "+pkCol)
		}
		safe[cm.Name] = v
	}
	if len(safe) != len(pk) {
		return nil, codes.WithDetail(codes.InvalidParams, "主键包含非主键列")
	}
	return safe, nil
}

// buildSafeChanges 校验变更列：不允许主键/自增/binary/生成列，返回规范列名的新值。
func buildSafeChanges(info *tableInfo, changes map[string]interface{}) (map[string]interface{}, error) {
	if len(changes) == 0 {
		return nil, codes.WithDetail(codes.InvalidParams, "变更内容不能为空")
	}
	safe := make(map[string]interface{}, len(changes))
	for name, value := range changes {
		cm, ok := lookupColumn(info, name)
		if !ok {
			return nil, codes.WithDetail(codes.SqlToolColumnNotAllowed, name)
		}
		if cm.Pk || cm.AutoIncrement || cm.Binary || strings.Contains(strings.ToUpper(cm.Extra), "GENERATED") {
			return nil, codes.WithDetail(codes.SqlToolColumnNotAllowed, cm.Name)
		}
		safe[cm.Name] = value
	}
	return safe, nil
}

// InsertData 新增单行：跳过自增列与未提供值列，成功后写审计。
func (s *sSqlTool) InsertData(ctx context.Context, userID, table string, values map[string]interface{}) (*model.WriteResult, error) {
	info, err := resolveEditableTable(table)
	if err != nil {
		return nil, err
	}
	data := g.Map{}
	for name, value := range values {
		cm, ok := lookupColumn(info, name)
		if !ok {
			return nil, codes.WithDetail(codes.SqlToolColumnNotAllowed, name)
		}
		// 自增列与生成列由数据库维护，直接跳过
		if cm.AutoIncrement || strings.Contains(strings.ToUpper(cm.Extra), "GENERATED") {
			continue
		}
		if cm.Binary {
			return nil, codes.WithDetail(codes.SqlToolColumnNotAllowed, cm.Name)
		}
		data[cm.Name] = value
	}
	if len(data) == 0 {
		return nil, codes.InvalidParams
	}

	res, err := g.Model(info.Name).Ctx(ctx).Data(data).Insert()
	if err != nil {
		g.Log().Errorf(ctx, "[sql-tool] insert 执行失败: table=%s, err: %v", info.Name, err)
		return nil, codes.SqlToolExecutionFailed
	}
	affected, _ := res.RowsAffected()

	service.Audit().CreateLog(ctx, userID, "sql.data.insert", g.Map{
		"table":        info.Name,
		"values":       data,
		"affectedRows": affected,
	})
	return &model.WriteResult{AffectedRows: affected}, nil
}

// UpdateData 更新单行，乐观锁双策略：
// 表含 version 列且原值携带 version 时按 version 比对（并递增版本号），
// 否则按「主键 + 各被改字段原值」比对；受影响 0 行返回乐观锁冲突。
func (s *sSqlTool) UpdateData(ctx context.Context, userID, table string, pk, original, changes map[string]interface{}) (*model.WriteResult, error) {
	info, err := resolveEditableTable(table)
	if err != nil {
		return nil, err
	}
	safePk, err := buildSafePk(info, pk)
	if err != nil {
		return nil, err
	}
	setData, err := buildSafeChanges(info, changes)
	if err != nil {
		return nil, err
	}

	m := g.Model(info.Name).Ctx(ctx)
	for col, v := range safePk {
		m = m.Where(col, v)
	}

	versionLocked := false
	if info.HasVersion {
		if origVersion, ok := original[utility.VersionColumn]; ok && origVersion != nil {
			versionLocked = true
			m = m.Where(utility.VersionColumn, origVersion)
			// 乐观锁通过后递增版本号
			setData[utility.VersionColumn] = gdb.Raw(utility.VersionColumn + " + 1")
		}
	}
	if !versionLocked {
		// 无 version 依赖时按被改字段原值比对（NULL 用 IS NULL）
		for name := range changes {
			cm, ok := lookupColumn(info, name)
			if !ok {
				return nil, codes.WithDetail(codes.SqlToolColumnNotAllowed, name)
			}
			orig, provided := lookupOriginalValue(original, name)
			if !provided {
				return nil, codes.WithDetail(codes.InvalidParams, "缺少字段原值: "+cm.Name)
			}
			if orig == nil {
				m = m.WhereNull(cm.Name)
			} else {
				m = m.Where(cm.Name, orig)
			}
		}
	}

	res, err := m.Data(setData).Update()
	if err != nil {
		g.Log().Errorf(ctx, "[sql-tool] update 执行失败: table=%s, err: %v", info.Name, err)
		return nil, codes.SqlToolExecutionFailed
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return nil, codes.OptimisticLockConflict
	}

	service.Audit().CreateLog(ctx, userID, "sql.data.update", g.Map{
		"table":        info.Name,
		"pk":           safePk,
		"original":     original,
		"changes":      changes,
		"affectedRows": affected,
	})
	return &model.WriteResult{AffectedRows: affected}, nil
}

// DeleteData 删除单行/多行：单主键列走 IN 批量删除，复合主键逐行删除，审计整批记录。
func (s *sSqlTool) DeleteData(ctx context.Context, userID, table string, pks []map[string]interface{}) (*model.WriteResult, error) {
	info, err := resolveEditableTable(table)
	if err != nil {
		return nil, err
	}
	if len(pks) == 0 {
		return nil, codes.InvalidParams
	}
	safePks := make([]map[string]interface{}, 0, len(pks))
	for _, pk := range pks {
		safePk, err := buildSafePk(info, pk)
		if err != nil {
			return nil, err
		}
		safePks = append(safePks, safePk)
	}

	var affected int64
	if len(info.PkColumns) == 1 {
		// 单主键列：一次 IN 批量删除
		colName := ""
		for c := range safePks[0] {
			colName = c
		}
		values := make([]interface{}, 0, len(safePks))
		for _, safePk := range safePks {
			values = append(values, safePk[colName])
		}
		res, err := g.Model(info.Name).Ctx(ctx).WhereIn(colName, values).Delete()
		if err != nil {
			g.Log().Errorf(ctx, "[sql-tool] delete 执行失败: table=%s, err: %v", info.Name, err)
			return nil, codes.SqlToolExecutionFailed
		}
		affected, _ = res.RowsAffected()
	} else {
		// 复合主键：逐行删除
		for _, safePk := range safePks {
			res, err := g.Model(info.Name).Ctx(ctx).Where(safePk).Delete()
			if err != nil {
				g.Log().Errorf(ctx, "[sql-tool] delete 执行失败: table=%s, err: %v", info.Name, err)
				return nil, codes.SqlToolExecutionFailed
			}
			n, _ := res.RowsAffected()
			affected += n
		}
	}

	service.Audit().CreateLog(ctx, userID, "sql.data.delete", g.Map{
		"table":        info.Name,
		"pks":          safePks,
		"affectedRows": affected,
	})
	return &model.WriteResult{AffectedRows: affected}, nil
}

// BulkUpdateData 批量更新：多行统一设为同一值（逐行按主键更新，不做原值比对）。
func (s *sSqlTool) BulkUpdateData(ctx context.Context, userID, table string, pks []map[string]interface{}, changes map[string]interface{}) (*model.WriteResult, error) {
	info, err := resolveEditableTable(table)
	if err != nil {
		return nil, err
	}
	if len(pks) == 0 {
		return nil, codes.InvalidParams
	}
	setData, err := buildSafeChanges(info, changes)
	if err != nil {
		return nil, err
	}
	// 有 version 列时同步递增版本号
	if info.HasVersion {
		setData[utility.VersionColumn] = gdb.Raw(utility.VersionColumn + " + 1")
	}
	safePks := make([]map[string]interface{}, 0, len(pks))
	var affected int64
	for _, pk := range pks {
		safePk, err := buildSafePk(info, pk)
		if err != nil {
			return nil, err
		}
		safePks = append(safePks, safePk)
		res, err := g.Model(info.Name).Ctx(ctx).Where(safePk).Data(setData).Update()
		if err != nil {
			g.Log().Errorf(ctx, "[sql-tool] bulk-update 执行失败: table=%s, err: %v", info.Name, err)
			return nil, codes.SqlToolExecutionFailed
		}
		n, _ := res.RowsAffected()
		affected += n
	}

	service.Audit().CreateLog(ctx, userID, "sql.data.bulk_update", g.Map{
		"table":        info.Name,
		"pks":          safePks,
		"changes":      changes,
		"affectedRows": affected,
	})
	return &model.WriteResult{AffectedRows: affected}, nil
}

// ExportAudit 记录前端结果导出行为。
func (s *sSqlTool) ExportAudit(ctx context.Context, userID, table string, rowCount, resultIndex int) error {
	service.Audit().CreateLog(ctx, userID, "sql.export", g.Map{
		"table":       table,
		"rowCount":    rowCount,
		"resultIndex": resultIndex,
	})
	return nil
}

// lookupOriginalValue 从 original 中取字段原值（兼容大小写不一致的列名）。
func lookupOriginalValue(original map[string]interface{}, name string) (interface{}, bool) {
	if original == nil {
		return nil, false
	}
	if v, ok := original[name]; ok {
		return v, true
	}
	for k, v := range original {
		if strings.EqualFold(k, name) {
			return v, true
		}
	}
	return nil, false
}
