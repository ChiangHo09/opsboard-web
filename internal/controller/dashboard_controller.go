// @file internal/controller/dashboard_controller.go
// @description 处理仪表盘统计数据的 HTTP 请求。
// @modification
//   - [Refactor]: 使用 api 定义的结构体。
//   - [Refactor]: 使用 service 接口调用业务逻辑。

package controller

import (
	v1 "opsboard-backend/api/dashboard/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

func GetDashboardStats(r *ghttp.Request) {
	var req *v1.GetDashboardStatsReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	stats, err := service.Dashboard().GetDashboardStats(r.Context())
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, v1.GetDashboardStatsRes{
		ServerCount:             stats.ServerCount,
		WeeklyUpdates:           stats.WeeklyUpdates,
		PendingTickets:          stats.PendingTickets,
		PendingChangelogs:       stats.PendingChangelogs,
		PendingMaintenanceTasks: stats.PendingMaintenanceTasks,
		PendingTodos:            stats.PendingTodos,
		RecentActivities:        stats.RecentActivities,
	})
}
