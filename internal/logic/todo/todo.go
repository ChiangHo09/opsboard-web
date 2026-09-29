// Package todo 实现待办事项相关的业务逻辑处理。
//
// @package todo
// @file internal/logic/todo/todo.go
// @description 实现待办事项的增删改查、客户联表及状态快捷流转。
package todo

import (
	"context"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/util/gconv"
)

type sTodo struct{}

func init() {
	service.RegisterTodo(New())
}

func New() service.ITodo {
	return &sTodo{}
}

func (s *sTodo) GetPaginatedTodos(ctx context.Context, page, pageSize int, params model.TodoSearchParams) (*model.PaginatedTodosResult, error) {
	var todos []entity.TodoWithDetails
	var total int

	m := dao.Todos.Ctx(ctx).As("t").
		LeftJoin(dao.Customers.Table()+" c", "t."+dao.Todos.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId).
		LeftJoin(dao.Regions.Table()+" r", "c."+dao.Customers.Columns().RegionCode+" = r."+dao.Regions.Columns().RegionCode).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'task_status' AND sc_status.code_value = t."+dao.Todos.Columns().Status)

	if params.CustomerId > 0 {
		m = m.Where("t."+dao.Todos.Columns().CustomerId, params.CustomerId)
	}
	if params.CustomerName != "" {
		m = m.WhereLike("c."+dao.Customers.Columns().CustomerName, "%"+params.CustomerName+"%")
	}
	if params.Keyword != "" {
		m = m.Where("(c."+dao.Customers.Columns().CustomerName+" LIKE ? OR t."+dao.Todos.Columns().Content+" LIKE ?)",
			"%"+params.Keyword+"%", "%"+params.Keyword+"%")
	}
	if params.Status != "" {
		m = m.Where("t."+dao.Todos.Columns().Status, params.Status)
	}

	count, err := m.Count()
	if err != nil {
		return nil, err
	}
	total = count

	err = m.
		Fields("t.*, c."+dao.Customers.Columns().CustomerName+", c."+dao.Customers.Columns().RegionCode+", r."+dao.Regions.Columns().RegionName+", sc_status.code_label as status_name").
		Page(page, pageSize).
		Order("sc_status.sort ASC, t." + dao.Todos.Columns().CreatedAt + " DESC, t." + dao.Todos.Columns().TodoId + " DESC").
		Scan(&todos)

	if err != nil {
		return nil, err
	}

	if todos == nil {
		todos = make([]entity.TodoWithDetails, 0)
	}

	return &model.PaginatedTodosResult{
		Total: total,
		Data:  todos,
	}, nil
}

func (s *sTodo) GetTodoByID(ctx context.Context, id string) (*entity.TodoWithDetails, error) {
	var item entity.TodoWithDetails
	err := dao.Todos.Ctx(ctx).As("t").
		LeftJoin(dao.Customers.Table()+" c", "t."+dao.Todos.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId).
		LeftJoin(dao.Regions.Table()+" r", "c."+dao.Customers.Columns().RegionCode+" = r."+dao.Regions.Columns().RegionCode).
		LeftJoin(dao.SysCode.Table()+" sc_status", "sc_status.code_type = 'task_status' AND sc_status.code_value = t."+dao.Todos.Columns().Status).
		Fields("t.*, c."+dao.Customers.Columns().CustomerName+", c."+dao.Customers.Columns().RegionCode+", r."+dao.Regions.Columns().RegionName+", sc_status.code_label as status_name").
		Where("t."+dao.Todos.Columns().TodoId, id).
		Scan(&item)

	if err != nil {
		return nil, err
	}

	if item.TodoId == 0 {
		return nil, codes.WithDetail(codes.InvalidParams, "未找到该待办事项")
	}

	return &item, nil
}

func (s *sTodo) CreateTodo(ctx context.Context, todo *entity.Todos) (*entity.TodoWithDetails, error) {
	// 富文本内容进行基础安全过滤
	todo.Content = utility.SanitizeHTML(todo.Content)
	if todo.Status == "" {
		todo.Status = "挂起"
	}

	var newID int64
	err := dao.Todos.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		res, err := dao.Todos.Ctx(ctx).Data(todo).OmitEmpty().Insert()
		if err != nil {
			return err
		}
		newID, err = res.LastInsertId()
		return err
	})
	if err != nil {
		return nil, err
	}

	return s.GetTodoByID(ctx, gconv.String(newID))
}

func (s *sTodo) UpdateTodo(ctx context.Context, id string, updates map[string]interface{}) (int, error) {
	var clientVersion *int
	if val, ok := updates["version"]; ok && val != nil {
		v := gconv.Int(val)
		clientVersion = &v
		delete(updates, "version")
	}

	if val, ok := updates["content"].(string); ok {
		updates["content"] = utility.SanitizeHTML(val)
	}

	newVersion := utility.NextVersion(clientVersion)
	if newVersion > 0 {
		updates[utility.VersionColumn] = newVersion
	}

	var result int
	err := dao.Todos.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query, locked := utility.ApplyVersionLock(
			dao.Todos.Ctx(ctx).Where(dao.Todos.Columns().TodoId, id),
			dao.Todos.Columns().Version, clientVersion,
		)

		res, err := query.Data(updates).Update()
		if err != nil {
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}
		result = newVersion
		return nil
	})
	return result, err
}

func (s *sTodo) ToggleTodoStatus(ctx context.Context, id string, status string, version *int) (int, error) {
	updates := map[string]interface{}{
		"status": status,
	}
	if version != nil {
		updates["version"] = *version
	}
	return s.UpdateTodo(ctx, id, updates)
}

func (s *sTodo) DeleteTodoByID(ctx context.Context, id string) error {
	return dao.Todos.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Todos.Ctx(ctx).Where(dao.Todos.Columns().TodoId, id).Delete()
		return err
	})
}
