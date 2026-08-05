// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model"
)

type (
	IAudit interface {
		// CreateLog 创建一条新的审计日志记录。
		// 它在一个新的 goroutine 中运行，以避免阻塞调用者。
		CreateLog(ctx context.Context, userID string, action string, details model.LogDetails)
		// GetPaginatedAuditLogs 分页获取操作日志，包含用户信息
		GetPaginatedAuditLogs(ctx context.Context, page int, pageSize int, userId string, action string) (*model.PaginatedAuditLogsResult, error)
		// GetAuditLog 获取单条审计日志详情，包含用户信息
		GetAuditLog(ctx context.Context, id int) (*model.AuditLogWithUser, error)
	}
)

var (
	localAudit IAudit
)

func Audit() IAudit {
	if localAudit == nil {
		panic("implement not found for interface IAudit, forgot register?")
	}
	return localAudit
}

func RegisterAudit(i IAudit) {
	localAudit = i
}
