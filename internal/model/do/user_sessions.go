// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// UserSessions is the golang structure of table user_sessions for DAO operations like Where/Data.
type UserSessions struct {
	g.Meta       `orm:"table:user_sessions, do:true"`
	SessionId    any         //
	UserId       any         //
	DeviceInfo   any         // 设备信息（User-Agent等）
	CreatedAt    *gtime.Time //
	LastActiveAt *gtime.Time //
	ExpiresAt    *gtime.Time // 会话过期时间
}
