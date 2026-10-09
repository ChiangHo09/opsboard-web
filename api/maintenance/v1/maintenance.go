// Package v1 维护任务模块 API 协议定义。
//
// @package v1
// @file api/maintenance/v1/maintenance.go
// @description 定义维护任务相关的查询、标记完成及附件管理的 API 请求和响应结构。
package v1

import (
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// GetMaintenanceTaskListReq 定义获取维护任务列表的请求结构
type GetMaintenanceTaskListReq struct {
	g.Meta    `path:"/maintenance/list" method:"get" tags:"Maintenance" summary:"获取维护任务列表"`
	Page      int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize  int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	ID        string `json:"id"`
	Target    string `json:"target"`
	Type      string `json:"type"`
	Status    string `json:"status"`
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
	Keyword   string `json:"keyword"`
}

// MaintenanceTargetInput 定义创建或更新时的维护目标结构
type MaintenanceTargetInput struct {
	TargetType string `json:"targetType" v:"required#目标类型不能为空"`
	TargetID   string `json:"targetId" v:"required#目标ID不能为空"`
	TargetName string `json:"targetName" v:"required#目标名称不能为空"`
}

// GetMaintenanceTaskListRes defines the response structure for retrieving a list of maintenance tasks.
type GetMaintenanceTaskListRes struct {
	Total int                             `json:"total"`
	Data  []entity.MaintenanceWithDetails `json:"data"`
}

// CreateMaintenanceTaskReq defines the request structure for creating a new maintenance task.
type CreateMaintenanceTaskReq struct {
	g.Meta          `path:"/maintenance" method:"post" tags:"Maintenance" summary:"获取维护任务列表"`
	TaskName        string                   `json:"taskName" v:"required#任务名称不能为空"`
	TaskType        string                   `json:"taskType" v:"required#任务类型不能为空"`
	Targets         []MaintenanceTargetInput `json:"targets"`
	Status          string                   `json:"status" v:"required#状态不能为空"`
	BackupStartDate *gtime.Time              `json:"backupStartDate"`
	BackupEndDate   *gtime.Time              `json:"backupEndDate"`
	BackupPath      string                   `json:"backupPath"`
	TaskDetail      string                   `json:"taskDetail"`
	CreatedAt       *gtime.Time              `json:"createdAt"`
}

type UpdateMaintenanceTaskReq struct {
	g.Meta          `path:"/maintenance/:id" method:"put" tags:"Maintenance" summary:"更新维护任务"`
	ID              string                   `json:"id" v:"required#ID不能为空"`
	TaskName        string                   `json:"taskName" v:"required#任务名称不能为空"`
	TaskType        string                   `json:"taskType" v:"required#任务类型不能为空"`
	Targets         []MaintenanceTargetInput `json:"targets"`
	Status          string                   `json:"status" v:"required#状态不能为空"`
	BackupStartDate *gtime.Time              `json:"backupStartDate"`
	BackupEndDate   *gtime.Time              `json:"backupEndDate"`
	BackupPath      string                   `json:"backupPath"`
	TaskDetail      string                   `json:"taskDetail"`
	CreatedAt       *gtime.Time              `json:"createdAt"`
	Version         *int                     `json:"version"`
}

type UpdateMaintenanceTaskRes struct {
	// 保存后的新版本号（version），前端需用它覆盖本地版本，否则下次保存会误报乐观锁冲突
	Version int `json:"version"`
}

type DeleteMaintenanceTaskReq struct {
	g.Meta `path:"/maintenance/:id" method:"delete" tags:"Maintenance" summary:"删除维护任务"`
	ID     string `json:"id" v:"required#ID不能为空"`
}

type DeleteMaintenanceTaskRes struct{}

type CompleteMaintenanceTaskReq struct {
	g.Meta `path:"/maintenance/:id/complete" method:"put" tags:"Maintenance" summary:"标记维护任务为完成"`
	ID     string `json:"id" v:"required#ID不能为空"`
}

type CompleteMaintenanceTaskRes struct{}

type UncompleteMaintenanceTaskReq struct {
	g.Meta `path:"/maintenance/:id/uncomplete" method:"put" tags:"Maintenance" summary:"标记维护任务为挂起"`
	ID     string `json:"id" v:"required#ID不能为空"`
}

type UncompleteMaintenanceTaskRes struct{}

// GetMaintenanceStatsReq 维护任务按日聚合统计请求。
type GetMaintenanceStatsReq struct {
	g.Meta    `path:"/maintenance/stats" method:"get" tags:"Maintenance" summary:"维护任务按日聚合统计"`
	StartTime string `json:"startTime"`
	EndTime   string `json:"endTime"`
}

// GetMaintenanceStatsRes 维护任务按日聚合统计响应（date: yyyy-MM-dd, count）。
type GetMaintenanceStatsRes struct {
	Data []model.DayCount `json:"data"`
}
