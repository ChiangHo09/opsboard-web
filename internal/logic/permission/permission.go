// Package permission 实现权限与角色相关的业务逻辑处理。
//
// @package permission
// @file internal/logic/permission/permission.go
// @description 实现基于 RBAC 的权限控制逻辑，包括用户权限识别、角色关联维护及权限项管理。
package permission

import (
	"context"
	"database/sql"
	"fmt"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model/do"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"strings"
	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/errors/gerror"
	"github.com/gogf/gf/v2/os/gcache"
	"github.com/gogf/gf/v2/os/gtime"
	"github.com/gogf/gf/v2/util/guid"
)

type sPermission struct {
	cache *gcache.Cache
}

func init() {
	service.RegisterPermission(New())
}

func New() service.IPermission {
	return &sPermission{
		cache: gcache.New(),
	}
}

// GetUserPermissions retrieves all distinct permission codes for a user based on their roles
// [Performance H5]: 该函数在鉴权中间件中每请求执行，原来每次查询 DB 达 4~5 次。
// 增加 30s 内存缓存（用户权限变更的生效时延可接受），大幅降低 DB 负载。
// 失效策略：短 TTL(30s) + 角色/角色权限写操作时按前缀清除。
func (s *sPermission) GetUserPermissions(ctx context.Context, userId string) ([]string, error) {
	cacheKey := "user_perms:" + userId

	if v, err := s.cache.Get(ctx, cacheKey); err == nil && !v.IsNil() {
		if cached := v.Strings(); cached != nil {
			return cached, nil
		}
	}

	perms, err := s.loadUserPermissions(ctx, userId)
	if err != nil {
		return nil, err
	}

	_ = s.cache.Set(ctx, cacheKey, perms, time.Second*30)
	return perms, nil
}

// loadUserPermissions 原 GetUserPermissions 的 DB 查询逻辑（不被缓存扰动）
func (s *sPermission) loadUserPermissions(ctx context.Context, userId string) ([]string, error) {
	// 1. Get Role IDs for the user
	var userRoles []entity.UserRoles
	err := dao.UserRoles.Ctx(ctx).Where(dao.UserRoles.Columns().UserId, userId).Scan(&userRoles)
	if err != nil && !gerror.Is(err, sql.ErrNoRows) {
		return nil, err
	}

	roleIds := make([]string, 0)
	for _, ur := range userRoles {
		roleIds = append(roleIds, ur.RoleId)
	}

	// 1.0 Fallback to users.role to ensure backward compatibility and cover newly created users
	var user *entity.Users
	err = dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userId).Scan(&user)
	if err == nil && user != nil && user.Role != "" {
		codeToSearch := user.Role
		switch codeToSearch {
		case "ADMIN":
			codeToSearch = "ROLE_ADMIN"
		case "USER":
			codeToSearch = "ROLE_USER"
		}

		var legacyRole *entity.Roles
		err = dao.Roles.Ctx(ctx).WhereIn(dao.Roles.Columns().Code, []interface{}{user.Role, codeToSearch}).Scan(&legacyRole)
		if err == nil && legacyRole != nil {
			found := false
			for _, rid := range roleIds {
				if rid == legacyRole.RoleId {
					found = true
					break
				}
			}
			if !found {
				roleIds = append(roleIds, legacyRole.RoleId)
			}
		}
	}

	if len(roleIds) == 0 {
		return []string{}, nil
	}

	// 1.1 Check for Super Admin Role（仅统计启用状态角色，停用角色不生效）
	var roles []entity.Roles
	err = dao.Roles.Ctx(ctx).
		WhereIn(dao.Roles.Columns().RoleId, roleIds).
		Where(dao.Roles.Columns().Status, "1").
		Scan(&roles)
	if err == nil && len(roles) > 0 {
		for _, r := range roles {
			if r.Code == "ROLE_ADMIN" || r.Code == "ADMIN" {
				return []string{"*:*"}, nil // [Super Admin] Grant all permissions
			}
		}
	}

	// 1.2 仅保留已启用的角色进行权限汇总（停用角色不参与权限计算）
	enabledRoleIds := make([]string, 0, len(roles))
	for _, r := range roles {
		enabledRoleIds = append(enabledRoleIds, r.RoleId)
	}
	if len(enabledRoleIds) == 0 {
		return []string{}, nil
	}

	// 2. Get Permission IDs for these roles
	var rolePermissions []entity.RolePermissions
	err = dao.RolePermissions.Ctx(ctx).WhereIn(dao.RolePermissions.Columns().RoleId, enabledRoleIds).Scan(&rolePermissions)
	if err != nil {
		return nil, err
	}

	if len(rolePermissions) == 0 {
		return []string{}, nil
	}

	permissionIds := make([]string, len(rolePermissions))
	for i, rp := range rolePermissions {
		permissionIds[i] = rp.PermissionId
	}

	// 3. Get Permission Codes
	var permissions []entity.Permissions
	err = dao.Permissions.Ctx(ctx).WhereIn(dao.Permissions.Columns().PermissionId, permissionIds).Scan(&permissions)
	if err != nil {
		return nil, err
	}

	codes := make([]string, len(permissions))
	for i, p := range permissions {
		codes[i] = p.Code
	}

	return codes, nil
}

