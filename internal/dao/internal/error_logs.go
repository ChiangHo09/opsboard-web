// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// ErrorLogsDao is the data access object for the table error_logs.
type ErrorLogsDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  ErrorLogsColumns   // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// ErrorLogsColumns defines and stores column names for the table error_logs.
type ErrorLogsColumns struct {
	Id        string //
	Source    string // 错误来源 (frontend/backend)
	Level     string // 错误级别 (error/warning)
	Message   string // 错误消息
	Stack     string // 错误堆栈
	Url       string // 页面URL
	ApiPath   string // 接口路径
	UserId    string // 用户ID (匿名上报为空)
	UserAgent string // 客户端 User-Agent
	IpAddress string // 客户端IP
	Context   string // 上下文JSON
	CreatedAt string // 发生时间
}

// errorLogsColumns holds the columns for the table error_logs.
var errorLogsColumns = ErrorLogsColumns{
	Id:        "id",
	Source:    "source",
	Level:     "level",
	Message:   "message",
	Stack:     "stack",
	Url:       "url",
	ApiPath:   "api_path",
	UserId:    "user_id",
	UserAgent: "user_agent",
	IpAddress: "ip_address",
	Context:   "context",
	CreatedAt: "created_at",
}

// NewErrorLogsDao creates and returns a new DAO object for table data access.
func NewErrorLogsDao(handlers ...gdb.ModelHandler) *ErrorLogsDao {
	return &ErrorLogsDao{
		group:    "default",
		table:    "error_logs",
		columns:  errorLogsColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *ErrorLogsDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *ErrorLogsDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *ErrorLogsDao) Columns() ErrorLogsColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *ErrorLogsDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *ErrorLogsDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *ErrorLogsDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
