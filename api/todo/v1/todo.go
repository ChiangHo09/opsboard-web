// Package v1 待办事项模块 API 协议定义。
//
// @package v1
// @file api/todo/v1/todo.go
// @description 定义待办事项管理、状态切换、详情查询及筛选的请求与响应结构。
package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetTodoListReq struct {
	g.Meta       `path:"/todos/list" method:"get" tags:"Todo" summary:"获取待办事项列表"`
	Page         int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize     int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	CustomerId   uint   `json:"customerId"`
	CustomerName string `json:"customerName"`
	Status       string `json:"status"`
	Keyword      string `json:"keyword"`
}

type GetTodoListRes struct {
	Total int                      `json:"total"`
	Data  []entity.TodoWithDetails `json:"data"`
}

type GetTodoByIDReq struct {
	g.Meta `path:"/todos/:id" method:"get" tags:"Todo" summary:"获取待办事项详情"`
	ID     string `json:"id" v:"required#待办事项ID不能为空"`
}

type GetTodoByIDRes struct {
	*entity.TodoWithDetails
}

type CreateTodoReq struct {
	g.Meta     `path:"/todos" method:"post" tags:"Todo" summary:"创建待办事项"`
	CustomerId uint   `json:"customerId" v:"required#请选择关联客户"`
	Content    string `json:"content" v:"required#待办内容不能为空"`
	Status     string `json:"status" d:"挂起"`
	CreatedAt  string `json:"createdAt"`
}

type CreateTodoRes struct {
	*entity.TodoWithDetails
}

type UpdateTodoReq struct {
	g.Meta     `path:"/todos/:id" method:"put" tags:"Todo" summary:"更新待办事项"`
	ID         string `json:"id" v:"required#待办事项ID不能为空"`
	CustomerId uint   `json:"customerId" v:"required#请选择关联客户"`
	Content    string `json:"content" v:"required#待办内容不能为空"`
	Status     string `json:"status" v:"required#完成状态不能为空"`
	CreatedAt  string `json:"createdAt"`
	Version    *int   `json:"version"`
}

type UpdateTodoRes struct {
	Version int `json:"version"`
}

type ToggleTodoStatusReq struct {
	g.Meta  `path:"/todos/:id/status" method:"put" tags:"Todo" summary:"切换待办状态"`
	ID      string `json:"id" v:"required#待办事项ID不能为空"`
	Status  string `json:"status" v:"required#状态不能为空"`
	Version *int   `json:"version"`
}

type ToggleTodoStatusRes struct {
	Version int    `json:"version"`
	Status  string `json:"status"`
}

type DeleteTodoReq struct {
	g.Meta `path:"/todos/:id" method:"delete" tags:"Todo" summary:"删除待办事项"`
	ID     string `json:"id" v:"required#待办事项ID不能为空"`
}

type DeleteTodoRes struct{}
