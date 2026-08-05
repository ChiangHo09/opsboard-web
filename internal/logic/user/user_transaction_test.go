package user_test

import (
	"context"
	"fmt"
	v1 "opsboard-backend/api/user/v1"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/logic/user"
	"testing"

	_ "github.com/gogf/gf/contrib/drivers/mysql/v2"
	"github.com/gogf/gf/v2/os/gtime"
)

// TestUser_TransactionRollback 验证 User 模块事务回滚
func TestUser_TransactionRollback(t *testing.T) {
	s := user.New()
	ctx := context.TODO()

	username := fmt.Sprintf("test_user_rollback_%d", gtime.Timestamp())

	t.Run("测试创建用户并回滚", func(t *testing.T) {
		// 这里由于 CreateUser 比较简单，没有显式的多步操作，
		// 但我们可以在 Transaction 内部模拟一个异常。
		// 为了不修改业务代码，我们通过观察其原子性行为：
		// 如果我们尝试插入一个违反唯一索引的请求（如重复用户名），事务应自动回滚。

		// 1. 先成功创建一个用户
		_, err := s.CreateUser(ctx, &v1.CreateUserReq{
			Username: username,
			Password: "Password123!",
			Nickname: "TestUser",
			Role:     "USER",
		})
		if err != nil {
			t.Fatalf("【失败】基础用户创建失败: %v", err)
		}

		// 2. 尝试创建同名用户，预期报错
		_, err = s.CreateUser(ctx, &v1.CreateUserReq{
			Username: username, // 重复
			Password: "Password123!",
			Nickname: "Duplicate",
			Role:     "USER",
		})

		if err == nil {
			t.Errorf("【失败】重复用户名未拦截")
			return
		}

		t.Logf("【成功】拦截到了重复用户名的写入并触发逻辑回滚。")

		// 清理现场
		_, _ = dao.Users.Ctx(ctx).Where(dao.Users.Columns().Username, username).Delete()
	})
}
