// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
)

type (
	IVersionLog interface {
		// GetPaginatedVersionLogs 分页获取版本变更日志，支持按版本号和构建日期范围过滤
		GetPaginatedVersionLogs(ctx context.Context, page, pageSize int, searchParams *model.VersionLogSearchParams) (*model.PaginatedVersionLogsResult, error)
		// GetVersionLog 获取特定版本变更日志
		GetVersionLog(ctx context.Context, id int) (*entity.VersionLogs, error)
		// CreateVersionLog 创建版本变更日志
		CreateVersionLog(ctx context.Context, log *entity.VersionLogs) (int, error)
		// UpdateVersionLog 更新版本变更日志
		UpdateVersionLog(ctx context.Context, log *entity.VersionLogs) error
		// DeleteVersionLog 删除版本变更日志
		DeleteVersionLog(ctx context.Context, id int) error
	}
)

var (
	localVersionLog IVersionLog
)

func VersionLog() IVersionLog {
	if localVersionLog == nil {
		panic("implement not found for interface IVersionLog, forgot register?")
	}
	return localVersionLog
}

func RegisterVersionLog(i IVersionLog) {
	localVersionLog = i
}