// GetUserRoles retrieving role codes for a user
func (s *sPermission) GetUserRoles(ctx context.Context, userId string) ([]string, error) {
	var userRoles []entity.UserRoles
	err := dao.UserRoles.Ctx(ctx).Where(dao.UserRoles.Columns().UserId, userId).Scan(&userRoles)
	if err != nil && !gerror.Is(err, sql.ErrNoRows) {
		return nil, err
	}

	roleIds := make([]string, 0)
	for _, ur := range userRoles {
		roleIds = append(roleIds, ur.RoleId)
	}

	// Fallback to legacy user.role
	var user *entity.Users
	err = dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userId).Scan(&user)
	if err == nil && user != nil && user.Role != "" {
		codeToSearch := user.Role
		switch codeToSearch {
		case "ADMIN":
			codeToSearch = "ROLE_ADMIN"
		case "USER":
			codeToSearch = "ROLE_USER"
		}
		var legacyRole *entity.Roles
		err = dao.Roles.Ctx(ctx).WhereIn(dao.Roles.Columns().Code, []interface{}{user.Role, codeToSearch}).Scan(&legacyRole)
		if err == nil && legacyRole != nil {
			found := false
			for _, rid := range roleIds {
				if rid == legacyRole.RoleId {
					found = true
					break
				}
			}
			if !found {
				roleIds = append(roleIds, legacyRole.RoleId)
			}
		}
	}

	if len(roleIds) == 0 {
		return []string{}, nil
	}

	var roles []entity.Roles
	err = dao.Roles.Ctx(ctx).WhereIn(dao.Roles.Columns().RoleId, roleIds).Scan(&roles)
	if err != nil {
		return nil, err
	}

	roleCodes := make([]string, len(roles))
	for i, r := range roles {
		roleCodes[i] = r.Code
	}

	return roleCodes, nil
}

// HasEnabledRole checks if a user has at least one enabled role (status = "1")
func (s *sPermission) HasEnabledRole(ctx context.Context, userId string) (bool, error) {
	var userRoles []entity.UserRoles
	err := dao.UserRoles.Ctx(ctx).Where(dao.UserRoles.Columns().UserId, userId).Scan(&userRoles)
	if err != nil && !gerror.Is(err, sql.ErrNoRows) {
		return false, err
	}

	roleIds := make([]string, 0)
	for _, ur := range userRoles {
		roleIds = append(roleIds, ur.RoleId)
	}

	// Fallback to legacy user.role
	var user *entity.Users
	err = dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userId).Scan(&user)
	if err == nil && user != nil && user.Role != "" {
		codeToSearch := user.Role
		switch codeToSearch {
		case "ADMIN":
			codeToSearch = "ROLE_ADMIN"
		case "USER":
			codeToSearch = "ROLE_USER"
		}
		var legacyRole *entity.Roles
		err = dao.Roles.Ctx(ctx).WhereIn(dao.Roles.Columns().Code, []interface{}{user.Role, codeToSearch}).Scan(&legacyRole)
		if err == nil && legacyRole != nil {
			found := false
			for _, rid := range roleIds {
				if rid == legacyRole.RoleId {
					found = true
					break
				}
			}
			if !found {
				roleIds = append(roleIds, legacyRole.RoleId)
			}
		}
	}

	if len(roleIds) == 0 {
		return false, nil
	}

	count, err := dao.Roles.Ctx(ctx).
		WhereIn(dao.Roles.Columns().RoleId, roleIds).
		Where(dao.Roles.Columns().Status, "1").
		Count()
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

