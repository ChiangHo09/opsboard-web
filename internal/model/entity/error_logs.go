// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package entity

import (
	"github.com/gogf/gf/v2/os/gtime"
)

// ErrorLogs is the golang structure for table error_logs.
type ErrorLogs struct {
	Id        uint64      `json:"id"        orm:"id"         ` //
	Source    string      `json:"source"    orm:"source"     ` // 错误来源 (frontend/backend)
	Level     string      `json:"level"     orm:"level"      ` // 错误级别 (error/warning)
	Message   string      `json:"message"   orm:"message"    ` // 错误消息
	Stack     string      `json:"stack"     orm:"stack"      ` // 错误堆栈
	Url       string      `json:"url"       orm:"url"        ` // 页面URL
	ApiPath   string      `json:"apiPath"   orm:"api_path"   ` // 接口路径
	UserId    string      `json:"userId"    orm:"user_id"    ` // 用户ID (匿名上报为空)
	UserAgent string      `json:"userAgent" orm:"user_agent" ` // 客户端 User-Agent
	IpAddress string      `json:"ipAddress" orm:"ip_address" ` // 客户端IP
	Context   string      `json:"context"   orm:"context"    ` // 上下文JSON
	CreatedAt *gtime.Time `json:"createdAt" orm:"created_at" ` // 发生时间
}
