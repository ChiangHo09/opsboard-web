// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// Users is the golang structure for table users.
type Users struct {
	UserId         string      `json:"userId"         orm:"user_id"         ` //
	Username       string      `json:"username"       orm:"username"        ` //
	Password       string      `json:"-"             orm:"password"        `  // [Security] 密码哈希禁止序列化输出（纵深防线）
	Nickname       string      `json:"nickname"       orm:"nickname"        ` //
	Role           string      `json:"role"           orm:"role"            ` // 废弃字段，保留用于兼容，请使用 user_roles 表
	CreatedAt      *gtime.Time `json:"createdAt"      orm:"created_at"      ` //
	UpdatedAt      *gtime.Time `json:"updatedAt"      orm:"updated_at"      ` //
	FailedAttempts int         `json:"failedAttempts" orm:"failed_attempts" ` // 登录失败次数
	LockoutUntil   *gtime.Time `json:"lockoutUntil"   orm:"lockout_until"   ` // 账号锁死截止时间
	SessionVersion int         `json:"sessionVersion" orm:"session_version" ` // 会话版本号：登录或触发安全锁定时 +1，用于吊销旧 refresh token
	Version        int         `json:"version"        orm:"version"         ` // 乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测
}
