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
	IExcel interface {
		// ExportServers 导出服务器列表
		ExportServers(ctx context.Context, params model.ServerSearchParams) ([]byte, error)
		// ExportChangelogs 导出更新日志
		ExportChangelogs(ctx context.Context, searchParams *model.ChangelogSearchParams) ([]byte, error)
		// ExportMaintenanceTasks 导出维护任务
		ExportMaintenanceTasks(ctx context.Context, params model.MaintenanceSearchParams) ([]byte, error)
	}
)

var (
	localExcel IExcel
)

func Excel() IExcel {
	if localExcel == nil {
		panic("implement not found for interface IExcel, forgot register?")
	}
	return localExcel
}

func RegisterExcel(i IExcel) {
	localExcel = i
}
