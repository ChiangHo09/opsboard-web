// @file api/audit/v1/audit.go
// @description 审计日志相关的 API 请求和响应结构定义。
// @modification
//   - [Refactor]: 适配 GoFrame CLI 生成的 entity.AuditLogs 结构体。

package v1

import (
	"opsboard-backend/internal/model/entity"

	"github.com/gogf/gf/v2/frame/g"
)

type GetAuditLogListReq struct {
	g.Meta   `path:"/audit-logs/list" method:"get" tags:"Audit" summary:"获取审计日志列表"`
	Page     int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	UserId   string `json:"userId"`
	Action   string `json:"action"`
}

type GetAuditLogListRes struct {
	Total int                `json:"total"`
	Data  []entity.AuditLogs `json:"data"`
}

type GetAuditLogReq struct {
	g.Meta `path:"/audit-logs/:id" method:"get" tags:"Audit" summary:"获取单条审计日志"`
	Id     int `json:"id" v:"required#日志ID不能为空" in:"path"`
}

type GetAuditLogRes struct {
	*entity.AuditLogs
	User *entity.Users `json:"user"`
}