// invalidateAllUserPermissions 清除所有用户的权限缓存。
// 在角色/角色权限等写操作成功后调用，使权限变更即时对用户生效（配合 30s TTL）。
func (s *sPermission) invalidateAllUserPermissions(ctx context.Context) {
	keys, err := s.cache.Keys(ctx)
	if err != nil {
		return
	}
	for _, k := range keys {
		keyStr, ok := k.(string)
		if ok && strings.HasPrefix(keyStr, "user_perms:") {
			_, _ = s.cache.Remove(ctx, keyStr)
		}
	}
}

// GetAllRoles retrieves all roles from the database
func (s *sPermission) GetAllRoles(ctx context.Context) ([]entity.Roles, error) {
	cacheKey := "all_roles"

	if v, _ := s.cache.Get(ctx, cacheKey); !v.IsNil() {
		var cachedRoles []entity.Roles
		if err := v.Structs(&cachedRoles); err == nil {
			return cachedRoles, nil
		}
	}

	var roles []entity.Roles
	err := dao.Roles.Ctx(ctx).OrderAsc(dao.Roles.Columns().CreatedAt).Scan(&roles)

	if err == nil {
		_ = s.cache.Set(ctx, cacheKey, roles, gtime.H*2)
	}

	return roles, err
}

// GetAllPermissions retrieves all permissions from the database
func (s *sPermission) GetAllPermissions(ctx context.Context) ([]entity.Permissions, error) {
	cacheKey := "all_permissions"

	if v, _ := s.cache.Get(ctx, cacheKey); !v.IsNil() {
		var cachedPerms []entity.Permissions
		if err := v.Structs(&cachedPerms); err == nil {
			return cachedPerms, nil
		}
	}

	var permissions []entity.Permissions
	err := dao.Permissions.Ctx(ctx).OrderAsc(dao.Permissions.Columns().GroupId).Scan(&permissions)

	if err == nil {
		_ = s.cache.Set(ctx, cacheKey, permissions, gtime.H*2)
	}

	return permissions, err
}

// UpdateRolePermissions updates the permissions for a specific role in a transaction
func (s *sPermission) UpdateRolePermissions(ctx context.Context, roleId string, permissionIds []string) error {
	err := dao.RolePermissions.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		// 1. Delete existing associations
		_, err := dao.RolePermissions.Ctx(ctx).Where(dao.RolePermissions.Columns().RoleId, roleId).Delete()
		if err != nil {
			return err
		}

		// 2. Batch insert new associations
		if len(permissionIds) > 0 {
			data := make([]do.RolePermissions, 0, len(permissionIds))
			for _, pid := range permissionIds {
				data = append(data, do.RolePermissions{
					RoleId:       roleId,
					PermissionId: pid,
				})
			}
			_, err = dao.RolePermissions.Ctx(ctx).Data(data).Insert()
			if err != nil {
				return err
			}
		}

		return nil
	})

	// [H5] 权限码变更即时生效：清除所有用户权限缓存
	if err == nil {
		s.invalidateAllUserPermissions(ctx)
	}

	return err
}

