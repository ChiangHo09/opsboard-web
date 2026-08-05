// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Permissions is the golang structure for table permissions.
type Permissions struct {
	PermissionId string      `json:"permissionId" orm:"permission_id" description:"权限ID"`
	Code         string      `json:"code"         orm:"code"          description:"权限编码 (e.g. user:view)"`
	Name         string      `json:"name"         orm:"name"          description:"权限名称"`
	Type         string      `json:"type"         orm:"type"          description:"权限类型 (MENU, BUTTON, API)"`
	ParentId     string      `json:"parentId"     orm:"parent_id"     description:"父权限ID"`
	Path         string      `json:"path"         orm:"path"          description:"菜单路径或API路径"`
	GroupId      string      `json:"groupId"      orm:"group_id"      description:"权限分组ID"`
	GroupName    string      `json:"groupName"    orm:"group_name"    description:"权限分组名称"`
	CreatedAt    *gtime.Time `json:"createdAt"    orm:"created_at"    description:""`
	UpdatedAt    *gtime.Time `json:"updatedAt"    orm:"updated_at"    description:""`
}
