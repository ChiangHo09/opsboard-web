// Package controller 处理与权限、角色和用户相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/permission_controller.go
// @description 提供角色（Role）与权限（Permission）的映射管理及状态控制接口。
package controller

import (
	v1 "opsboard-backend/api/permission/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/net/ghttp"
)

func GetRoles(r *ghttp.Request) {
	roles, err := service.Permission().GetAllRoles(r.Context())
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.GetRolesRes{List: roles})
}

func GetPermissions(r *ghttp.Request) {
	perms, err := service.Permission().GetAllPermissions(r.Context())
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.GetPermissionsRes{List: perms})
}

func UpdateRolePermissions(r *ghttp.Request) {
	var req *v1.UpdateRolePermissionsReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	err := service.Permission().UpdateRolePermissions(r.Context(), req.RoleId, req.PermissionIds)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.UpdateRolePermissionsRes{Success: true})
}

func GetRolePermissions(r *ghttp.Request) {
	var req *v1.GetRolePermissionsReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	ids, err := service.Permission().GetRolePermissions(r.Context(), req.RoleId)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.GetRolePermissionsRes{List: ids})
}

func CreateRole(r *ghttp.Request) {
	var req *v1.CreateRoleReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	err := service.Permission().CreateRole(r.Context(), req.Code, req.Name)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.CreateRoleRes{Success: true})
}

func UpdateRoleStatus(r *ghttp.Request) {
	var req *v1.UpdateRoleStatusReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	err := service.Permission().UpdateRoleStatus(r.Context(), req.RoleId, req.Status)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.UpdateRoleStatusRes{Success: true})
}

func DeleteRole(r *ghttp.Request) {
	var req *v1.DeleteRoleReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	err := service.Permission().DeleteRole(r.Context(), req.RoleId)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, v1.DeleteRoleRes{Success: true})
}
