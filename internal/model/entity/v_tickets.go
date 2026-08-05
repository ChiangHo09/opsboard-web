// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// VTickets is the golang structure for table v_tickets.
type VTickets struct {
	Id               string      `json:"id"               orm:"id"                description:""`
	CustomerName     string      `json:"customerName"     orm:"customer_name"     description:""`
	ProjectName      string      `json:"projectName"      orm:"project_name"      description:""`
	TicketType       string      `json:"ticketType"       orm:"ticket_type"       description:""`
	Status           string      `json:"status"           orm:"status"            description:""`
	OperationType    string      `json:"operationType"    orm:"operation_type"    description:""`
	OperationContent string      `json:"operationContent" orm:"operation_content" description:""`
	PublicationTime  *gtime.Time `json:"publicationTime"  orm:"publication_time"  description:""`
	CompletionTime   *gtime.Time `json:"completionTime"   orm:"completion_time"   description:""`
	BackupStartDate  *gtime.Time `json:"backupStartDate"  orm:"backup_start_date" description:""`
	BackupEndDate    *gtime.Time `json:"backupEndDate"    orm:"backup_end_date"   description:""`
	BackupPath       string      `json:"backupPath"       orm:"backup_path"       description:""`
}
