package server_test

import (
	"context"
	"opsboard-backend/internal/logic/server"
	"opsboard-backend/internal/model/entity"
	"testing"
)

// 测试在避开前端时，直接向后端的业务层投递残缺参数时的防御反馈
func TestServer_DefenseValidation(t *testing.T) {
	// 初始化 Logic 服务实例
	s := server.New()
	ctx := context.TODO()

	t.Run("测试创建服务器时：漏传所属客户组的情况", func(t *testing.T) {
		// 模拟创建时候没有任何客户绑定
		emptyCustomerIds := []uint(nil)
		// 之前冗余的 serverIds 已移除

		err := s.CreateServerWithUsers(ctx, &entity.Servers{
			ServerName: "Hack-Server",
			IpAddress:  "127.0.0.1",
			Role:       "app",
		}, emptyCustomerIds, nil, nil)

		if err == nil {
			t.Errorf("【失败】未完成防御！后端依然放行了连个所属客户都没有的请求。")
			return
		}

		t.Logf("【成功防御】拦截到了创建缺失客户组的情况。后端的报错意见是：%v", err.Error())
	})

	t.Run("测试修改服务器时：通过抓包传空核心字段的情况", func(t *testing.T) {
		// 模拟原本是带着更新信息，但是故意将 Role 置空去更新
		mockHackedUpdates := map[string]interface{}{
			"role": "", // 故意传递空字符串的必填修改包
		}

		_, err := s.UpdateServer(ctx, "mock-server-id-12345", mockHackedUpdates, nil, nil)

		if err == nil {
			t.Errorf("【失败】未完成防御！核心角色被故意恶意置空，后端却未拦截！")
			return
		}

		t.Logf("【成功防御】拦截到了针对角色置空的恶意更新包。后端的报错意见是：%v", err.Error())
	})
}
