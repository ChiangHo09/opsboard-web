package service

import (
	"context"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
)

type (
	ITodo interface {
		// GetPaginatedTodos 分页查询待办列表
		GetPaginatedTodos(ctx context.Context, page int, pageSize int, params model.TodoSearchParams) (*model.PaginatedTodosResult, error)
		// GetTodoByID 根据 ID 获取待办详情
		GetTodoByID(ctx context.Context, id string) (*entity.TodoWithDetails, error)
		// CreateTodo 创建待办事项
		CreateTodo(ctx context.Context, todo *entity.Todos) (*entity.TodoWithDetails, error)
		// UpdateTodo 更新待办事项
		UpdateTodo(ctx context.Context, id string, updates map[string]interface{}) (int, error)
		// ToggleTodoStatus 切换完成状态
		ToggleTodoStatus(ctx context.Context, id string, status string, version *int) (int, error)
		// DeleteTodoByID 删除待办事项
		DeleteTodoByID(ctx context.Context, id string) error
	}
)

var (
	localTodo ITodo
)

func Todo() ITodo {
	if localTodo == nil {
		panic("implement not found for interface ITodo, forgot register?")
	}
	return localTodo
}

func RegisterTodo(i ITodo) {
	localTodo = i
}
