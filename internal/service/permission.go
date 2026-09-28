// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	"opsboard-backend/internal/model/entity"
)

type (
	IPermission interface {
		// GetUserPermissions retrieves all distinct permission codes for a user based on their roles
		GetUserPermissions(ctx context.Context, userId string) ([]string, error)
		// GetUserRoles retrieving role codes for a user
		GetUserRoles(ctx context.Context, userId string) ([]string, error)
		// HasEnabledRole checks if a user has at least one enabled role (status = "1")
		HasEnabledRole(ctx context.Context, userId string) (bool, error)
		// GetAllRoles retrieves all roles from the database
		GetAllRoles(ctx context.Context) ([]entity.Roles, error)
		// GetAllPermissions retrieves all permissions from the database
		GetAllPermissions(ctx context.Context) ([]entity.Permissions, error)
		// UpdateRolePermissions updates the permissions for a specific role in a transaction
		UpdateRolePermissions(ctx context.Context, roleId string, permissionIds []string) error
		// GetRolePermissions retrieves all permission IDs assigned to a specific role
		GetRolePermissions(ctx context.Context, roleId string) ([]string, error)
		// CreateRole creates a new role
		CreateRole(ctx context.Context, code string, name string) error
		// UpdateRoleStatus updates the status of a specific role
		UpdateRoleStatus(ctx context.Context, roleId string, status string) error
		// DeleteRole deletes a role and its associations
		DeleteRole(ctx context.Context, roleId string) error
	}
)

var (
	localPermission IPermission
)

func Permission() IPermission {
	if localPermission == nil {
		panic("implement not found for interface IPermission, forgot register?")
	}
	return localPermission
}

func RegisterPermission(i IPermission) {
	localPermission = i
}
