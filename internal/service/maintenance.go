// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	v1 "opsboard-backend/api/maintenance/v1"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
)

type (
	IMaintenance interface {
		GetPaginatedMaintenanceTasks(ctx context.Context, page int, pageSize int, params model.MaintenanceSearchParams) (*model.PaginatedMaintenanceTasksResult, error)
		GetMaintenanceTaskByID(ctx context.Context, id string) (*entity.MaintenanceWithDetails, error)
		CreateMaintenanceTask(ctx context.Context, req *v1.CreateMaintenanceTaskReq) (int64, error)
		UpdateMaintenanceTask(ctx context.Context, id string, req *v1.UpdateMaintenanceTaskReq) (int, error)
		DeleteMaintenanceTaskByID(ctx context.Context, id string) error
		MarkTaskAsCompleted(ctx context.Context, id string) error
		MarkTaskAsPending(ctx context.Context, id string) error
		GetMaintenanceStatsByDay(ctx context.Context, startTime string, endTime string) ([]model.DayCount, error)
	}
)

var (
	localMaintenance IMaintenance
)

func Maintenance() IMaintenance {
	if localMaintenance == nil {
		panic("implement not found for interface IMaintenance, forgot register?")
	}
	return localMaintenance
}

func RegisterMaintenance(i IMaintenance) {
	localMaintenance = i
}
