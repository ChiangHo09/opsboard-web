// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/model/entity"
)

type (
	ITicket interface {
		// GetPaginatedTickets 使用 GoFrame ORM 从 v_tickets 视图中分页查询工单列表。
		GetPaginatedTickets(ctx context.Context, page int, pageSize int, params model.TicketSearchParams) (*model.PaginatedTicketsResult, error)
		// GetTicketByID 根据 ID 获取工单详情
		GetTicketByID(ctx context.Context, id string) (*entity.VTicketsWithDetails, error)
	}
)

var (
	localTicket ITicket
)

func Ticket() ITicket {
	if localTicket == nil {
		panic("implement not found for interface ITicket, forgot register?")
	}
	return localTicket
}

func RegisterTicket(i ITicket) {
	localTicket = i
}
