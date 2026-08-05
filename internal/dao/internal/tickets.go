// ==========================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// ==========================================================================

package internal

import (
	"context"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
)

// TicketsDao is the data access object for the table tickets.
type TicketsDao struct {
	table    string             // table is the underlying table name of the DAO.
	group    string             // group is the database configuration group name of the current DAO.
	columns  TicketsColumns     // columns contains all the column names of Table for convenient usage.
	handlers []gdb.ModelHandler // handlers for customized model modification.
}

// TicketsColumns defines and stores column names for the table tickets.
type TicketsColumns struct {
	TicketId         string //
	CustomerId       string //
	ProjectId        string // 所属项目ID
	SubmitterId      string //
	AssigneeId       string //
	TicketType       string //
	Status           string //
	OperationType    string //
	OperationContent string //
	CreatedAt        string //
	UpdatedAt        string //
}

// ticketsColumns holds the columns for the table tickets.
var ticketsColumns = TicketsColumns{
	TicketId:         "ticket_id",
	CustomerId:       "customer_id",
	ProjectId:        "project_id",
	SubmitterId:      "submitter_id",
	AssigneeId:       "assignee_id",
	TicketType:       "ticket_type",
	Status:           "status",
	OperationType:    "operation_type",
	OperationContent: "operation_content",
	CreatedAt:        "created_at",
	UpdatedAt:        "updated_at",
}

// NewTicketsDao creates and returns a new DAO object for table data access.
func NewTicketsDao(handlers ...gdb.ModelHandler) *TicketsDao {
	return &TicketsDao{
		group:    "default",
		table:    "tickets",
		columns:  ticketsColumns,
		handlers: handlers,
	}
}

// DB retrieves and returns the underlying raw database management object of the current DAO.
func (dao *TicketsDao) DB() gdb.DB {
	return g.DB(dao.group)
}

// Table returns the table name of the current DAO.
func (dao *TicketsDao) Table() string {
	return dao.table
}

// Columns returns all column names of the current DAO.
func (dao *TicketsDao) Columns() TicketsColumns {
	return dao.columns
}

// Group returns the database configuration group name of the current DAO.
func (dao *TicketsDao) Group() string {
	return dao.group
}

// Ctx creates and returns a Model for the current DAO. It automatically sets the context for the current operation.
func (dao *TicketsDao) Ctx(ctx context.Context) *gdb.Model {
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
func (dao *TicketsDao) Transaction(ctx context.Context, f func(ctx context.Context, tx gdb.TX) error) (err error) {
	return dao.Ctx(ctx).Transaction(ctx, f)
}
