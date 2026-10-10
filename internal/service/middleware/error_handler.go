// @file internal/service/middleware/error_handler.go
// @description 全局错误处理中间件，负责拦截 handler 返回 of error 并统一格式化响应。
// @modification
//   - [Fix]: 移除 r.Response.WriteStatus 调用，防止污染响应体。

package middleware

import (
	"context"
	"fmt"
	"net/http"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"
	"runtime/debug"
	"strings"

	"github.com/gogf/gf/v2/errors/gerror"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// ErrorHandler 全局错误处理中间件
func ErrorHandler(r *ghttp.Request) {
	// [Security Fix]: 顶层 recover，将链路内任何 panic 收敛为 JSON 响应，
	// 避免 GoFrame 默认恢复成纯文本 "Internal Server Error (500)"，
	// 导致前端 JSON.parse 失败并报 "响应格式错误"。
	defer func() {
		if rec := recover(); rec != nil {
			stack := string(debug.Stack())
			g.Log().Errorf(r.Context(), "[Panic Recovered]: %+v\n%s", rec, stack)
			recordBackendError(r, fmt.Sprintf("%v", rec), stack)
			writeErrorResponse(r, codes.ServerInternal.Code(), "服务内部异常", nil, http.StatusInternalServerError)
		}
	}()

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

		// [Fix]: 未授权类业务错误（会话/令牌失效）返回真实 HTTP 401，
		// 使前端拦截器能按 HTTP 状态语义识别并触发 token 刷新重放；
		// 其余业务错误保持 HTTP 200 + code 的既有契约不变。
		if code == codes.Unauthorized.Code() {
			status = http.StatusUnauthorized
		}

		// 记录 INFO 日志
		g.Log().Infof(r.Context(), "Business Error: code=%d, msg=%s, detail=%v", code, message, detail)
	} else {
		// 系统未知错误
		g.Log().Errorf(r.Context(), "System Error: %+v", err)
		// [Fix]: 记录错误本身的堆栈信息而非当前处理器的 debug.Stack()，真实记录报错点堆栈
		errStack := gerror.Stack(err)
		if errStack == "" {
			errStack = string(debug.Stack())
		}
		recordBackendError(r, err.Error(), errStack)
	}

	writeErrorResponse(r, code, message, detail, status)
}

// recordBackendError 异步写入后端错误日志，写入失败不影响错误响应返回
func recordBackendError(r *ghttp.Request, message, stack string) {
	entry := &entity.ErrorLogs{
		Source:    "backend",
		Level:     "error",
		Message:   message,
		Stack:     stack,
		ApiPath:   r.URL.Path,
		UserId:    r.GetCtxVar("user_id").String(),
		UserAgent: r.UserAgent(),
		IpAddress: r.GetClientIp(),
	}

	go func() {
		defer func() {
			if rec := recover(); rec != nil {
				g.Log().Errorf(context.Background(), "后端错误日志写入 panic: %v", rec)
			}
		}()
		service.ErrorLog().RecordBackendError(context.Background(), entry)
	}()
}

// writeErrorResponse 统一清空错误并写回 JSON 错误响应，
// 保证任何错误路径（含 panic 收敛）下客户端拿到的都是合法 JSON。
func writeErrorResponse(r *ghttp.Request, code int, message string, detail interface{}, status int) {
	// 清除原有错误，并清空框架/先前中间件可能写入的脏缓冲区
	r.SetError(nil)
	r.Response.ClearBuffer()

	r.Response.Header().Set("Content-Type", "application/json; charset=utf-8")
	r.Response.WriteHeader(status)

	r.Response.WriteJson(response.Response{
		Code:    code,
		Message: message,
		Data:    detail,
	})
}
