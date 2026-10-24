// @file internal/controller/sql_tool_controller.go
// @description SQL 查询工具的 HTTP 控制器：查询/取消/元数据/连接信息/数据编辑/导出审计。

package controller

import (
	v1 "opsboard-backend/api/sql-tool/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// SqlToolQuery 处理 SQL 执行请求：查询与数据变更（变更额外要求 sql:edit 权限），
// 成功与被拒绝均写审计。
func SqlToolQuery(r *ghttp.Request) {
	var req *v1.QueryReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	userID := r.GetCtxVar("user_id").String()
	isWrite := service.SqlTool().HasWriteStatement(req.Sql)
	if isWrite && !userHasPermission(r, userID, "sql:edit") {
		if userID != "" {
			service.Audit().CreateLog(r.Context(), userID, "sql.execute", g.Map{
				"sql":      req.Sql,
				"rejected": true,
				"reason":   "permission denied",
			})
		}
		r.SetError(codes.Forbidden)
		return
	}

	action := "sql.query"
	if isWrite {
		action = "sql.execute"
	}

	resp, err := service.SqlTool().Query(r.Context(), req.Sql, req.RequestId)
	if err != nil {
		if userID != "" {
			service.Audit().CreateLog(r.Context(), userID, action, g.Map{
				"sql":      req.Sql,
				"rejected": true,
				"reason":   err.Error(),
			})
		}
		r.SetError(err)
		return
	}

	if userID != "" {
		results := make(g.List, 0, len(resp.Results))
		for _, rs := range resp.Results {
			results = append(results, g.Map{
				"index":        rs.Index,
				"rowCount":     rs.RowCount,
				"affectedRows": rs.AffectedRows,
				"write":        rs.Write,
				"elapsedMs":    rs.ElapsedMs,
				"truncated":    rs.Truncated,
			})
		}
		service.Audit().CreateLog(r.Context(), userID, action, g.Map{
			"sql":      req.Sql,
			"editable": resp.Editable,
			"table":    resp.Table,
			"results":  results,
		})
	}
	response.Success(r, &v1.QueryRes{QueryResponse: *resp})
}

// userHasPermission 校验用户是否拥有指定权限（*:* 视为超级管理员）。
func userHasPermission(r *ghttp.Request, userID, permission string) bool {
	if userID == "" {
		return false
	}
	permissions, err := service.Permission().GetUserPermissions(r.Context(), userID)
	if err != nil {
		return false
	}
	for _, p := range permissions {
		if p == permission || p == "*:*" {
			return true
		}
	}
	return false
}

// SqlToolCancel 处理查询取消请求。
func SqlToolCancel(r *ghttp.Request) {
	var req *v1.CancelReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	cancelled := service.SqlTool().Cancel(req.RequestId)
	if userID := r.GetCtxVar("user_id").String(); userID != "" {
		service.Audit().CreateLog(r.Context(), userID, "sql.cancel", g.Map{
			"requestId": req.RequestId,
			"cancelled": cancelled,
		})
	}
	response.Success(r, &v1.CancelRes{CancelResult: model.CancelResult{Cancelled: cancelled}})
}

// SqlToolGetMeta 返回数据库元数据缓存。
func SqlToolGetMeta(r *ghttp.Request) {
	meta, err := service.SqlTool().GetMeta(r.Context())
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.MetaRes{MetaResponse: *meta})
}

// SqlToolRefreshMeta 刷新并返回数据库元数据。
func SqlToolRefreshMeta(r *ghttp.Request) {
	meta, err := service.SqlTool().RefreshMeta(r.Context())
	if err != nil {
		g.Log().Errorf(r.Context(), "[sql-tool] 刷新元数据失败: %v", err)
		r.SetError(codes.SqlToolExecutionFailed)
		return
	}
	response.Success(r, &v1.RefreshRes{MetaResponse: *meta})
}

// SqlToolConnection 返回数据库连接信息。
func SqlToolConnection(r *ghttp.Request) {
	response.Success(r, &v1.ConnectionRes{ConnectionInfo: *service.SqlTool().GetConnection(r.Context())})
}

// SqlToolInsertData 新增单行。
func SqlToolInsertData(r *ghttp.Request) {
	var req *v1.DataInsertReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}
	userID := r.GetCtxVar("user_id").String()
	result, err := service.SqlTool().InsertData(r.Context(), userID, req.Table, req.Values)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.DataInsertRes{WriteResult: *result})
}

// SqlToolUpdateData 更新单行（乐观锁）。
func SqlToolUpdateData(r *ghttp.Request) {
	var req *v1.DataUpdateReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}
	userID := r.GetCtxVar("user_id").String()
	result, err := service.SqlTool().UpdateData(r.Context(), userID, req.Table, req.Pk, req.Original, req.Changes)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.DataUpdateRes{WriteResult: *result})
}

// SqlToolDeleteData 删除单行/多行。
func SqlToolDeleteData(r *ghttp.Request) {
	var req *v1.DataDeleteReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}
	userID := r.GetCtxVar("user_id").String()
	result, err := service.SqlTool().DeleteData(r.Context(), userID, req.Table, req.Pks)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.DataDeleteRes{WriteResult: *result})
}

// SqlToolBulkUpdate 批量更新（多行统一设为同一值）。
func SqlToolBulkUpdate(r *ghttp.Request) {
	var req *v1.BulkUpdateReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}
	userID := r.GetCtxVar("user_id").String()
	result, err := service.SqlTool().BulkUpdateData(r.Context(), userID, req.Table, req.Pks, req.Changes)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.BulkUpdateRes{WriteResult: *result})
}

// SqlToolExportAudit 导出结果审计回写。
func SqlToolExportAudit(r *ghttp.Request) {
	var req *v1.ExportAuditReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}
	userID := r.GetCtxVar("user_id").String()
	if err := service.SqlTool().ExportAudit(r.Context(), userID, req.Table, req.RowCount, req.ResultIndex); err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, &v1.ExportAuditRes{ExportAuditResult: model.ExportAuditResult{Ok: true}})
}
