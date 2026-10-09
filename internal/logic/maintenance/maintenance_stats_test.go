package maintenance_test

import (
	"context"
	"fmt"
	"testing"

	"opsboard-backend/internal/logic/changelog"
	"opsboard-backend/internal/logic/maintenance"

	"github.com/gogf/gf/v2/os/gtime"
)

// TestStatsByDay_Empty 验证无数据时的聚合结果为空列表而非 nil。
func TestStatsByDay_Empty(t *testing.T) {
	ctx := context.TODO()

	stats, err := maintenance.New().GetMaintenanceStatsByDay(ctx, "2000-01-01", "2000-01-02")
	if err != nil {
		t.Fatalf("GetMaintenanceStatsByDay 报错: %v", err)
	}
	if stats == nil {
		t.Fatal("【失败】聚合结果不应为 nil，应返回空列表")
	}
	if len(stats) != 0 {
		t.Errorf("【失败】空区间应返回 0 条，实际 %d", len(stats))
	}

	changelogStats, err := changelog.New().GetChangelogStatsByDay(ctx, "2000-01-01", "2000-01-02")
	if err != nil {
		t.Fatalf("GetChangelogStatsByDay 报错: %v", err)
	}
	if changelogStats == nil {
		t.Fatal("【失败】变更日志聚合结果不应为 nil")
	}
	if len(changelogStats) != 0 {
		t.Errorf("【失败】空区间应返回 0 条，实际 %d", len(changelogStats))
	}
}

// TestStatsByDay_Recent 验证最近有数据的时间窗口能正常返回按日聚合结果（不报错且格式正确）。
func TestStatsByDay_Recent(t *testing.T) {
	ctx := context.TODO()
	// 使用一个足够宽的时间窗口，覆盖当前日期，避免因库里无历史数据而误判
	start := gtime.Now().AddDate(-1, 0, 0).Format("Y-m-d")
	end := gtime.Now().Format("Y-m-d")

	stats, err := maintenance.New().GetMaintenanceStatsByDay(ctx, start, end)
	if err != nil {
		t.Fatalf("GetMaintenanceStatsByDay 报错: %v", err)
	}
	for _, item := range stats {
		if item.Date == "" {
			t.Errorf("【失败】存在空日期聚合项: %+v", item)
		}
		if item.Count < 0 {
			t.Errorf("【失败】计数不能为负: %+v", item)
		}
	}

	changelogStats, err := changelog.New().GetChangelogStatsByDay(ctx, start, end)
	if err != nil {
		t.Fatalf("GetChangelogStatsByDay 报错: %v", err)
	}
	for _, item := range changelogStats {
		if item.Date == "" {
			t.Errorf("【失败】存在空日期聚合项: %+v", item)
		}
		if item.Count < 0 {
			t.Errorf("【失败】计数不能为负: %+v", item)
		}
	}

	fmt.Printf("maintenance stats: %d 天, changelog stats: %d 天\n", len(stats), len(changelogStats))
}
