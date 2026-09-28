// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// AuditLogs is the golang structure for table audit_logs.
type AuditLogs struct {
	LogId        uint64      `json:"logId"        orm:"log_id"        ` //
	UserId       string      `json:"userId"       orm:"user_id"       ` //
	Action       string      `json:"action"       orm:"action"        ` //
	TargetEntity string      `json:"targetEntity" orm:"target_entity" ` //
	TargetId     string      `json:"targetId"     orm:"target_id"     ` //
	Details      string      `json:"details"      orm:"details"       ` //
	CreatedAt    *gtime.Time `json:"createdAt"    orm:"created_at"    ` //
}
