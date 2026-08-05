// @file internal/service/middleware/error_handler.go
// @description 全局错误处理中间件，负责拦截 handler 返回 of error 并统一格式化响应。
// @modification
//   - [Fix]: 移除 r.Response.WriteStatus 调用，防止污染响应体。

package middleware

import (
	"github.com/gogf/gf/v2/errors/gerror"
	"net/http"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/response"
	"strings"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// ErrorHandler 全局错误处理中间件
func ErrorHandler(r *ghttp.Request) {
	r.Middleware.Next()

	err := r.GetError()
	if err == nil {
		return
	}

	// [Fix]: 忽略由客户端主动断开引起的 context.Canceled，避免刷屏
	if gerror.Is(err, r.Context().Err()) || strings.Contains(err.Error(), "context canceled") {
		r.SetError(nil)
		return
	}

	var (
		code    = codes.ServerInternal.Code()
		message = codes.ServerInternal.Message()
		detail  interface{}
		status  = http.StatusInternalServerError
	)

	// 尝试转换为业务错误
	var bizErr codes.BizError
	if gerror.As(err, &bizErr) {
		code = bizErr.Code()
		message = bizErr.Message()
		detail = bizErr.Detail()
		status = http.StatusOK

		// 记录 INFO 日志
		g.Log().Infof(r.Context(), "Business Error: code=%d, msg=%s, detail=%v", code, message, detail)
	} else {
		// 系统未知错误
		g.Log().Errorf(r.Context(), "System Error: %+v", err)
	}

	// 清除原有错误
	r.SetError(nil)

	// [Safety]: 当发生框架底层的 `invalid connection` 及 ORM 解析等未捕获错误时，
	// 前置内置的 `ghttp.MiddlewareHandlerResponse` 可能会自动先手连带敏感 SQL 写入了一段脏 JSON 进缓冲区；
	// 为了数据安全屏蔽与防止客户端解析双重串联 JSON (形如 {} {}) 导致崩溃，我们在自行组装错误消息前强制清空它。
	r.Response.ClearBuffer()

	// [Fix]: 在 GoFrame v2 中，如果请求被中间件提前拦截且未到达 Handler，
	// 路由器可能已经预设了 404 状态。我们需要显式设置 200 (StatusOK) 来覆盖它。
	r.Response.Header().Set("Content-Type", "application/json; charset=utf-8")
	r.Response.WriteHeader(status)

	r.Response.WriteJson(response.Response{
		Code:    code,
		Message: message,
		Data:    detail,
	})
}
