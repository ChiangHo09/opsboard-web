// Package controller 处理与用户相关的 HTTP 请求。
//
// @package controller
// @file internal/controller/user_controller.go
// @description 提供用户（User）的个人信息管理、用户列表检索及账号生命周期操作。
package controller

import (
	v1 "opsboard-backend/api/user/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/util/gconv"
)

// toUserItem 将用户实体转换为安全的响应 DTO（B-SEC-01）。
// 绝不直接序列化 entity.Users，确保密码哈希不会流向下游。
func toUserItem(user *entity.Users) *v1.UserItem {
	if user == nil {
		return nil
	}
	item := &v1.UserItem{}
	gconv.Struct(user, item)
	return item
}

// toUserItems 批量转换用户实体列表为安全响应 DTO
func toUserItems(users []entity.Users) []v1.UserItem {
	items := make([]v1.UserItem, 0, len(users))
	for i := range users {
		items = append(items, *toUserItem(&users[i]))
	}
	return items
}

// GetMe 获取当前已认证用户的信息
func GetMe(r *ghttp.Request) {
	var req *v1.GetMeReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	userIDVar := r.GetCtxVar("user_id")
	if userIDVar.IsEmpty() {
		r.SetError(codes.Unauthorized)
		return
	}

	// [Fix] 直接传递 string，不再强制解析为 uuid
	user, err := service.User().GetUserByID(r.Context(), userIDVar.String())
	if err != nil {
		r.SetError(err)
		return
	}

	// [New] 获取用户权限
	permissions, err := service.Permission().GetUserPermissions(r.Context(), user.UserId)
	if err != nil {
		g.Log().Errorf(r.Context(), "[Auth Error] GetUserPermissions failed: %v", err)
		permissions = []string{}
	}

	response.Success(r, v1.GetMeRes{
		UserItem:    toUserItem(user),
		Permissions: permissions,
	})
}

// UpdateMe 更新当前已认证用户的信息
func UpdateMe(r *ghttp.Request) {
	var req *v1.UpdateMeReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	userIDVar := r.GetCtxVar("user_id")
	if userIDVar.IsEmpty() {
		r.SetError(codes.Unauthorized)
		return
	}

	user, err := service.User().UpdateMe(r.Context(), req, userIDVar.String())
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, toUserItem(user))
}

// GetUserList 获取所有用户列表 (分页)
func GetUserList(r *ghttp.Request) {
	var req *v1.GetListReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	users, total, err := service.User().GetAllUsers(r.Context(), req.Page, req.Size, req.Uuid, req.Username, req.Nickname)
	if err != nil {
		r.SetError(err)
		return
	}
	response.SuccessWithPage(r, toUserItems(users), total, req.Page, req.Size)
}

// CreateUser 创建用户
func CreateUser(r *ghttp.Request) {
	var req *v1.CreateUserReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	user, err := service.User().CreateUser(r.Context(), req)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, toUserItem(user))
}

// UpdateUser 更新用户
func UpdateUser(r *ghttp.Request) {
	var req *v1.UpdateUserReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	user, err := service.User().UpdateUser(r.Context(), req)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, toUserItem(user))
}

// GetUserByID 获取指定 ID 的用户信息
func GetUserByID(r *ghttp.Request) {
	userId := r.GetRouterMap()["id"]
	if userId == "" {
		r.SetError(codes.InvalidParams)
		return
	}

	// [Fix] 直接传递 string，不再强制解析为 uuid
	user, err := service.User().GetUserByID(r.Context(), userId)
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, v1.GetUserRes{UserItem: toUserItem(user)})
}

// DeleteUser 删除用户
func DeleteUser(r *ghttp.Request) {
	userId := r.GetRouterMap()["id"]
	if userId == "" {
		r.SetError(codes.InvalidParams)
		return
	}
	err := service.User().DeleteUserByID(r.Context(), userId)
	if err != nil {
		r.SetError(err)
		return
	}
	response.Success(r, nil)
}
