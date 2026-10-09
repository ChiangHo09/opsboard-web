// @file internal/controller/changelog_controller.go
// @description 处理与更新日志相关的 HTTP 请求。
// @modification
//   - [优化]: 适配 ID 搜索参数。

package controller

import (
	v1 "opsboard-backend/api/changelog/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/os/gtime"
)

// GetChangelogList 处理获取更新日志列表的请求，支持分页和多维度过滤
func GetChangelogList(r *ghttp.Request) {
	var req *v1.GetChangelogListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	searchParams := &model.ChangelogSearchParams{
		ID:            req.ID,
		CustomerName:  req.CustomerName,
		UpdateType:    req.UpdateType,
		Status:        req.Status,
		StartTime:     req.StartTime,
		EndTime:       req.EndTime,
		UpdateContent: req.UpdateContent,
		Keyword:       req.Keyword,
	}

	result, err := service.Changelog().GetPaginatedChangelogs(r.Context(), req.Page, req.PageSize, searchParams)
	if err != nil {
		r.SetError(err)
		return
	}
	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetChangelogByID 获取单个更新日志详情
func GetChangelogByID(r *ghttp.Request) {
	var req *v1.GetChangelogByIDReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	changelog, err := service.Changelog().GetChangelogByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, changelog)
}

// GetChangelogStats 处理按日聚合统计变更日志数量的请求（供仪表盘日历使用）。
func GetChangelogStats(r *ghttp.Request) {
	var req *v1.GetChangelogStatsReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	stats, err := service.Changelog().GetChangelogStatsByDay(r.Context(), req.StartTime, req.EndTime)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.GetChangelogStatsRes{Data: stats})
}

// CreateChangelog 创建新的更新日志
func CreateChangelog(r *ghttp.Request) {
	var req *v1.CreateChangelogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "无效的请求数据: "+err.Error()))
		return
	}

	// 补充 struct tag 无法覆盖的特殊校验（uint 零值 / HTML 实质空内容）
	if err := utility.CheckFields(
		utility.RequireUint(req.CustomerID, "请选择所属客户"),
		utility.RequireUint(req.ProjectId, "请选择所属项目"),
		utility.RequireHTML(req.UpdateContent, "更新内容不能为空"),
	); err != nil {
		r.SetError(err)
		return
	}

	// 从 DTO 字段手动构造 entity.Changelogs
	changelog := &entity.Changelogs{
		CustomerId:    req.CustomerID,
		ProjectId:     req.ProjectId,
		UpdateType:    req.UpdateType,
		UpdateContent: req.UpdateContent,
		UpdateTime:    gtime.NewFromTime(req.UpdateTime),
		Status:        req.Status,
	}

	if err := service.Changelog().CreateChangelog(r.Context(), changelog); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, changelog)
}

// UpdateChangelog 更新现有的更新日志
func UpdateChangelog(r *ghttp.Request) {
	var req *v1.UpdateChangelogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "无效的请求数据: "+err.Error()))
		return
	}

	// 补充 struct tag 无法覆盖的特殊校验
	if err := utility.CheckFields(
		utility.RequireUint(req.CustomerID, "请选择所属客户"),
		utility.RequireUint(req.ProjectId, "请选择所属项目"),
		utility.RequireHTML(req.UpdateContent, "更新内容不能为空"),
	); err != nil {
		r.SetError(err)
		return
	}

	// 手动映射到数据库字段
	updates := map[string]interface{}{
		"customer_id":    req.CustomerID,
		"project_id":     req.ProjectId,
		"update_type":    req.UpdateType,
		"update_content": req.UpdateContent,
		"update_time":    req.UpdateTime,
		"status":         req.Status,
	}

	newVersion, err := service.Changelog().UpdateChangelog(r.Context(), req.ID, updates, req.Version)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.UpdateChangelogRes{Version: newVersion})
}

// DeleteChangelog 处理删除特定更新日志的请求
func DeleteChangelog(r *ghttp.Request) {
	var req *v1.DeleteChangelogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	err := service.Changelog().DeleteChangelogByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// CompleteChangelog 处理将日志标记为“完成”的请求
func CompleteChangelog(r *ghttp.Request) {
	var req *v1.CompleteChangelogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.Changelog().MarkChangelogAsCompleted(r.Context(), req.ID); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// UncompleteChangelog 处理将日志标记为“挂起”的请求
func UncompleteChangelog(r *ghttp.Request) {
	var req *v1.UncompleteChangelogReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	if err := service.Changelog().MarkChangelogAsPending(r.Context(), req.ID); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}

// ExportChangelogs 导出更新日志
func ExportChangelogs(r *ghttp.Request) {
	var req *v1.GetChangelogListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	searchParams := &model.ChangelogSearchParams{
		CustomerName:  req.CustomerName,
		UpdateType:    req.UpdateType,
		Status:        req.Status,
		StartTime:     req.StartTime,
		EndTime:       req.EndTime,
		UpdateContent: req.UpdateContent,
		Keyword:       req.Keyword,
	}

	data, err := service.Excel().ExportChangelogs(r.Context(), searchParams)
	if err != nil {
		r.SetError(err)
		return
	}

	r.Response.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	r.Response.Header().Set("Content-Disposition", "attachment; filename=changelogs.xlsx")
	r.Response.Write(data)
}
