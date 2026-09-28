// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Servers is the golang structure for table servers.
type Servers struct {
	ServerId   uint        `json:"serverId"   orm:"server_id"   ` //
	CustomerId uint        `json:"customerId" orm:"customer_id" ` //
	ProjectId  uint        `json:"projectId"  orm:"project_id"  ` // 所属项目ID
	ServerName string      `json:"serverName" orm:"server_name" ` //
	IpAddress  string      `json:"ipAddress"  orm:"ip_address"  ` //
	Role       string      `json:"role"       orm:"role"        ` // 服务器角色 (对应 sys_code: server_role)
	UsageNote  string      `json:"usageNote"  orm:"usage_note"  ` //
	Status     string      `json:"status"     orm:"status"      ` // 状态 (对应 sys_code: sys_status, 1:启用, 0:停用)
	CreatedAt  *gtime.Time `json:"createdAt"  orm:"created_at"  ` //
	UpdatedAt  *gtime.Time `json:"updatedAt"  orm:"updated_at"  ` //
	Version    int         `json:"version"    orm:"version"     ` // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
