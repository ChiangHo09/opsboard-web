// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Servers is the golang structure for table servers.
type Servers struct {
	ServerId   uint        `json:"serverId"   orm:"server_id"   description:""`
	CustomerId uint        `json:"customerId" orm:"customer_id" description:""`
	ProjectId  uint        `json:"projectId"  orm:"project_id"  description:"所属项目ID"`
	ServerName string      `json:"serverName" orm:"server_name" description:""`
	IpAddress  string      `json:"ipAddress"  orm:"ip_address"  description:""`
	Role       string      `json:"role"       orm:"role"        description:"服务器角色 (对应 sys_code: server_role)"`
	UsageNote  string      `json:"usageNote"  orm:"usage_note"  description:""`
	Status     string      `json:"status"     orm:"status"      description:"状态 (对应 sys_code: sys_status)"`
	CreatedAt  *gtime.Time `json:"createdAt"  orm:"created_at"  description:""`
	UpdatedAt  *gtime.Time `json:"updatedAt"  orm:"updated_at"  description:""`
	Version    int         `json:"version"    orm:"version"     description:"乐观锁版本号"`
}
