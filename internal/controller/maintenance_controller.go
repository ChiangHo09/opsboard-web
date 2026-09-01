// Package controller 处理与维护任务相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/maintenance_controller.go
// @description 提供维护任务（Maintenance Task）的查询、创建、更新、删除及状态流转接口。
package controller

import (
	v1 "opsboard-backend/api/maintenance/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

// GetMaintenanceTaskList 处理获取维护工单列表的请求，支持多条件筛选及分页
func GetMaintenanceTaskList(r *ghttp.Request) {
	var req *v1.GetMaintenanceTaskListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.MaintenanceSearchParams{
		ID:        req.ID,
		Target:    req.Target,
		Type:      req.Type,
		Status:    req.Status,
		StartTime: req.StartTime,
		EndTime:   req.EndTime,
	}

	result, err := service.Maintenance().GetPaginatedMaintenanceTasks(r.Context(), req.Page, req.PageSize, params)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, result)
}

// GetMaintenanceTaskByID 获取单个维护任务详情
func GetMaintenanceTaskByID(r *ghttp.Request) {
	// [Fix]: 统一使用 r.Get("id") 获取路由参数，避免映射错误
	id := r.Get("id").String()
	if id == "" {
		r.SetError(codes.InvalidParams)
		return
	}

	task, err := service.Maintenance().GetMaintenanceTaskByID(r.Context(), id)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, task)
}

// CreateMaintenanceTask 创建维护任务
func CreateMaintenanceTask(r *ghttp.Request) {
	var req *v1.CreateMaintenanceTaskReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	// 补充操作人 / 发布人，复用请求结构或者在 ctx 里传递。此处在 controller 里附加 ctx 也是一个办法
	// 从 JWT 上下文中获取当前用户 ID，作为发布人 (PublisherId)
	userIDVar := r.GetCtxVar("user_id")
	if !userIDVar.IsEmpty() {
		req.PublisherId = userIDVar.String()
		// 注意：OperatorId 不在创建时设置，仅在执行「标记为完成」操作时写入
	}

	if err := service.Maintenance().CreateMaintenanceTask(r.Context(), req); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// UpdateMaintenanceTask 更新维护任务
func UpdateMaintenanceTask(r *ghttp.Request) {
	var req *v1.UpdateMaintenanceTaskReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	newVersion, err := service.Maintenance().UpdateMaintenanceTask(r.Context(), req.ID, req)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.UpdateMaintenanceTaskRes{Version: newVersion})
}

// DeleteMaintenanceTask ...
func DeleteMaintenanceTask(r *ghttp.Request) {
	var req *v1.DeleteMaintenanceTaskReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	err := service.Maintenance().DeleteMaintenanceTaskByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// CompleteMaintenanceTask 处理将任务标记为“完成”的请求
func CompleteMaintenanceTask(r *ghttp.Request) {
	var req *v1.CompleteMaintenanceTaskReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.Maintenance().MarkTaskAsCompleted(r.Context(), req.ID); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// UncompleteMaintenanceTask 处理将任务标记为“挂起”的请求
func UncompleteMaintenanceTask(r *ghttp.Request) {
	var req *v1.UncompleteMaintenanceTaskReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.Maintenance().MarkTaskAsPending(r.Context(), req.ID); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// ExportMaintenanceTasks 导出维护任务
func ExportMaintenanceTasks(r *ghttp.Request) {
	var req *v1.GetMaintenanceTaskListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.MaintenanceSearchParams{
		ID:        req.ID,
		Target:    req.Target,
		Type:      req.Type,
		Status:    req.Status,
		StartTime: req.StartTime,
		EndTime:   req.EndTime,
	}

	data, err := service.Excel().ExportMaintenanceTasks(r.Context(), params)
	if err != nil {
		r.SetError(err)
		return
	}

	r.Response.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	r.Response.Header().Set("Content-Disposition", "attachment; filename=maintenance_tasks.xlsx")
	r.Response.Write(data)
}
