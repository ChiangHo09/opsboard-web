// Package permission 权限逻辑测试
//
// @file internal/logic/permission/permission_test.go
// @description 测试 HasEnabledRole 启用角色校验逻辑。
package permission

import (
	"context"
	"fmt"
	"testing"

	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model/do"

	_ "github.com/gogf/gf/contrib/drivers/mysql/v2"
	"github.com/gogf/gf/v2/os/gtime"
	"github.com/gogf/gf/v2/util/guid"
)

// setupTestUser 创建测试用户，返回 userId 和清理函数
func setupTestUser(t *testing.T, ctx context.Context) (string, func()) {
	t.Helper()
	userId := guid.S()
	username := fmt.Sprintf("test_perm_%d", gtime.TimestampNano())
	_, err := dao.Users.Ctx(ctx).Data(do.Users{
		UserId:   userId,
		Username: username,
		Password: "hashed_password_placeholder",
		Nickname: "TestUser",
		Role:     "",
	}).Insert()
	if err != nil {
		t.Fatalf("插入测试用户失败: %v", err)
	}
	return userId, func() {
		_, _ = dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userId).Delete()
		_, _ = dao.UserRoles.Ctx(ctx).Where(dao.UserRoles.Columns().UserId, userId).Delete()
	}
}

// setupTestRole 创建测试角色，返回 roleId 和清理函数
func setupTestRole(t *testing.T, ctx context.Context, status string) (string, func()) {
	t.Helper()
	roleId := guid.S()
	code := fmt.Sprintf("TEST_ROLE_%d", gtime.TimestampNano())
	_, err := dao.Roles.Ctx(ctx).Data(do.Roles{
		RoleId: roleId,
		Code:   code,
		Name:   "Test Role",
		Status: status,
	}).Insert()
	if err != nil {
		t.Fatalf("插入测试角色失败: %v", err)
	}
	return roleId, func() {
		_, _ = dao.Roles.Ctx(ctx).Where(dao.Roles.Columns().RoleId, roleId).Delete()
	}
}

// bindUserRole 绑定用户与角色
func bindUserRole(t *testing.T, ctx context.Context, userId, roleId string) {
	t.Helper()
	_, err := dao.UserRoles.Ctx(ctx).Data(do.UserRoles{
		UserId: userId,
		RoleId: roleId,
	}).Insert()
	if err != nil {
		t.Fatalf("绑定用户角色失败: %v", err)
	}
}

// TestHasEnabledRole_AllDisabled 所有角色停用时返回 false
func TestHasEnabledRole_AllDisabled(t *testing.T) {
	ctx := context.Background()
	userId, cleanupUser := setupTestUser(t, ctx)
	defer cleanupUser()

	roleId, cleanupRole := setupTestRole(t, ctx, "0")
	defer cleanupRole()

	bindUserRole(t, ctx, userId, roleId)

	perm := New()
	has, err := perm.HasEnabledRole(ctx, userId)
	if err != nil {
		t.Fatalf("HasEnabledRole 查询失败: %v", err)
	}
	if has {
		t.Error("期望 HasEnabledRole 返回 false（所有角色停用），实际返回 true")
	}
}

// TestHasEnabledRole_PartialEnabled 部分角色启用时返回 true
func TestHasEnabledRole_PartialEnabled(t *testing.T) {
	ctx := context.Background()
	userId, cleanupUser := setupTestUser(t, ctx)
	defer cleanupUser()

	disabledRoleId, cleanupDisabled := setupTestRole(t, ctx, "0")
	defer cleanupDisabled()
	enabledRoleId, cleanupEnabled := setupTestRole(t, ctx, "1")
	defer cleanupEnabled()

	bindUserRole(t, ctx, userId, disabledRoleId)
	bindUserRole(t, ctx, userId, enabledRoleId)

	perm := New()
	has, err := perm.HasEnabledRole(ctx, userId)
	if err != nil {
		t.Fatalf("HasEnabledRole 查询失败: %v", err)
	}
	if !has {
		t.Error("期望 HasEnabledRole 返回 true（存在启用角色），实际返回 false")
	}
}

// TestHasEnabledRole_NoRoles 无角色关联时返回 false
func TestHasEnabledRole_NoRoles(t *testing.T) {
	ctx := context.Background()
	userId, cleanupUser := setupTestUser(t, ctx)
	defer cleanupUser()

	perm := New()
	has, err := perm.HasEnabledRole(ctx, userId)
	if err != nil {
		t.Fatalf("HasEnabledRole 查询失败: %v", err)
	}
	if has {
		t.Error("期望 HasEnabledRole 返回 false（无角色关联），实际返回 true")
	}
}

// TestHasEnabledRole_LegacyRoleDisabled 兼容字段 role 指向停用角色时返回 false
func TestHasEnabledRole_LegacyRoleDisabled(t *testing.T) {
	ctx := context.Background()
	userId, cleanupUser := setupTestUser(t, ctx)
	defer cleanupUser()

	roleId, cleanupRole := setupTestRole(t, ctx, "0")
	defer cleanupRole()

	// 更新角色 code 使其与 legacy role 字段匹配
	_, err := dao.Roles.Ctx(ctx).Data(do.Roles{
		Code: "TEST_LEGACY_DISABLED",
	}).Where(dao.Roles.Columns().RoleId, roleId).Update()
	if err != nil {
		t.Fatalf("更新角色 code 失败: %v", err)
	}

	// 通过 legacy user.Role 字段关联
	_, err = dao.Users.Ctx(ctx).Data(do.Users{
		Role: "TEST_LEGACY_DISABLED",
	}).Where(dao.Users.Columns().UserId, userId).Update()
	if err != nil {
		t.Fatalf("更新用户 legacy role 失败: %v", err)
	}

	perm := New()
	has, err := perm.HasEnabledRole(ctx, userId)
	if err != nil {
		t.Fatalf("HasEnabledRole 查询失败: %v", err)
	}
	if has {
		t.Error("期望 HasEnabledRole 返回 false（legacy 角色已停用），实际返回 true")
	}
}

// TestHasEnabledRole_LegacyRoleEnabled 兼容字段 role 指向启用角色时返回 true
func TestHasEnabledRole_LegacyRoleEnabled(t *testing.T) {
	ctx := context.Background()
	userId, cleanupUser := setupTestUser(t, ctx)
	defer cleanupUser()

	roleId, cleanupRole := setupTestRole(t, ctx, "1")
	defer cleanupRole()

	// 更新角色 code 使其与 legacy role 字段匹配
	_, err := dao.Roles.Ctx(ctx).Data(do.Roles{
		Code: "TEST_LEGACY_ENABLED",
	}).Where(dao.Roles.Columns().RoleId, roleId).Update()
	if err != nil {
		t.Fatalf("更新角色 code 失败: %v", err)
	}

	// 通过 legacy user.Role 字段关联
	_, err = dao.Users.Ctx(ctx).Data(do.Users{
		Role: "TEST_LEGACY_ENABLED",
	}).Where(dao.Users.Columns().UserId, userId).Update()
	if err != nil {
		t.Fatalf("更新用户 legacy role 失败: %v", err)
	}

	perm := New()
	has, err := perm.HasEnabledRole(ctx, userId)
	if err != nil {
		t.Fatalf("HasEnabledRole 查询失败: %v", err)
	}
	if !has {
		t.Error("期望 HasEnabledRole 返回 true（legacy 角色已启用），实际返回 false")
	}
}
