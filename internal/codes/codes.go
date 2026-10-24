// Package codes provides common error codes and reasons for the application.
//
// @package codes
// @file internal/codes/codes.go
// @description 统一错误码定义，包含错误码接口、基础实现及通用错误码枚举。
package codes

import "fmt"

// BizError 定义业务异常接口
type BizError interface {
	error
	Code() int
	Message() string
	Detail() interface{}
}

// bizError 内部实现
type bizError struct {
	code    int
	message string
	detail  interface{}
}

func (e *bizError) Error() string {
	return fmt.Sprintf("[%d] %s", e.code, e.message)
}

func (e *bizError) Code() int {
	return e.code
}

func (e *bizError) Message() string {
	return e.message
}

func (e *bizError) Detail() interface{} {
	return e.detail
}

// New 创建一个新的业务错误
func New(code int, message string, detail ...interface{}) BizError {
	var d interface{}
	if len(detail) > 0 {
		d = detail[0]
	}
	return &bizError{
		code:    code,
		message: message,
		detail:  d,
	}
}

// WithDetail 为现有错误附加详情
func WithDetail(err BizError, detail interface{}) BizError {
	return &bizError{
		code:    err.Code(),
		message: err.Message(),
		detail:  detail,
	}
}

// 通用错误码 definition (10000 - 19999)
var (
	OK                     = New(0, "操作成功")
	ServerInternal         = New(10000, "服务器内部错误，请稍后再试")
	InvalidParams          = New(10001, "请求参数错误")
	Unauthorized           = New(10002, "未授权或登录已过期")
	NotFound               = New(10003, "请求的资源不存在")
	Forbidden              = New(10004, "权限不足，拒绝访问")
	AlreadyExists          = New(10005, "资源已存在，请勿重复创建")
	TooManyRequests        = New(10006, "请求过于频繁，请稍后再试")
	OptimisticLockConflict = New(409000, "数据已被其他用户修改，请刷新后重试")
)

// 业务模块错误码 (20000 - 29999: 用户模块)
var (
	UserNotFound = New(20001, "用户不存在")
	UserDisabled = New(20002, "该账号已被禁用")
)

// 业务模块错误码 (30000 - 39999: 服务器模块)
var (
	ServerNotFound      = New(30001, "服务器不存在")
	ServerAlreadyExists = New(30002, "服务器名称已存在，请勿重复添加")
)

// CustomerNotFound 客户不存在 (40000 - 49999: 客户模块)
var (
	CustomerNotFound      = New(40001, "客户不存在")
	CustomerAlreadyExists = New(40002, "客户名称已存在，请勿重复添加")
)

// ProjectNotFound 项目不存在 (50000 - 59999: 项目模块)
var (
	ProjectNotFound      = New(50001, "项目不存在")
	ProjectAlreadyExists = New(50002, "项目名称已存在，请勿重复添加")
)

// TicketNotFound 工单不存在 (60000 - 69999: 工单模块)
var (
	TicketNotFound = New(60001, "工单不存在")
)

// ChangelogNotFound 变更日志不存在 (70000 - 79999: 变更日志模块)
var (
	ChangelogNotFound = New(70001, "变更日志不存在")
)

// ErrorReportInvalid 错误上报参数非法 (80000 - 89999: 错误日志模块)
var (
	ErrorReportInvalid = New(80001, "错误上报参数非法")
	ErrorLogNotFound   = New(80002, "错误日志不存在")
)

// SQL 查询工具模块错误码 (90000 - 99999: SQL 工具模块)
var (
	SqlToolOnlySelect        = New(90001, "仅支持 SELECT / WITH / EXPLAIN / INSERT / UPDATE / DELETE 语句")
	SqlToolStatementRejected = New(90002, "语句包含禁止的关键字或事务语句")
	SqlToolTableNotAllowed   = New(90003, "目标表不允许执行该操作")
	SqlToolColumnNotAllowed  = New(90004, "目标列不允许编辑")
	SqlToolQueryTimeout      = New(90005, "查询超时，已自动终止")
	SqlToolQueryCancelled    = New(90006, "查询已取消")
	SqlToolExecutionFailed   = New(90007, "SQL 执行失败，详情请查看服务端日志")
)
