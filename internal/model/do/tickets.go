// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Tickets is the golang structure of table tickets for DAO operations like Where/Data.
type Tickets struct {
	g.Meta           `orm:"table:tickets, do:true"`
	TicketId         any         //
	CustomerId       any         //
	ProjectId        any         // 所属项目ID
	SubmitterId      any         //
	AssigneeId       any         //
	TicketType       any         //
	Status           any         //
	OperationType    any         //
	OperationContent any         //
	CreatedAt        *gtime.Time //
	UpdatedAt        *gtime.Time //
}
