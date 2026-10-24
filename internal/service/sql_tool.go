// @file internal/service/sql_tool.go
// @description SQL 查询工具服务接口定义与注册。

package service

import (
	"context"

	"opsboard-backend/internal/model"
)

// ISqlTool SQL 查询工具服务接口。
type ISqlTool interface {
	// Query 执行 SQL（SELECT/WITH/EXPLAIN 查询与 INSERT/UPDATE/DELETE 变更，多条以分号分隔），
	// 逐条执行并分别返回结果集；含变更时整体在一个事务内完成。
	Query(ctx context.Context, sqlText, requestId string) (*model.QueryResponse, error)
	// HasWriteStatement 判断输入中是否包含数据变更语句（用于写权限校验）。
	HasWriteStatement(sqlText string) bool
	// Cancel 取消执行中的查询（按 requestId），返回是否成功登记取消。
	Cancel(requestId string) bool
	// GetMeta 读取元数据缓存（未就绪时触发一次加载）。
	GetMeta(ctx context.Context) (*model.MetaResponse, error)
	// RefreshMeta 刷新元数据缓存并返回最新数据。
	RefreshMeta(ctx context.Context) (*model.MetaResponse, error)
	// GetConnection 返回当前数据库连接信息（库名/版本/状态）。
	GetConnection(ctx context.Context) *model.ConnectionInfo
	// WarmupMetadata 启动时异步预热元数据缓存（失败仅记录日志，不阻塞）。
	WarmupMetadata(ctx context.Context)
	// InsertData 新增单行（跳过自增列与未提供值列），返回受影响行数。
	InsertData(ctx context.Context, userID, table string, values map[string]interface{}) (*model.WriteResult, error)
	// UpdateData 更新单行（乐观锁：有 version 列用 version 比对，否则按被改字段原值比对）。
	UpdateData(ctx context.Context, userID, table string, pk, original, changes map[string]interface{}) (*model.WriteResult, error)
	// DeleteData 删除单行/多行（按主键批量）。
	DeleteData(ctx context.Context, userID, table string, pks []map[string]interface{}) (*model.WriteResult, error)
	// BulkUpdateData 批量更新（多行统一设为同一值）。
	BulkUpdateData(ctx context.Context, userID, table string, pks []map[string]interface{}, changes map[string]interface{}) (*model.WriteResult, error)
	// ExportAudit 记录前端结果导出行为（复用 audit_logs）。
	ExportAudit(ctx context.Context, userID, table string, rowCount, resultIndex int) error
}

var (
	localSqlTool ISqlTool
)

// SqlTool 获取已注册的 SQL 工具服务实现。
func SqlTool() ISqlTool {
	if localSqlTool == nil {
		panic("implement not found for interface ISqlTool, forgot register?")
	}
	return localSqlTool
}

// RegisterSqlTool 注册 SQL 工具服务实现。
func RegisterSqlTool(i ISqlTool) {
	localSqlTool = i
}
