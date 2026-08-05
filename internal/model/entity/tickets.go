// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Tickets is the golang structure for table tickets.
type Tickets struct {
	TicketId         uint        `json:"ticketId"         orm:"ticket_id"         description:""`
	CustomerId       uint        `json:"customerId"       orm:"customer_id"       description:""`
	ProjectId        uint        `json:"projectId"        orm:"project_id"        description:"所属项目ID"`
	SubmitterId      string      `json:"submitterId"      orm:"submitter_id"      description:""`
	AssigneeId       string      `json:"assigneeId"       orm:"assignee_id"       description:""`
	TicketType       string      `json:"ticketType"       orm:"ticket_type"       description:""`
	Status           string      `json:"status"           orm:"status"            description:""`
	OperationType    string      `json:"operationType"    orm:"operation_type"    description:""`
	OperationContent string      `json:"operationContent" orm:"operation_content" description:""`
	CreatedAt        *gtime.Time `json:"createdAt"        orm:"created_at"        description:""`
	UpdatedAt        *gtime.Time `json:"updatedAt"        orm:"updated_at"        description:""`
}
