// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// MaintenanceDao is the data access object for the table maintenance.
type MaintenanceDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  MaintenanceColumns // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// MaintenanceColumns defines and stores column names for the table maintenance.
type MaintenanceColumns struct {
	TaskId          string //
	TaskName        string //
	TaskType        string // 任务类型 (对应 sys_code: maintenance_type)
	Status          string // 状态 (对应 sys_code: task_status)
	ExecutionTime   string //
	CompletionTime  string //
	BackupStartDate string // 备份内容起始日期
	BackupEndDate   string // 备份内容截止日期
	BackupPath      string // 电子档案目录
	TaskDetail      string // 任务详情 (富文本)
	PublisherId     string // 发布人ID
	OperatorId      string // 操作人ID
	CreatedAt       string //
	UpdatedAt       string //
	Version         string // 乐观锁版本号
}

// maintenanceColumns holds the columns for the table maintenance.
var maintenanceColumns = MaintenanceColumns{
	TaskId:          "task_id",
	TaskName:        "task_name",
	TaskType:        "task_type",
	Status:          "status",
	ExecutionTime:   "execution_time",
	CompletionTime:  "completion_time",
	BackupStartDate: "backup_start_date",
	BackupEndDate:   "backup_end_date",
	BackupPath:      "backup_path",
	TaskDetail:      "task_detail",
	PublisherId:     "publisher_id",
	OperatorId:      "operator_id",
	CreatedAt:       "created_at",
	UpdatedAt:       "updated_at",
	Version:         "version",
}

// NewMaintenanceDao creates and returns a new DAO object for table data access.
func NewMaintenanceDao(handlers ...gdb.ModelHandler) *MaintenanceDao {
	return &MaintenanceDao{
		group:    "default",
		table:    "maintenance",
		columns:  maintenanceColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *MaintenanceDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *MaintenanceDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *MaintenanceDao) Columns() MaintenanceColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *MaintenanceDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *MaintenanceDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *MaintenanceDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
