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
	IErrorLog interface {
		// ReportError 写入一条错误日志，包含字段截断与上下文容错
		ReportError(ctx context.Context, entry *entity.ErrorLogs) error
		// RecordBackendError 记录后端自捕获的错误，写入失败仅记录日志
		RecordBackendError(ctx context.Context, entry *entity.ErrorLogs)
		// GetPaginatedErrorLogs 分页获取错误日志，包含用户显示名
		GetPaginatedErrorLogs(ctx context.Context, page int, pageSize int, searchParams *model.ErrorLogSearchParams) (*model.PaginatedErrorLogsResult, error)
		// GetErrorLogById 获取单条错误日志详情，包含用户显示名
		GetErrorLogById(ctx context.Context, id int) (*model.ErrorLogWithUser, error)
	}
)

var (
	localErrorLog IErrorLog
)

func ErrorLog() IErrorLog {
	if localErrorLog == nil {
		panic("implement not found for interface IErrorLog, forgot register?")
	}
	return localErrorLog
}

func RegisterErrorLog(i IErrorLog) {
	localErrorLog = i
}
