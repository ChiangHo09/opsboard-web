// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// UserSessions is the golang structure for table user_sessions.
type UserSessions struct {
	SessionId    string      `json:"sessionId"    orm:"session_id"     ` //
	UserId       string      `json:"userId"       orm:"user_id"        ` //
	DeviceInfo   string      `json:"deviceInfo"   orm:"device_info"    ` // 设备信息（User-Agent等）
	CreatedAt    *gtime.Time `json:"createdAt"    orm:"created_at"     ` //
	LastActiveAt *gtime.Time `json:"lastActiveAt" orm:"last_active_at" ` //
	ExpiresAt    *gtime.Time `json:"expiresAt"    orm:"expires_at"     ` // 会话过期时间
}
