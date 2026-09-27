// Package controller 处理与待办事项相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/todo_controller.go
// @description 提供待办事项的增删改查、状态快捷流转与分页列表服务。
package controller

import (
	v1 "opsboard-backend/api/todo/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/util/gconv"
)

// GetTodoList 分页获取待办事项列表
func GetTodoList(r *ghttp.Request) {
	var req *v1.GetTodoListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.TodoSearchParams{
		CustomerId:   req.CustomerId,
		CustomerName: req.CustomerName,
		Status:       req.Status,
		Keyword:      req.Keyword,
	}

	result, err := service.Todo().GetPaginatedTodos(r.Context(), req.Page, req.PageSize, params)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetTodoByID 根据 ID 获取待办事项详情
func GetTodoByID(r *ghttp.Request) {
	var req *v1.GetTodoByIDReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	todo, err := service.Todo().GetTodoByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}

	if todo == nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "未找到该待办事项"))
		return
	}

	response.Success(r, todo)
}

// CreateTodo 创建待办事项
func CreateTodo(r *ghttp.Request) {
	var req *v1.CreateTodoReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	var item *entity.Todos
	if err := gconv.Struct(req, &item); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "数据格式转换失败: "+err.Error()))
		return
	}

	created, err := service.Todo().CreateTodo(r.Context(), item)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, created)
}

// UpdateTodo 更新待办事项
func UpdateTodo(r *ghttp.Request) {
	var req *v1.UpdateTodoReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	data := gconv.Map(req)
	delete(data, "id")
	delete(data, "v")
	// createdAt 为可选字段：空字符串时不更新该列（防止空值写入 datetime 列报错）
	if req.CreatedAt == "" {
		delete(data, "createdAt")
	}

	newVersion, err := service.Todo().UpdateTodo(r.Context(), req.ID, data)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, &v1.UpdateTodoRes{Version: newVersion})
}

// ToggleTodoStatus 快捷切换待办事项状态
func ToggleTodoStatus(r *ghttp.Request) {
	var req *v1.ToggleTodoStatusReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	newVersion, err := service.Todo().ToggleTodoStatus(r.Context(), req.ID, req.Status, req.Version)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, &v1.ToggleTodoStatusRes{
		Version: newVersion,
		Status:  req.Status,
	})
}

// DeleteTodo 删除待办事项
func DeleteTodo(r *ghttp.Request) {
	var req *v1.DeleteTodoReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.Todo().DeleteTodoByID(r.Context(), req.ID); err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, nil)
}
