// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// RegionsDao is the data access object for the table regions.
type RegionsDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  RegionsColumns     // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// RegionsColumns defines and stores column names for the table regions.
type RegionsColumns struct {
	RegionId    string //
	RegionCode  string // 行政区划代码
	RegionName  string // 地区名称
	ParentCode  string // 父级行政区划代码
	RegionLevel string //
	Description string //
}

// regionsColumns holds the columns for the table regions.
var regionsColumns = RegionsColumns{
	RegionId:    "region_id",
	RegionCode:  "region_code",
	RegionName:  "region_name",
	ParentCode:  "parent_code",
	RegionLevel: "region_level",
	Description: "description",
}

// NewRegionsDao creates and returns a new DAO object for table data access.
func NewRegionsDao(handlers ...gdb.ModelHandler) *RegionsDao {
	return &RegionsDao{
		group:    "default",
		table:    "regions",
		columns:  regionsColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *RegionsDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *RegionsDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *RegionsDao) Columns() RegionsColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *RegionsDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *RegionsDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *RegionsDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
