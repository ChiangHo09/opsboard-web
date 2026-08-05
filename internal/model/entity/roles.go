// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Roles is the golang structure for table roles.
type Roles struct {
	RoleId    string      `json:"roleId"    orm:"role_id"    description:"角色ID"`
	Code      string      `json:"code"      orm:"code"       description:"角色编码 (e.g. ADMIN_SUPER)"`
	Name      string      `json:"name"      orm:"name"       description:"角色名称"`
	Status    string      `json:"status"    orm:"status"     description:"状态 (对应 sys_code: sys_status)"`
	CreatedAt *gtime.Time `json:"createdAt" orm:"created_at" description:""`
	UpdatedAt *gtime.Time `json:"updatedAt" orm:"updated_at" description:""`
}
