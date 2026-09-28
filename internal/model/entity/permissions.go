// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Permissions is the golang structure for table permissions.
type Permissions struct {
	PermissionId string      `json:"permissionId" orm:"permission_id" ` // 权限ID
	Code         string      `json:"code"         orm:"code"          ` // 权限编码 (e.g. user:view)
	Name         string      `json:"name"         orm:"name"          ` // 权限名称
	Type         string      `json:"type"         orm:"type"          ` // 权限类型 (MENU, BUTTON, API)
	ParentId     string      `json:"parentId"     orm:"parent_id"     ` // 父权限ID
	Path         string      `json:"path"         orm:"path"          ` // 菜单路径或API路径
	GroupId      string      `json:"groupId"      orm:"group_id"      ` // 权限分组ID
	GroupName    string      `json:"groupName"    orm:"group_name"    ` // 权限分组名称
	CreatedAt    *gtime.Time `json:"createdAt"    orm:"created_at"    ` //
	UpdatedAt    *gtime.Time `json:"updatedAt"    orm:"updated_at"    ` //
}
