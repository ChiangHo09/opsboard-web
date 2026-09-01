// @file internal/logic/dashboard/dashboard.go
// @description 仪表盘服务逻辑实现。
// @modification
//   - [Feature]: 将最近操作记录的查询限制从 5 条增加到 8 条。
//   - [Refactor]: 修改 New 函数返回类型为 service.IDashboard 接口，消除导出函数返回未导出类型的警告。

package dashboard

import (
	"context"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model"
	"opsboard-backend/internal/service"
	"time"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
	"golang.org/x/sync/errgroup"
)

type sDashboard struct{}

func init() {
	service.RegisterDashboard(New())
}

// New 返回一个实现了 service.IDashboard 接口的对内服务实例
func New() service.IDashboard {
	return &sDashboard{}
}

// GetDashboardStats 获取并聚合首页仪表盘的所有展示指标和近期活动，附带本地缓存以减缓查询压力
func (s *sDashboard) GetDashboardStats(ctx context.Context) (*model.DashboardStats, error) {
	const (
		cacheKey      = "dashboard_stats_cache"
		cacheDuration = 60 * time.Second
	)

	// 使用缓存装饰，减少数据库频繁查询压力
	v, err := g.DB().GetCache().GetOrSetFunc(ctx, cacheKey, func(ctx context.Context) (interface{}, error) {
		var stats model.DashboardStats
		eg, egCtx := errgroup.WithContext(ctx)

		// 1. 获取服务器总数
		eg.Go(func() error {
			count, err := dao.Servers.Ctx(egCtx).Count()
			if err != nil {
				return err
			}
			stats.ServerCount = count
			return nil
		})

		// 2. 获取本周更新次数
		eg.Go(func() error {
			now := time.Now()
			// 获取本周一的日期
			offset := int(time.Monday - now.Weekday())
			if offset > 0 {
				offset = -6
			}
			weekStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.Local).AddDate(0, 0, offset)

			count, err := dao.Changelogs.Ctx(egCtx).Where(dao.Changelogs.Columns().UpdateTime+" >=", weekStart).Count()
			if err != nil {
				return err
			}
			stats.WeeklyUpdates = count
			return nil
		})

		// 3. 获取待处理工单数
		eg.Go(func() error {
			count, err := dao.VTickets.Ctx(egCtx).WhereNot(dao.VTickets.Columns().Status, "完成").Count()
			if err != nil {
				return err
			}
			stats.PendingTickets = count
			return nil
		})

		// 4. 获取最近的操作记录
		const recentActivitiesLimit = 20
		eg.Go(func() error {
			var activities []struct {
				LogId           string      `orm:"log_id"`
				CustomerName    string      `orm:"customer_name"`
				UpdateContent   string      `orm:"update_content"`
				PublicationTime *gtime.Time `orm:"publication_time"`
				UpdateTime      *gtime.Time `orm:"update_time"`
				Status          string      `orm:"status"`
			}

			// 优先查询工单视图 (VTickets) 获取最近活动
			err := dao.VTickets.Ctx(egCtx).
				Fields(dao.VTickets.Columns().Id + " as log_id, " +
					dao.VTickets.Columns().CustomerName + " as customer_name, " +
					dao.VTickets.Columns().OperationContent + " as update_content, " +
					dao.VTickets.Columns().PublicationTime + " as publication_time, " +
					dao.VTickets.Columns().Status + " as status").
				Order(dao.VTickets.Columns().PublicationTime + " desc").
				Limit(recentActivitiesLimit).
				Scan(&activities)

			if err != nil || len(activities) == 0 {
				// 回退到直接查询 changelogs 表
				err = dao.Changelogs.Ctx(egCtx).As("cl").
					LeftJoin(dao.Customers.Table()+" c", "cl."+dao.Changelogs.Columns().CustomerId+" = c."+dao.Customers.Columns().CustomerId).
					Fields("cl." + dao.Changelogs.Columns().LogId + " as log_id, " +
						"c." + dao.Customers.Columns().CustomerName + " as customer_name, " +
						"cl." + dao.Changelogs.Columns().UpdateContent + " as update_content, " +
						"cl." + dao.Changelogs.Columns().UpdateTime + " as update_time, " +
						"cl." + dao.Changelogs.Columns().Status + " as status").
					Order("cl." + dao.Changelogs.Columns().UpdateTime + " desc").
					Limit(recentActivitiesLimit).
					Scan(&activities)
			}

			recentActivities := make([]model.RecentActivity, 0, len(activities))
			for _, item := range activities {
				timeStr := ""
				if item.PublicationTime != nil {
					timeStr = item.PublicationTime.String()
				} else if item.UpdateTime != nil {
					timeStr = item.UpdateTime.String()
				}

				recentActivities = append(recentActivities, model.RecentActivity{
					Id:            item.LogId,
					CustomerName:  item.CustomerName,
					UpdateContent: item.UpdateContent,
					UpdateTime:    timeStr,
					Status:        item.Status,
				})
			}

			stats.RecentActivities = recentActivities
			return nil
		})

		if err := eg.Wait(); err != nil {
			return nil, err
		}

		return &stats, nil
	}, cacheDuration)

	if err != nil {
		return nil, err
	}
	return v.Val().(*model.DashboardStats), nil
}