// GetRolePermissions retrieves all permission IDs assigned to a specific role
func (s *sPermission) GetRolePermissions(ctx context.Context, roleId string) ([]string, error) {
	var rolePermissions []entity.RolePermissions
	err := dao.RolePermissions.Ctx(ctx).Where(dao.RolePermissions.Columns().RoleId, roleId).Scan(&rolePermissions)
	if err != nil {
		return nil, err
	}

	ids := make([]string, len(rolePermissions))
	for i, rp := range rolePermissions {
		ids[i] = rp.PermissionId
	}
	return ids, nil
}

// CreateRole creates a new role
func (s *sPermission) CreateRole(ctx context.Context, code, name string) error {
	// Check if code already exists
	count, err := dao.Roles.Ctx(ctx).Where(dao.Roles.Columns().Code, code).Count()
	if err != nil {
		return err
	}
	if count > 0 {
		return codes.WithDetail(codes.AlreadyExists, fmt.Sprintf("角色编码 '%s' 已存在", code))
	}

	err = dao.Roles.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		roleId := guid.S()
		_, err = dao.Roles.Ctx(ctx).Data(entity.Roles{
			RoleId: roleId,
			Code:   code,
			Name:   name,
			Status: "1", // Default enabled (sys_status: 1)
		}).Insert()
		return err
	})

	if err == nil {
		_, _ = s.cache.Remove(ctx, "all_roles")
		s.invalidateAllUserPermissions(ctx) // [H5] 角色集合变更影响用户权限，即时失效
	}

	return err
}

// UpdateRoleStatus updates the status of a specific role
func (s *sPermission) UpdateRoleStatus(ctx context.Context, roleId string, status string) error {
	// Prevent modifying Admin role (assuming we can check here or controller)
	var role *entity.Roles
	err := dao.Roles.Ctx(ctx).Where(dao.Roles.Columns().RoleId, roleId).Scan(&role)
	if err != nil {
		return err
	}
	if role == nil {
		return codes.WithDetail(codes.NotFound, "角色不存在")
	}
	if role.Code == "ROLE_ADMIN" || role.Code == "ADMIN" {
		return codes.WithDetail(codes.Forbidden, "超级管理员角色不允许修改状态")
	}

	_, err = dao.Roles.Ctx(ctx).Data(do.Roles{
		Status: status,
	}).Where(dao.Roles.Columns().RoleId, roleId).Update()

	if err == nil {
		_, _ = s.cache.Remove(ctx, "all_roles")
		s.invalidateAllUserPermissions(ctx) // [H5] 角色状态变更影响用户权限，即时失效
	}

	return err
}

// DeleteRole deletes a role and its associations
func (s *sPermission) DeleteRole(ctx context.Context, roleId string) error {
	// Prevent deleting Admin role
	var role *entity.Roles
	err := dao.Roles.Ctx(ctx).Where(dao.Roles.Columns().RoleId, roleId).Scan(&role)
	if err != nil {
		return err
	}
	if role == nil {
		return codes.WithDetail(codes.NotFound, "角色不存在")
	}
	if role.Code == "ROLE_ADMIN" || role.Code == "ADMIN" {
		return codes.WithDetail(codes.Forbidden, "超级管理员角色不允许删除")
	}

	err = dao.Roles.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		// 1. Delete associated permissions
		if _, err := dao.RolePermissions.Ctx(ctx).Where(dao.RolePermissions.Columns().RoleId, roleId).Delete(); err != nil {
			return err
		}
		// 2. Delete user-role associations
		if _, err := dao.UserRoles.Ctx(ctx).Where(dao.UserRoles.Columns().RoleId, roleId).Delete(); err != nil {
			return err
		}
		// 3. Delete the role itself
		if _, err := dao.Roles.Ctx(ctx).Where(dao.Roles.Columns().RoleId, roleId).Delete(); err != nil {
			return err
		}
		return nil
	})

	if err == nil {
		_, _ = s.cache.Remove(ctx, "all_roles")
		s.invalidateAllUserPermissions(ctx) // [H5] 角色删除影响用户权限，即时失效
	}

	return err
}
