// =================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// =================================================================================

package do

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// ErrorLogs is the golang structure of table error_logs for DAO operations like Where/Data.
type ErrorLogs struct {
	g.Meta    `orm:"table:error_logs, do:true"`
	Id        any         //
	Source    any         // 错误来源 (frontend/backend)
	Level     any         // 错误级别 (error/warning)
	Message   any         // 错误消息
	Stack     any         // 错误堆栈
	Url       any         // 页面URL
	ApiPath   any         // 接口路径
	UserId    any         // 用户ID (匿名上报为空)
	UserAgent any         // 客户端 User-Agent
	IpAddress any         // 客户端IP
	Context   any         // 上下文JSON
	CreatedAt *gtime.Time // 发生时间
}
