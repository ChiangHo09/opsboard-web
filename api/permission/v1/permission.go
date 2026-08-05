// Package v1 定义权限管理相关的 API。
package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetRolesReq struct {
	g.Meta `path:"/permission/roles" method:"get" tags:"Permission" summary:"获取所有角色"`
}

type GetRolesRes struct {
	List []entity.Roles `json:"list"`
}

type GetPermissionsReq struct {
	g.Meta `path:"/permission/list" method:"get" tags:"Permission" summary:"获取所有权限"`
}

type GetPermissionsRes struct {
	List []entity.Permissions `json:"list"`
}

type UpdateRolePermissionsReq struct {
	g.Meta        `path:"/permission/role-permissions" method:"post" tags:"Permission" summary:"更新角色权限"`
	RoleId        string   `json:"roleId" v:"required#角色ID不能为空"`
	PermissionIds []string `json:"permissionIds"`
}

type UpdateRolePermissionsRes struct {
	Success bool `json:"success"`
}

type GetRolePermissionsReq struct {
	g.Meta `path:"/permission/role-permissions/:roleId" method:"get" tags:"Permission" summary:"获取特定角色的权限ID列表"`
	RoleId string `p:"roleId" v:"required#角色ID不能为空"`
}

type GetRolePermissionsRes struct {
	List []string `json:"list"`
}

type CreateRoleReq struct {
	g.Meta `path:"/permission/roles" method:"post" tags:"Permission" summary:"创建角色"`
	Code   string `json:"code" v:"required#角色编码不能为空"`
	Name   string `json:"name" v:"required#角色名称不能为空"`
}

type CreateRoleRes struct {
	Success bool `json:"success"`
}

type UpdateRoleStatusReq struct {
	g.Meta `path:"/permission/roles/:roleId/status" method:"put" tags:"Permission" summary:"更新角色状态"`
	RoleId string `p:"roleId" v:"required#角色ID不能为空"`
	Status string `json:"status" v:"required|in:0,1#状态必须是0或1"`
}

type UpdateRoleStatusRes struct {
	Success bool `json:"success"`
}

type DeleteRoleReq struct {
	g.Meta `path:"/permission/roles/:roleId" method:"delete" tags:"Permission" summary:"删除角色"`
	RoleId string `p:"roleId" v:"required#角色ID不能为空"`
}

type DeleteRoleRes struct {
	Success bool `json:"success"`
}
