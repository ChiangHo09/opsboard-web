// Package controller 处理安全相关的 HTTP 请求。
//
// @file internal/controller/security_controller.go
// @description 提供密钥轮转等安全管理操作的 API 控制器。
package controller

import (
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

// RotateKeys 处理密钥轮转请求，将所有旧密钥加密的数据迁移到当前主密钥
func RotateKeys(r *ghttp.Request) {
	result, err := service.Security().RotateKeys(r.Context())
	if err != nil {
		r.SetError(err)
		return
	}

	// 记录审计日志
	userId := r.GetCtxVar("user_id").String()
	if userId != "" {
		service.Audit().CreateLog(r.Context(), userId, "执行密钥轮转", result)
	}

	response.Success(r, result)
}
