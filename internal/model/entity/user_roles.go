// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// UserRoles is the golang structure for table user_roles.
type UserRoles struct {
	Id        uint        `json:"id"        orm:"id"         description:""`
	UserId    string      `json:"userId"    orm:"user_id"    description:"用户ID"`
	RoleId    string      `json:"roleId"    orm:"role_id"    description:"角色ID"`
	CreatedAt *gtime.Time `json:"createdAt" orm:"created_at" description:""`
}
