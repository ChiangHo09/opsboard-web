// @file internal/controller/error_log_controller.go
// @description 处理错误日志相关的 HTTP 请求。

package controller

import (
	v1 "opsboard-backend/api/error_log/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"
)

const (
	errorSourceFrontend = "frontend"
	errorSourceBackend  = "backend"
	errorLevelError     = "error"
	errorLevelWarning   = "warning"
)

// ReportError 接收前端错误上报（免登录，尽力解析用户归属，失败按匿名处理）
func ReportError(r *ghttp.Request) {
	var req *v1.ReportErrorReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if (req.Source != errorSourceFrontend && req.Source != errorSourceBackend) ||
		(req.Level != errorLevelError && req.Level != errorLevelWarning) {
		r.SetError(codes.WithDetail(codes.ErrorReportInvalid, "source 或 level 取值非法"))
		return
	}

	entry := &entity.ErrorLogs{
		Source:    req.Source,
		Level:     req.Level,
		Message:   req.Message,
		Stack:     req.Stack,
		Url:       req.Url,
		ApiPath:   req.ApiPath,
		UserId:    resolveReportUserId(r),
		UserAgent: r.UserAgent(),
		IpAddress: r.GetClientIp(),
		Context:   req.Context,
	}

	if err := service.ErrorLog().ReportError(r.Context(), entry); err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, v1.ReportErrorRes{})
}

// GetErrorLogs 获取分页的错误日志列表
func GetErrorLogs(r *ghttp.Request) {
	var req *v1.GetErrorLogsReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	searchParams := &model.ErrorLogSearchParams{
		Source:    req.Source,
		Level:     req.Level,
		Keyword:   req.Keyword,
		StartTime: req.StartTime,
		EndTime:   req.EndTime,
	}

	result, err := service.ErrorLog().GetPaginatedErrorLogs(r.Context(), req.Page, req.PageSize, searchParams)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetErrorLogDetail 获取单条错误日志详情
func GetErrorLogDetail(r *ghttp.Request) {
	var req *v1.GetErrorLogDetailReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	result, err := service.ErrorLog().GetErrorLogById(r.Context(), req.Id)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, result)
}

// resolveReportUserId 尽力从 Authorization 解析上报用户归属，失败按匿名处理
func resolveReportUserId(r *ghttp.Request) string {
	authHeader := r.GetHeader("Authorization")
	if authHeader == "" {
		return ""
	}
	parts := strings.Split(authHeader, " ")
	if len(parts) != 2 || parts[0] != "Bearer" {
		return ""
	}
	claims, err := utility.ValidateAccessToken(parts[1])
	if err != nil {
		return ""
	}
	userID, _ := claims["user_id"].(string)
	return userID
}
