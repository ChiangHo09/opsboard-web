// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// VTickets is the golang structure for table v_tickets.
type VTickets struct {
	Id               string      `json:"id"               orm:"id"                ` //
	CustomerName     string      `json:"customerName"     orm:"customer_name"     ` //
	ProjectName      string      `json:"projectName"      orm:"project_name"      ` //
	TicketType       string      `json:"ticketType"       orm:"ticket_type"       ` //
	Status           string      `json:"status"           orm:"status"            ` //
	OperationType    string      `json:"operationType"    orm:"operation_type"    ` //
	OperationContent string      `json:"operationContent" orm:"operation_content" ` //
	PublicationTime  *gtime.Time `json:"publicationTime"  orm:"publication_time"  ` //
	BackupStartDate  *gtime.Time `json:"backupStartDate"  orm:"backup_start_date" ` //
	BackupEndDate    *gtime.Time `json:"backupEndDate"    orm:"backup_end_date"   ` //
	BackupPath       string      `json:"backupPath"       orm:"backup_path"       ` //
}
