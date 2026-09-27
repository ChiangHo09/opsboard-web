// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// ErrorLogs is the golang structure for table error_logs.
type ErrorLogs struct {
	Id        uint64      `json:"id"        orm:"id"         description:""`
	Source    string      `json:"source"    orm:"source"     description:""`
	Level     string      `json:"level"     orm:"level"      description:""`
	Message   string      `json:"message"   orm:"message"    description:""`
	Stack     string      `json:"stack"     orm:"stack"      description:""`
	Url       string      `json:"url"       orm:"url"        description:""`
	ApiPath   string      `json:"apiPath"   orm:"api_path"   description:""`
	UserId    string      `json:"userId"    orm:"user_id"    description:""`
	UserAgent string      `json:"userAgent" orm:"user_agent" description:""`
	IpAddress string      `json:"ipAddress" orm:"ip_address" description:""`
	Context   string      `json:"context"   orm:"context"    description:""`
	CreatedAt *gtime.Time `json:"createdAt" orm:"created_at" description:""`
}
