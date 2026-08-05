// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// ServerHardwareDao is the data access object for the table server_hardware.
type ServerHardwareDao struct {
	table    string                // table is the underlying table name of the DAO.
	group    string                // group is the database configuration group name of the current DAO.
	columns  ServerHardwareColumns // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler    // handlers for customized model modification.
}

// ServerHardwareColumns defines and stores column names for the table server_hardware.
type ServerHardwareColumns struct {
	Id             string //
	ServerId       string // 外键，关联服务器ID
	ProcessorModel string // 处理器型号 (例如: Intel(R) Xeon(R) Gold 6248R @ 3.00GHz)
	MemoryValue    string // 内存大小数值
	MemoryUnit     string // 内存大小单位 (GB / TB)
	DiskTotalValue string // 总磁盘容量数值
	DiskTotalUnit  string // 总磁盘容量单位 (GB / TB)
	CreatedAt      string //
	UpdatedAt      string //
}

// serverHardwareColumns holds the columns for the table server_hardware.
var serverHardwareColumns = ServerHardwareColumns{
	Id:             "id",
	ServerId:       "server_id",
	ProcessorModel: "processor_model",
	MemoryValue:    "memory_value",
	MemoryUnit:     "memory_unit",
	DiskTotalValue: "disk_total_value",
	DiskTotalUnit:  "disk_total_unit",
	CreatedAt:      "created_at",
	UpdatedAt:      "updated_at",
}

// NewServerHardwareDao creates and returns a new DAO object for table data access.
func NewServerHardwareDao(handlers ...gdb.ModelHandler) *ServerHardwareDao {
	return &ServerHardwareDao{
		group:    "default",
		table:    "server_hardware",
		columns:  serverHardwareColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *ServerHardwareDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *ServerHardwareDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *ServerHardwareDao) Columns() ServerHardwareColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *ServerHardwareDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *ServerHardwareDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *ServerHardwareDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
