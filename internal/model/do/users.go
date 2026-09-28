// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// Users is the golang structure of table users for DAO operations like Where/Data.
type Users struct {
	g.Meta         `orm:"table:users, do:true"`
	UserId         any         //
	Username       any         //
	Password       any         //
	Nickname       any         //
	Role           any         // 废弃字段，保留用于兼容，请使用 user_roles 表
	CreatedAt      *gtime.Time //
	UpdatedAt      *gtime.Time //
	FailedAttempts any         // 登录失败次数
	LockoutUntil   *gtime.Time // 账号锁死截止时间
	SessionVersion any         // 会话版本号：登录或触发安全锁定时 +1，用于吊销旧 refresh token
	Version        any         // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
