// @file internal/controller/audit_controller.go
// @description 处理与操作日志相关的 HTTP 请求。
// @modification
//   - [Refactor]: 使用 api 定义的结构体。
//   - [Refactor]: 使用 service 接口调用业务逻辑。

package controller

import (
	v1 "opsboard-backend/api/audit/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

// GetAuditLogList 获取分页的操作日志列表
func GetAuditLogList(r *ghttp.Request) {
	var req *v1.GetAuditLogListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	result, err := service.Audit().GetPaginatedAuditLogs(r.Context(), req.Page, req.PageSize, req.UserId, req.Action)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetAuditLog 获取单条操作日志详情
func GetAuditLog(r *ghttp.Request) {
	var req *v1.GetAuditLogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	result, err := service.Audit().GetAuditLog(r.Context(), req.Id)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, result)
}
