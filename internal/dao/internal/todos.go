// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// TodosDao is the data access object for the table todos.
type TodosDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  TodosColumns       // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// TodosColumns defines and stores column names for the table todos.
type TodosColumns struct {
	TodoId     string // 待办事项ID
	CustomerId string // 关联客户ID
	Content    string // 待办内容 (富文本HTML)
	Status     string // 状态 (对应 sys_code: task_status)
	CreatedAt  string // 创建时间
	UpdatedAt  string // 更新时间
	Version    string // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}

// todosColumns holds the columns for the table todos.
var todosColumns = TodosColumns{
	TodoId:     "todo_id",
	CustomerId: "customer_id",
	Content:    "content",
	Status:     "status",
	CreatedAt:  "created_at",
	UpdatedAt:  "updated_at",
	Version:    "version",
}

// NewTodosDao creates and returns a new DAO object for table data access.
func NewTodosDao(handlers ...gdb.ModelHandler) *TodosDao {
	return &TodosDao{
		group:    "default",
		table:    "todos",
		columns:  todosColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *TodosDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *TodosDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *TodosDao) Columns() TodosColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *TodosDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *TodosDao) Ctx(ctx context.Context) *gdb.Model {
	model := dao.DB().Model(dao.table)
	for _, handler := range dao.handlers {
		model = handler(model)
	}
	return model.Safe().Ctx(ctx)
}

// Transaction wraps the transaction logic using function f.
// It rolls back the transaction and returns the error if function f returns a non-nil error.
// It commits the transaction and returns nil if function f returns nil.
//
// Note: Do not commit or roll back the transaction in function f,
// as it is automatically handled by this function.
func (dao *TodosDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
