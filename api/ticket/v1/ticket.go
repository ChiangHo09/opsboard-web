// @file api/ticket/v1/ticket.go
// @description 工单相关的 API 请求和响应结构定义。
// @modification
//   - [New]: 增加 GetTicketByID 请求和响应结构体。

package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetTicketListReq struct {
	g.Meta       `path:"/tickets/list" method:"get" tags:"Ticket" summary:"获取工单列表"`
	Page         int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize     int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	CustomerName string `json:"customerName"`
	TicketType   string `json:"ticketType"`
	Status       string `json:"status"`
	StartTime    string `json:"startTime"`
	EndTime      string `json:"endTime"`
	Keyword      string `json:"keyword"`
}

type GetTicketListRes struct {
	Total int                          `json:"total"`
	Data  []entity.VTicketsWithDetails `json:"data"`
}

type GetTicketByIDReq struct {
	g.Meta `path:"/tickets/:id" method:"get" tags:"Ticket" summary:"获取工单详情"`
	ID     string `json:"id" v:"required#工单ID不能为空"`
}

type GetTicketByIDRes struct {
	*entity.VTicketsWithDetails
}
