// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Roles is the golang structure of table roles for DAO operations like Where/Data.
type Roles struct {
	g.Meta    `orm:"table:roles, do:true"`
	RoleId    any         // 角色ID
	Code      any         // 角色编码 (e.g. ADMIN_SUPER)
	Name      any         // 角色名称
	Status    any         // 状态 (对应 sys_code: sys_status, 1:启用, 0:停用)
	CreatedAt *gtime.Time //
	UpdatedAt *gtime.Time //
}
