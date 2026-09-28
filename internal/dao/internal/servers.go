// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// ServersDao is the data access object for the table servers.
type ServersDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  ServersColumns     // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// ServersColumns defines and stores column names for the table servers.
type ServersColumns struct {
	ServerId   string //
	CustomerId string //
	ProjectId  string // 所属项目ID
	ServerName string //
	IpAddress  string //
	Role       string // 服务器角色 (对应 sys_code: server_role)
	UsageNote  string //
	Status     string // 状态 (对应 sys_code: sys_status, 1:启用, 0:停用)
	CreatedAt  string //
	UpdatedAt  string //
	Version    string // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}

// serversColumns holds the columns for the table servers.
var serversColumns = ServersColumns{
	ServerId:   "server_id",
	CustomerId: "customer_id",
	ProjectId:  "project_id",
	ServerName: "server_name",
	IpAddress:  "ip_address",
	Role:       "role",
	UsageNote:  "usage_note",
	Status:     "status",
	CreatedAt:  "created_at",
	UpdatedAt:  "updated_at",
	Version:    "version",
}

// NewServersDao creates and returns a new DAO object for table data access.
func NewServersDao(handlers ...gdb.ModelHandler) *ServersDao {
	return &ServersDao{
		group:    "default",
		table:    "servers",
		columns:  serversColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *ServersDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *ServersDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *ServersDao) Columns() ServersColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *ServersDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *ServersDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *ServersDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
