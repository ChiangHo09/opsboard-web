// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// ErrorLogs is the golang structure of table error_logs for DAO operations like Where/Data.
type ErrorLogs struct {
	g.Meta    `orm:"table:error_logs, do:true"`
	Id        any         //
	Source    any         //
	Level     any         //
	Message   any         //
	Stack     any         //
	Url       any         //
	ApiPath   any         //
	UserId    any         //
	UserAgent any         //
	IpAddress any         //
	Context   any         //
	CreatedAt *gtime.Time //
}
