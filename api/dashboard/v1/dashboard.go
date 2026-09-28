// @file api/dashboard/v1/dashboard.go
// @description 仪表盘相关的 API 请求和响应结构定义。
// @modification
//   - [Refactor]: 适配 GoFrame CLI 生成的 entity.Changelogs 结构体。
//   - [Fix]: 修复 RecentActivities 类型错误。
//     将 []entity.Changelogs 修改为 []service.ChangelogWithCustomer，
//     以包含客户名称字段并解决编译错误。

package v1

import (
	"opsboard-backend/internal/model"

	"github.com/gogf/gf/v2/frame/g"
)

type GetDashboardStatsReq struct {
	g.Meta `path:"/dashboard/stats" method:"get" tags:"Dashboard" summary:"获取仪表盘统计数据"`
}

type GetDashboardStatsRes struct {
	ServerCount             int                    `json:"serverCount"`
	WeeklyUpdates           int                    `json:"weeklyUpdates"`
	PendingTickets          int                    `json:"pendingTickets"`
	PendingChangelogs       int                    `json:"pendingChangelogs"`
	PendingMaintenanceTasks int                    `json:"pendingMaintenanceTasks"`
	PendingTodos            int                    `json:"pendingTodos"`
	RecentActivities        []model.RecentActivity `json:"recentActivities"`
}
