// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Permissions is the golang structure of table permissions for DAO operations like Where/Data.
type Permissions struct {
	g.Meta       `orm:"table:permissions, do:true"`
	PermissionId any         // 权限ID
	Code         any         // 权限编码 (e.g. user:view)
	Name         any         // 权限名称
	Type         any         // 权限类型 (MENU, BUTTON, API)
	ParentId     any         // 父权限ID
	Path         any         // 菜单路径或API路径
	GroupId      any         // 权限分组ID
	GroupName    any         // 权限分组名称
	CreatedAt    *gtime.Time //
	UpdatedAt    *gtime.Time //
}
