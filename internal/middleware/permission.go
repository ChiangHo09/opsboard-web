// Package middleware 为项目提供 HTTP 中间件拦截能力。
//
// @package middleware
// @file internal/middleware/permission.go
// @description 权限校验中间件，实现接口级别的 RBAC 访问控制。
package middleware

import (
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

// ImplicitPermissionMap 定义子权限到父菜单权限的隐式继承映射。
// 如果 API 校验需要 Key 中的权限且用户没有，若用户拥有 []Value 中的任何一个菜单权限，则自动放行。
var ImplicitPermissionMap = map[string][]string{
	"server:view":      {"menu:servers", "menu:maintenance", "menu:stats"},
	"maintenance:view": {"menu:maintenance", "menu:dashboard"},
	"changelog:view":   {"menu:changelog", "menu:dashboard"},
	"ticket:view":      {"menu:tickets", "menu:maintenance"},
	"customer:view":    {"menu:customers", "menu:maintenance", "menu:projects"},
	"project:view":     {"menu:projects", "menu:maintenance"},
	"user:view":        {"settings:user"},
	"role:view":        {"settings:rbac"},
	"role:view_detail": {"settings:rbac"},
	"version_log:view": {"settings:version"},
	"settings:logs":    {"menu:settings"},
	"settings:version": {"menu:settings"},
	"settings:dev":     {"menu:settings"},
}

// RequiresPermission 创建一个中间件，用于检查用户是否拥有指定权限

func RequiresPermission(permission string) ghttp.HandlerFunc {
	return func(r *ghttp.Request) {
		// 1. 获取当前用户 ID (通常由 Auth 中间件设置)
		userIdVar := r.GetCtxVar("user_id")
		if userIdVar.IsEmpty() {
			r.SetError(codes.Unauthorized)
			return
		}
		userId := userIdVar.String()

		// 2. 获取用户权限
		// 优化：生产环境中，权限列表应缓存 (如 Redis)，避免每次请求都查库
		permissions, err := service.Permission().GetUserPermissions(r.Context(), userId)
		if err != nil {
			r.SetError(codes.WithDetail(codes.ServerInternal, "Failed to check permissions"))
			return
		}

		// 3. 检查是否有权限
		hasPermission := false
		for _, p := range permissions {
			if p == permission || p == "*:*" { // 仅信任 *:* 作为超级管理员放行标记
				hasPermission = true
				break
			}
			// [New]: 检查隐式映射 (支持多级继承)
			if parents, ok := ImplicitPermissionMap[permission]; ok {
				for _, parent := range parents {
					if p == parent {
						hasPermission = true
						break
					}
				}
			}
			if hasPermission {
				break
			}
		}

		if !hasPermission {
			r.SetError(codes.Forbidden)
			return
		}

		r.Middleware.Next()
	}
}

// RequiresAnyPermission 创建一个中间件，只要用户拥有提供的权限列表中的任何一个即可访问
func RequiresAnyPermission(permissionsList ...string) ghttp.HandlerFunc {
	return func(r *ghttp.Request) {
		userIdVar := r.GetCtxVar("user_id")
		if userIdVar.IsEmpty() {
			r.SetError(codes.Unauthorized)
			return
		}
		userId := userIdVar.String()

		userPerms, err := service.Permission().GetUserPermissions(r.Context(), userId)
		if err != nil {
			r.SetError(codes.WithDetail(codes.ServerInternal, "Failed to check permissions"))
			return
		}

		hasPermission := false
		for _, up := range userPerms {
			// 仅信任 *:* 作为超级管理员放行标记
			if up == "*:*" {
				hasPermission = true
				break
			}
			// 匹配其中任何一个所需权限
			for _, required := range permissionsList {
				if up == required {
					hasPermission = true
					break
				}
				// [New]: 检查隐式映射
				if parents, ok := ImplicitPermissionMap[required]; ok {
					for _, parent := range parents {
						if up == parent {
							hasPermission = true
							break
						}
					}
				}
			}
			if hasPermission {
				break
			}
		}

		if !hasPermission {
			r.SetError(codes.Forbidden)
			return
		}

		r.Middleware.Next()
	}
}
