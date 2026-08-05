// @file internal/controller/version_log_controller.go
// @description 处理版本变更日志相关的 HTTP 请求。
// @modification
//   - [Refactor]: 使用 api 定义的结构体。
//   - [Refactor]: 使用 service 接口调用业务逻辑。
//   - [Feature]: GetAllVersionLogs 升级为分页搜索接口，支持版本号模糊匹配和构建日期范围。

package controller

import (
	v1 "opsboard-backend/api/version_log/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

type VersionLogController struct{}

func NewVersionLogController() *VersionLogController {
	return &VersionLogController{}
}

// GetAllVersionLogs 处理分页获取版本日志列表的请求，支持版本号、构建日期范围过滤
func (c *VersionLogController) GetAllVersionLogs(r *ghttp.Request) {
	var req *v1.GetAllVersionLogsReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	// 构建搜索参数
	searchParams := &model.VersionLogSearchParams{
		Version:    req.Version,
		StartTime:  req.StartTime,
		EndTime:    req.EndTime,
		LogContent: req.LogContent,
	}

	result, err := service.VersionLog().GetPaginatedVersionLogs(r.Context(), req.Page, req.PageSize, searchParams)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetVersionLog 处理获取特定版本日志的请求
func (c *VersionLogController) GetVersionLog(r *ghttp.Request) {
	var req *v1.GetVersionLogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	log, err := service.VersionLog().GetVersionLog(r.Context(), req.Id)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, log)
}

// CreateVersionLog 处理创建版本日志的请求
func (c *VersionLogController) CreateVersionLog(r *ghttp.Request) {
	var req *v1.CreateVersionLogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	log := &entity.VersionLogs{
		Version:    req.Version,
		BuildDate:  req.BuildDate,
		LogContent: req.LogContent,
	}

	id, err := service.VersionLog().CreateVersionLog(r.Context(), log)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.CreateVersionLogRes{Id: id})
}

// UpdateVersionLog 处理更新版本日志的请求
func (c *VersionLogController) UpdateVersionLog(r *ghttp.Request) {
	var req *v1.UpdateVersionLogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	log := &entity.VersionLogs{
		Id:         req.Id,
		Version:    req.Version,
		BuildDate:  req.BuildDate,
		LogContent: req.LogContent,
	}

	if err := service.VersionLog().UpdateVersionLog(r.Context(), log); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.UpdateVersionLogRes{})
}

// DeleteVersionLog 处理删除版本日志的请求
func (c *VersionLogController) DeleteVersionLog(r *ghttp.Request) {
	var req *v1.DeleteVersionLogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.VersionLog().DeleteVersionLog(r.Context(), req.Id); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.DeleteVersionLogRes{})
}
