package maintenance_test

import (
	"context"
	"fmt"
	v1 "opsboard-backend/api/maintenance/v1"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/logic/maintenance"
	"testing"

	_ "github.com/gogf/gf/contrib/drivers/mysql/v2"
	"github.com/gogf/gf/v2/os/gtime"
)

// TestMaintenance_TransactionRollback 验证事务的回滚能力
// 场景：在创建任务时，如果后续插入 Targets 失败，主任务记录也应该被回滚（不存在于 DB 中）
func TestMaintenance_TransactionRollback(t *testing.T) {
	s := maintenance.New()
	ctx := context.TODO()

	uniqueName := fmt.Sprintf("Rollback-Test-%d", gtime.TimestampNano())

	t.Run("模拟失败：验证事务回滚", func(t *testing.T) {
		// 构造一个会导致报错的请求（例如，TargetID 过长或类型非法，这里手动模拟逻辑报错）
		// 注意：由于我们直接测试 Service 层，最直接的方法是修改代码抛错，
		// 但这里我们模拟一个违反唯一约束或其他 DB 约束的情况。

		// 我们通过构造一个正常的 Task，但附带一个非法的 Target 来触发内部循环报错
		_, err := s.CreateMaintenanceTask(ctx, &v1.CreateMaintenanceTaskReq{
			TaskName:  uniqueName,
			TaskType:  "巡检",
			Status:    "待分配",
			CreatedAt: gtime.Now(),
			Targets: []v1.MaintenanceTargetInput{
				{TargetType: "SERVER", TargetID: "1", TargetName: "Normal"},
				// 构造一个超长字符串（超出 varchar(255) 限制）来强制触发数据库错误
				{TargetType: "SERVER", TargetID: "2", TargetName: "A_VERY_LONG_NAME_THAT_EXCEEDS_THE_VARCHAR_255_LIMIT_..................................................................................................................................................................................................................................................."},
			},
		})

		if err == nil {
			t.Errorf("【失败】预期应该报错并回滚，但执行成功了。")
			return
		}

		// 检查主表是否存在该任务
		count, _ := dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskName, uniqueName).Count()
		if count > 0 {
			t.Errorf("【失败】事务未回滚！主表中发现了残余数据：%s", uniqueName)
		} else {
			t.Logf("【成功】事务已回滚。主表未发现残余数据，报错信息为：%v", err)
		}
	})
}

// TestMaintenance_HappyPath 验证正常流程
func TestMaintenance_HappyPath(t *testing.T) {
	s := maintenance.New()
	ctx := context.TODO()

	uniqueName := fmt.Sprintf("Happy-Path-%d", gtime.TimestampNano())

	_, err := s.CreateMaintenanceTask(ctx, &v1.CreateMaintenanceTaskReq{
		TaskName:  uniqueName,
		TaskType:  "巡检",
		Status:    "待分配",
		CreatedAt: gtime.Now(),
		Targets: []v1.MaintenanceTargetInput{
			{TargetType: "SERVER", TargetID: "1", TargetName: "Server-A"},
		},
	})

	if err != nil {
		t.Fatalf("【失败】正常流程报错：%v", err)
	}

	// 验证数据
	task, err := dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskName, uniqueName).One()
	if err != nil || task.IsEmpty() {
		t.Errorf("【失败】主任务记录未找到")
	} else {
		t.Logf("【成功】主任务已创建，ID: %v", task["task_id"])

		// 清理数据
		_, _ = dao.Maintenance.Ctx(ctx).Where(dao.Maintenance.Columns().TaskName, uniqueName).Delete()
	}
}
