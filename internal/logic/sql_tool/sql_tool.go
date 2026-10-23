// @file internal/logic/sql_tool/sql_tool.go
// @description SQL 查询工具服务逻辑实现入口：组装接口实现并注册到 service 层。

package sql_tool

import (
	"context"

	"opsboard-backend/internal/model"
	"opsboard-backend/internal/service"
)

type sSqlTool struct{}

func init() {
	service.RegisterSqlTool(New())
}

// New 创建 SQL 工具服务实现。
func New() service.ISqlTool {
	return &sSqlTool{}
}

// Cancel 取消执行中的查询。
func (s *sSqlTool) Cancel(requestId string) bool {
	return queryRegistry.Cancel(requestId)
}

// GetMeta 读取元数据缓存（未就绪时触发一次加载）。
func (s *sSqlTool) GetMeta(ctx context.Context) (*model.MetaResponse, error) {
	return metaCache.Snapshot(ctx), nil
}

// RefreshMeta 刷新元数据缓存并返回最新数据。
func (s *sSqlTool) RefreshMeta(ctx context.Context) (*model.MetaResponse, error) {
	return metaCache.Refresh(ctx)
}

// GetConnection 返回当前数据库连接信息。
func (s *sSqlTool) GetConnection(ctx context.Context) *model.ConnectionInfo {
	return metaCache.Connection(ctx)
}

// WarmupMetadata 启动时异步预热元数据缓存。
func (s *sSqlTool) WarmupMetadata(ctx context.Context) {
	metaCache.Warmup(ctx)
}
