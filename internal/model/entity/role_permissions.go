// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// RolePermissions is the golang structure for table role_permissions.
type RolePermissions struct {
	Id           uint        `json:"id"           orm:"id"            ` //
	RoleId       string      `json:"roleId"       orm:"role_id"       ` // 角色ID
	PermissionId string      `json:"permissionId" orm:"permission_id" ` // 权限ID
	CreatedAt    *gtime.Time `json:"createdAt"    orm:"created_at"    ` //
}
