// Package controller 处理与项目相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/project_controller.go
// @description 提供项目（Project）的列表检索、详情获取及基础管理功能。
package controller

import (
	v1 "opsboard-backend/api/project/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"
	"strings"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/util/gconv"
)

func GetProjectList(r *ghttp.Request) {
	var req *v1.GetProjectListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.ProjectSearchParams{
		CustomerID:     req.CustomerID,
		CustomerName:   req.CustomerName,
		ProjectName:    req.ProjectName,
		DeploymentType: req.DeploymentType,
		Keyword:        req.Keyword,
	}

	result, err := service.Project().GetPaginatedProjects(r.Context(), req.Page, req.PageSize, params)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

func GetProjectByID(r *ghttp.Request) {
	var req *v1.GetProjectByIDReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	project, err := service.Project().GetProjectByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}

	if project == nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "未找到该项目"))
		return
	}

	response.Success(r, project)
}

func CreateProject(r *ghttp.Request) {
	var req *v1.CreateProjectReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "解析请求数据失败: "+err.Error()))
		return
	}

	project := &entity.Projects{
		ProjectName:    req.ProjectName,
		CustomerId:     gconv.Uint(req.CustomerId),
		DeploymentType: req.DeploymentType,
		Description:    req.Description,
	}

	if err := service.Project().CreateProject(r.Context(), project); err != nil {
		if strings.Contains(err.Error(), "已存在") {
			r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
			return
		}
		r.SetError(err)
		return
	}

	response.Success(r, project)
}

func UpdateProject(r *ghttp.Request) {
	var req *v1.UpdateProjectReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "无效的请求数据: "+err.Error()))
		return
	}

	updates := map[string]interface{}{
		"projectName":    req.ProjectName,
		"customerId":     gconv.Uint(req.CustomerId),
		"deploymentType": req.DeploymentType,
		"description":    req.Description,
		"version":        req.Version,
	}

	newVersion, err := service.Project().UpdateProject(r.Context(), req.ID, updates)
	if err != nil {
		if strings.Contains(err.Error(), "已存在") {
			r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
			return
		}
		r.SetError(err)
		return
	}
	response.Success(r, &v1.UpdateProjectRes{Version: newVersion})
}

func DeleteProject(r *ghttp.Request) {
	var req *v1.DeleteProjectReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.Project().DeleteProjectByID(r.Context(), req.ID); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}
