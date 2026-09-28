// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// SysCodeDao is the data access object for the table sys_code.
type SysCodeDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  SysCodeColumns     // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// SysCodeColumns defines and stores column names for the table sys_code.
type SysCodeColumns struct {
	Id           string // 主键
	CodeType     string // 代码类型/分类 (如: maintenance_type)
	CodeTypeName string // 代码类型名称 (如: 维护任务类型)
	CodeLabel    string // 代码显示文本 (前端显示用)
	CodeValue    string // 代码键值 (数据库存储用)
	Sort         string // 排序
	CssClass     string // 样式属性 (其他样式扩展)
	ListClass    string // 表格回显样式 (如: primary, info等)
	Status       string // 状态 (对应 sys_code: sys_status, 1:启用, 0:停用)
	Remark       string // 备注
	CreatedAt    string // 创建时间
	UpdatedAt    string // 更新时间
	Version      string // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}

// sysCodeColumns holds the columns for the table sys_code.
var sysCodeColumns = SysCodeColumns{
	Id:           "id",
	CodeType:     "code_type",
	CodeTypeName: "code_type_name",
	CodeLabel:    "code_label",
	CodeValue:    "code_value",
	Sort:         "sort",
	CssClass:     "css_class",
	ListClass:    "list_class",
	Status:       "status",
	Remark:       "remark",
	CreatedAt:    "created_at",
	UpdatedAt:    "updated_at",
	Version:      "version",
}

// NewSysCodeDao creates and returns a new DAO object for table data access.
func NewSysCodeDao(handlers ...gdb.ModelHandler) *SysCodeDao {
	return &SysCodeDao{
		group:    "default",
		table:    "sys_code",
		columns:  sysCodeColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *SysCodeDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *SysCodeDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *SysCodeDao) Columns() SysCodeColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *SysCodeDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *SysCodeDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *SysCodeDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
