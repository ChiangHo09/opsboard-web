// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// VTickets is the golang structure of table v_tickets for DAO operations like Where/Data.
type VTickets struct {
	g.Meta           `orm:"table:v_tickets, do:true"`
	Id               any         //
	CustomerName     any         //
	ProjectName      any         //
	TicketType       any         //
	Status           any         //
	OperationType    any         //
	OperationContent any         //
	PublicationTime  *gtime.Time //
	CompletionTime   *gtime.Time //
	BackupStartDate  *gtime.Time //
	BackupEndDate    *gtime.Time //
	BackupPath       any         //
}
