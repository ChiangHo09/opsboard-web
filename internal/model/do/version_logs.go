// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// VersionLogs is the golang structure of table version_logs for DAO operations like Where/Data.
type VersionLogs struct {
	g.Meta     `orm:"table:version_logs, do:true"`
	Id         any         //
	Version    any         //
	BuildDate  *gtime.Time //
	LogContent any         //
	CreatedAt  *gtime.Time //
}
