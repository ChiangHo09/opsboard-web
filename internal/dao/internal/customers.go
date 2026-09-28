// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// CustomersDao is the data access object for the table customers.
type CustomersDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  CustomersColumns   // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// CustomersColumns defines and stores column names for the table customers.
type CustomersColumns struct {
	CustomerId    string //
	RegionCode    string // 关联行政区划代码
	CustomerName  string // 客户名称
	ContactPerson string //
	ContactPhone  string //
	Note          string //
	CreatedAt     string //
	UpdatedAt     string //
	Version       string // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}

// customersColumns holds the columns for the table customers.
var customersColumns = CustomersColumns{
	CustomerId:    "customer_id",
	RegionCode:    "region_code",
	CustomerName:  "customer_name",
	ContactPerson: "contact_person",
	ContactPhone:  "contact_phone",
	Note:          "note",
	CreatedAt:     "created_at",
	UpdatedAt:     "updated_at",
	Version:       "version",
}

// NewCustomersDao creates and returns a new DAO object for table data access.
func NewCustomersDao(handlers ...gdb.ModelHandler) *CustomersDao {
	return &CustomersDao{
		group:    "default",
		table:    "customers",
		columns:  customersColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *CustomersDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *CustomersDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *CustomersDao) Columns() CustomersColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *CustomersDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *CustomersDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *CustomersDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
