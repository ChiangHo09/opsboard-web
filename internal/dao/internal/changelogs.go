// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// ChangelogsDao is the data access object for the table changelogs.
type ChangelogsDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  ChangelogsColumns  // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// ChangelogsColumns defines and stores column names for the table changelogs.
type ChangelogsColumns struct {
	LogId          string //
	CustomerId     string //
	ProjectId      string // 所属项目ID
	PublisherId    string // 发布人ID
	OperatorId     string // 操作人ID (点击完成的人)
	UpdateTime     string //
	UpdateType     string // 更新类型 (对应 sys_code: changelog_type)
	UpdateContent  string //
	Status         string // 状态 (对应 sys_code: task_status)
	CompletionTime string //
	CreatedAt      string //
	UpdatedAt      string //
	Version        string // 乐观锁版本号
}

// changelogsColumns holds the columns for the table changelogs.
var changelogsColumns = ChangelogsColumns{
	LogId:          "log_id",
	CustomerId:     "customer_id",
	ProjectId:      "project_id",
	PublisherId:    "publisher_id",
	OperatorId:     "operator_id",
	UpdateTime:     "update_time",
	UpdateType:     "update_type",
	UpdateContent:  "update_content",
	Status:         "status",
	CompletionTime: "completion_time",
	CreatedAt:      "created_at",
	UpdatedAt:      "updated_at",
	Version:        "version",
}

// NewChangelogsDao creates and returns a new DAO object for table data access.
func NewChangelogsDao(handlers ...gdb.ModelHandler) *ChangelogsDao {
	return &ChangelogsDao{
		group:    "default",
		table:    "changelogs",
		columns:  changelogsColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *ChangelogsDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *ChangelogsDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *ChangelogsDao) Columns() ChangelogsColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *ChangelogsDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *ChangelogsDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *ChangelogsDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
