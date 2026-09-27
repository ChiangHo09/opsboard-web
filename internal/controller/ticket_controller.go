// @file internal/controller/ticket_controller.go
// @description 处理与工单相关的 HTTP 请求。
// @modification
//   - [New]: 增加 GetTicketByID 控制器方法。

package controller

import (
	v1 "opsboard-backend/api/ticket/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

// GetTicketList 处理获取工单列表的请求（支持分页）
func GetTicketList(r *ghttp.Request) {
	var req *v1.GetTicketListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	params := model.TicketSearchParams{
		CustomerName: req.CustomerName,
		TicketType:   req.TicketType,
		Status:       req.Status,
		StartTime:    req.StartTime,
		EndTime:      req.EndTime,
		Keyword:      req.Keyword,
	}

	result, err := service.Ticket().GetPaginatedTickets(r.Context(), req.Page, req.PageSize, params)
	if err != nil {
		r.SetError(err)
		return
	}

	response.SuccessWithPage(r, result.Data, result.Total, req.Page, req.PageSize)
}

// GetTicketByID 获取单个工单详情
func GetTicketByID(r *ghttp.Request) {
	var req *v1.GetTicketByIDReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	ticket, err := service.Ticket().GetTicketByID(r.Context(), req.ID)
	if err != nil {
		r.SetError(err)
		return
	}

	if ticket == nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, "未找到该工单"))
		return
	}

	response.Success(r, ticket)
}
