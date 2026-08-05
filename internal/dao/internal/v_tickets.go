// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// VTicketsDao is the data access object for the table v_tickets.
type VTicketsDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  VTicketsColumns    // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// VTicketsColumns defines and stores column names for the table v_tickets.
type VTicketsColumns struct {
	Id               string //
	CustomerName     string //
	ProjectName      string //
	TicketType       string //
	Status           string //
	OperationType    string //
	OperationContent string //
	PublicationTime  string //
	CompletionTime   string //
	BackupStartDate  string //
	BackupEndDate    string //
	BackupPath       string //
}

// vTicketsColumns holds the columns for the table v_tickets.
var vTicketsColumns = VTicketsColumns{
	Id:               "id",
	CustomerName:     "customer_name",
	ProjectName:      "project_name",
	TicketType:       "ticket_type",
	Status:           "status",
	OperationType:    "operation_type",
	OperationContent: "operation_content",
	PublicationTime:  "publication_time",
	CompletionTime:   "completion_time",
	BackupStartDate:  "backup_start_date",
	BackupEndDate:    "backup_end_date",
	BackupPath:       "backup_path",
}

// NewVTicketsDao creates and returns a new DAO object for table data access.
func NewVTicketsDao(handlers ...gdb.ModelHandler) *VTicketsDao {
	return &VTicketsDao{
		group:    "default",
		table:    "v_tickets",
		columns:  vTicketsColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *VTicketsDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *VTicketsDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *VTicketsDao) Columns() VTicketsColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *VTicketsDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *VTicketsDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *VTicketsDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
