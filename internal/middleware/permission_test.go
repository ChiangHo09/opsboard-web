// @file internal/middleware/permission_test.go
// @description 权限中间件的单元测试（集成测试模式）。
// 覆盖：用户身份提取、权限校验流程。

package middleware

import (
	"context"
	"fmt"
	"opsboard-backend/internal/service"
	"strings"
	"testing"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/util/guid"
)

// Mock Permission Service
type mockPermissionService struct {
	service.IPermission
	permissions []string
	err         error
}

func (m *mockPermissionService) GetUserPermissions(_ context.Context, _ string) ([]string, error) {
	return m.permissions, m.err
}

func TestRequiresPermission_NoUser(t *testing.T) {
	s := g.Server(guid.S())
	s.BindMiddleware("/test", RequiresPermission("test:read"))
	s.BindHandler("/test", func(r *ghttp.Request) {
		r.Response.Write("ok")
	})
	s.SetDumpRouterMap(false)
	s.SetPort(0)
	_ = s.Start()
	defer func() { _ = s.Shutdown() }()

	client := g.Client()
	url := fmt.Sprintf("http://127.0.0.1:%d/test", s.GetListenedPort())
	resp, err := client.Get(context.Background(), url)
	if err != nil {
		t.Fatalf("请求失败: %v", err)
	}
	defer func() { _ = resp.Close() }()

	body := resp.ReadAllString()
	// GoFrame 默认错误输出格式为 "[CODE] MESSAGE"
	if !strings.Contains(body, "[10002]") {
		t.Errorf("期望返回 10002 错误码, 实际返回: %s", body)
	}
}

func TestRequiresPermission_HasPermission(t *testing.T) {
	mock := &mockPermissionService{
		permissions: []string{"test:read"},
	}
	service.RegisterPermission(mock)

	s := g.Server(guid.S())
	s.SetPort(0)
	s.BindMiddleware("/test", func(r *ghttp.Request) {
		r.SetCtxVar("user_id", "user-123")
		r.Middleware.Next()
	})
	s.BindMiddleware("/test", RequiresPermission("test:read"))
	s.BindHandler("/test", func(r *ghttp.Request) {
		r.Response.Write("ok")
	})
	s.SetDumpRouterMap(false)
	s.Start()
	defer s.Shutdown()

	url := fmt.Sprintf("http://127.0.0.1:%d/test", s.GetListenedPort())
	client := g.Client()
	resp, err := client.Get(context.Background(), url)
	if err != nil {
		t.Fatalf("请求失败: %v", err)
	}
	defer func() { _ = resp.Close() }()

	body := resp.ReadAllString()
	if body != "ok" {
		t.Errorf("期望返回 ok, 实际返回: %s", body)
	}
}

func TestRequiresPermission_NoPermission(t *testing.T) {
	mock := &mockPermissionService{
		permissions: []string{"other:write"},
	}
	service.RegisterPermission(mock)

	s := g.Server(guid.S())
	s.SetPort(0)
	s.BindMiddleware("/test", func(r *ghttp.Request) {
		r.SetCtxVar("user_id", "user-123")
		r.Middleware.Next()
	})
	s.BindMiddleware("/test", RequiresPermission("test:read"))
	s.BindHandler("/test", func(r *ghttp.Request) {
		r.Response.Write("ok")
	})
	s.SetDumpRouterMap(false)
	s.Start()
	defer s.Shutdown()

	url := fmt.Sprintf("http://127.0.0.1:%d/test", s.GetListenedPort())
	client := g.Client()
	resp, err := client.Get(context.Background(), url)
	if err != nil {
		t.Fatalf("请求失败: %v", err)
	}
	defer func() { _ = resp.Close() }()

	body := resp.ReadAllString()
	if !strings.Contains(body, "[10004]") {
		t.Errorf("期望返回 10004 错误码, 实际返回: %s", body)
	}
}

func TestRequiresPermission_SuperAdmin(t *testing.T) {
	mock := &mockPermissionService{
		permissions: []string{"*:*"},
	}
	service.RegisterPermission(mock)

	s := g.Server(guid.S())
	s.SetPort(0)
	s.BindMiddleware("/test", func(r *ghttp.Request) {
		r.SetCtxVar("user_id", "admin-999")
		r.Middleware.Next()
	})
	s.BindMiddleware("/test", RequiresPermission("any:action"))
	s.BindHandler("/test", func(r *ghttp.Request) {
		r.Response.Write("ok")
	})
	s.SetDumpRouterMap(false)
	s.Start()
	defer s.Shutdown()

	url := fmt.Sprintf("http://127.0.0.1:%d/test", s.GetListenedPort())
	client := g.Client()
	resp, err := client.Get(context.Background(), url)
	if err != nil {
		t.Fatalf("请求失败: %v", err)
	}
	defer func() { _ = resp.Close() }()

	body := resp.ReadAllString()
	if body != "ok" {
		t.Errorf("超级管理员应始终有权限, 实际返回: %s", body)
	}
}
