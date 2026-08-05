// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Servers is the golang structure of table servers for DAO operations like Where/Data.
type Servers struct {
	g.Meta     `orm:"table:servers, do:true"`
	ServerId   any         //
	CustomerId any         //
	ProjectId  any         // 所属项目ID
	ServerName any         //
	IpAddress  any         //
	Role       any         // 服务器角色 (对应 sys_code: server_role)
	UsageNote  any         //
	Status     any         // 状态 (对应 sys_code: sys_status)
	CreatedAt  *gtime.Time //
	UpdatedAt  *gtime.Time //
}
