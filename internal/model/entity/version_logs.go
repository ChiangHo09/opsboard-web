// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// VersionLogs is the golang structure for table version_logs.
type VersionLogs struct {
	Id         int         `json:"id"         orm:"id"          description:""`
	Version    string      `json:"version"    orm:"version"     description:""`
	BuildDate  *gtime.Time `json:"buildDate"  orm:"build_date"  description:""`
	LogContent string      `json:"logContent" orm:"log_content" description:""`
	CreatedAt  *gtime.Time `json:"createdAt"  orm:"created_at"  description:""`
}
