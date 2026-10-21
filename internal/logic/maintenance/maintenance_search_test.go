package maintenance_test

import (
	"context"
	"fmt"
	"testing"

	v1 "opsboard-backend/api/maintenance/v1"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/logic/maintenance"
	"opsboard-backend/internal/model"

	"github.com/gogf/gf/v2/os/gtime"
)

// TestMaintenance_KeywordMatchesTaskAndTarget 验证关键字检索同时命中任务名称与关联目标名称，
// 且 Target（目标筛选）仍只匹配目标名称。
func TestMaintenance_KeywordMatchesTaskAndTarget(t *testing.T) {
	ctx := context.TODO()
	s := maintenance.New()

	suffix := gtime.TimestampNano()
	taskNameOnly := fmt.Sprintf("KeywordTaskOnly-%d", suffix)
	targetNameOnly := fmt.Sprintf("KeywordTargetOnly-%d", suffix)

	// 任务 A：任务名称含关键字，目标名称不含
	taskA, err := s.CreateMaintenanceTask(ctx, &v1.CreateMaintenanceTaskReq{
		TaskName:  taskNameOnly,
		TaskType:  "巡检",
		Status:    "待分配",
		CreatedAt: gtime.Now(),
		Targets: []v1.MaintenanceTargetInput{
			{TargetType: "SERVER", TargetID: "1", TargetName: "普通服务器目标"},
		},
	})
	if err != nil {
		t.Fatalf("创建任务 A 失败: %v", err)
	}

	// 任务 B：任务名称不含关键字，目标名称含关键字（模拟备份任务的目标名称）
	taskB, err := s.CreateMaintenanceTask(ctx, &v1.CreateMaintenanceTaskReq{
		TaskName:  fmt.Sprintf("普通任务名-%d", suffix),
		TaskType:  "巡检",
		Status:    "待分配",
		CreatedAt: gtime.Now(),
		Targets: []v1.MaintenanceTargetInput{
			{TargetType: "SERVER", TargetID: "2", TargetName: targetNameOnly},
		},
	})
	if err != nil {
		t.Fatalf("创建任务 B 失败: %v", err)
	}

	t.Cleanup(func() {
		for _, id := range []int64{taskA, taskB} {
			_, _ = dao.MaintenanceTargets.Ctx(ctx).Where(dao.MaintenanceTargets.Columns().TaskId, id).Delete()
			_, _ = dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskId, id).Delete()
		}
	})

	containsTask := func(result *model.PaginatedMaintenanceTasksResult, id int64) bool {
		for _, item := range result.Data {
			if item.TaskId == uint(id) {
				return true
			}
		}
		return false
	}

	t.Run("关键字命中任务名称", func(t *testing.T) {
		result, err := s.GetPaginatedMaintenanceTasks(ctx, 1, 50, model.MaintenanceSearchParams{Keyword: taskNameOnly})
		if err != nil {
			t.Fatalf("按任务名称检索报错: %v", err)
		}
		if !containsTask(result, taskA) {
			t.Error("【失败】关键字应命中任务名称匹配的任务 A")
		}
	})

	t.Run("关键字命中目标名称", func(t *testing.T) {
		result, err := s.GetPaginatedMaintenanceTasks(ctx, 1, 50, model.MaintenanceSearchParams{Keyword: targetNameOnly})
		if err != nil {
			t.Fatalf("按目标名称检索报错: %v", err)
		}
		if !containsTask(result, taskB) {
			t.Error("【失败】关键字应命中目标名称匹配的任务 B（备份任务搜索缺陷）")
		}
		if containsTask(result, taskA) {
			t.Error("【失败】关键字不应命中目标名称不匹配的任务 A")
		}
	})

	t.Run("目标筛选仍只匹配目标名称", func(t *testing.T) {
		result, err := s.GetPaginatedMaintenanceTasks(ctx, 1, 50, model.MaintenanceSearchParams{Target: taskNameOnly})
		if err != nil {
			t.Fatalf("目标筛选报错: %v", err)
		}
		if containsTask(result, taskA) {
			t.Error("【失败】Target 只应匹配目标名称，不应命中任务名称")
		}
	})
}
