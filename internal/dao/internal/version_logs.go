// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// VersionLogsDao is the data access object for the table version_logs.
type VersionLogsDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  VersionLogsColumns // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// VersionLogsColumns defines and stores column names for the table version_logs.
type VersionLogsColumns struct {
	Id         string //
	Version    string //
	BuildDate  string //
	LogContent string //
	CreatedAt  string //
}

// versionLogsColumns holds the columns for the table version_logs.
var versionLogsColumns = VersionLogsColumns{
	Id:         "id",
	Version:    "version",
	BuildDate:  "build_date",
	LogContent: "log_content",
	CreatedAt:  "created_at",
}

// NewVersionLogsDao creates and returns a new DAO object for table data access.
func NewVersionLogsDao(handlers ...gdb.ModelHandler) *VersionLogsDao {
	return &VersionLogsDao{
		group:    "default",
		table:    "version_logs",
		columns:  versionLogsColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *VersionLogsDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *VersionLogsDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *VersionLogsDao) Columns() VersionLogsColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *VersionLogsDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *VersionLogsDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *VersionLogsDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
