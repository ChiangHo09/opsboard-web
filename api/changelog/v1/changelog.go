// @file api/changelog/v1/changelog.go
// @description 变更日志相关的 API 请求和响应结构定义。
// @modification
//   - [优化]: 增加 ID 搜索字段，支持精确查找。

package v1

import (
	"opsboard-backend/internal/model/entity"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

type GetChangelogListReq struct {
	g.Meta        `path:"/changelogs/list" method:"get" tags:"Changelog" summary:"获取变更日志列表"`
	Page          int    `json:"page" d:"1" v:"min:1#页码必须大于0"`
	PageSize      int    `json:"pageSize" d:"10" v:"min:1#每页数量必须大于0"`
	ID            string `json:"id"` // 新增 ID 搜索
	CustomerName  string `json:"customerName"`
	UpdateType    string `json:"updateType"`
	Status        string `json:"status"`
	StartTime     string `json:"startTime"`
	EndTime       string `json:"endTime"`
	UpdateContent string `json:"updateContent"`
}

type GetChangelogListRes struct {
	Total int                           `json:"total"`
	Data  []entity.ChangelogWithDetails `json:"data"`
}

type GetChangelogByIDReq struct {
	g.Meta `path:"/changelogs/:id" method:"get" tags:"Changelog" summary:"获取变更日志详情"`
	ID     string `json:"id" v:"required#ID不能为空"`
}

type GetChangelogByIDRes struct {
	*entity.ChangelogWithDetails
}

// CreateChangelogReq 创建变更日志请求（所有业务字段均为必填）
type CreateChangelogReq struct {
	g.Meta        `path:"/changelogs" method:"post" tags:"Changelog" summary:"创建变更日志"`
	CustomerID    uint      `json:"customerId"    v:"required#请选择所属客户"`
	ProjectId     uint      `json:"projectId"     v:"required#请选择所属项目"`
	UpdateType    string    `json:"updateType"    v:"required#请选择更新类型"`
	UpdateContent string    `json:"updateContent" v:"required#更新内容不能为空"`
	UpdateTime    time.Time `json:"updateTime"    v:"required#请选择发布时间"`
	Status        string    `json:"status"        v:"required#请选择状态"`
}

type CreateChangelogRes struct {
	*entity.Changelogs
}

type UpdateChangelogReq struct {
	g.Meta        `path:"/changelogs/:id" method:"put" tags:"Changelog" summary:"更新变更日志"`
	ID            string      `json:"id"            v:"required#ID不能为空"`
	CustomerID    uint        `json:"customerId"    v:"required#请选择所属客户"`
	ProjectId     uint        `json:"projectId"     v:"required#请选择所属项目"`
	UpdateType    string      `json:"updateType"    v:"required#请选择更新类型"`
	UpdateContent string      `json:"updateContent" v:"required#更新内容不能为空"`
	UpdateTime    time.Time   `json:"updateTime"    v:"required#请选择发布时间"`
	Status        string      `json:"status"        v:"required#请选择状态"`
	UpdatedAt     *gtime.Time `json:"updatedAt"`
}

type UpdateChangelogRes struct {
	// 保存后的新版本号（updated_at），前端需用它覆盖本地版本，否则下次保存会误报乐观锁冲突
	UpdatedAt *gtime.Time `json:"updatedAt"`
}

type DeleteChangelogReq struct {
	g.Meta `path:"/changelogs/:id" method:"delete" tags:"Changelog" summary:"删除变更日志"`
	ID     string `json:"id" v:"required#ID不能为空"`
}

type DeleteChangelogRes struct{}

type CompleteChangelogReq struct {
	g.Meta `path:"/changelogs/:id/complete" method:"put" tags:"Changelog" summary:"标记变更日志为完成"`
	ID     string `json:"id" v:"required#ID不能为空"`
}

type CompleteChangelogRes struct{}

type UncompleteChangelogReq struct {
	g.Meta `path:"/changelogs/:id/uncomplete" method:"put" tags:"Changelog" summary:"标记变更日志为挂起"`
	ID     string `json:"id" v:"required#ID不能为空"`
}

type UncompleteChangelogRes struct{}
