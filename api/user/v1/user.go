// Package v1 用户模块 API 协议定义。
//
// @package v1
// @file api/user/v1/user.go
// @description 定义用户管理、个人信息、权限获取等相关接口的请求与响应结构。
package v1

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
)

// UserItem 用户响应 DTO：仅暴露可下发的字段，绝对不包含 Password（B-SEC-01）。
// 服务端返回用户数据时必须使用该结构，禁止直接序列化 entity.Users。
type UserItem struct {
	UserId         string      `json:"userId"`
	Username       string      `json:"username"`
	Nickname       string      `json:"nickname"`
	Role           string      `json:"role"`
	CreatedAt      *gtime.Time `json:"createdAt"`
	UpdatedAt      *gtime.Time `json:"updatedAt"`
	FailedAttempts int         `json:"failedAttempts"`
	LockoutUntil   *gtime.Time `json:"lockoutUntil"`
	SessionVersion int         `json:"sessionVersion"`
	Version        int         `json:"version"`
}

type GetMeReq struct {
	g.Meta `path:"/users/me" method:"get" tags:"User" summary:"获取当前用户信息"`
}

type GetMeRes struct {
	*UserItem
	Permissions []string `json:"permissions"` // [New] 用户权限列表
}

type UpdateMeReq struct {
	g.Meta      `path:"/users/me" method:"put" tags:"User" summary:"更新当前用户信息"`
	Username    string `json:"username" v:"length:3,20#登录账号长度为3-20位"`
	Nickname    string `json:"nickname" v:"length:2,30#昵称长度为2-30位"`
	OldPassword string `json:"oldPassword" v:"length:8,30#旧密码长度为8-30位"`
	Password    string `json:"password" v:"length:8,30#密码长度为8-30位"`
}

type UpdateMeRes struct{}

type CreateUserReq struct {
	g.Meta          `path:"/users" method:"post" tags:"User" summary:"创建用户"`
	Username        string `json:"username" v:"required|length:3,20#用户名不能为空|用户名长度为3-20位"`
	Password        string `json:"password" v:"required|length:8,30#密码不能为空|密码长度为8-30位"`
	ConfirmPassword string `json:"confirmPassword" v:"required|same:Password#确认密码不能为空|两次输入的密码不一致"`
	Nickname        string `json:"nickname" v:"required|length:2,30#昵称不能为空|昵称长度为2-30位"`
	Role            string `json:"role" v:"required#角色不能为空"`
}

type CreateUserRes struct{}

type UpdateUserReq struct {
	g.Meta          `path:"/users/:id" method:"put" tags:"User" summary:"更新用户"`
	Id              string `json:"id" v:"required#用户ID不能为空" in:"path"`
	Username        string `json:"username" v:"required|length:3,20#用户名不能为空|用户名长度为3-20位"`
	Nickname        string `json:"nickname" v:"required|length:2,30#昵称不能为空|昵称长度为2-30位"`
	Role            string `json:"role" v:"required#角色不能为空"`
	Password        string `json:"password" v:"length:8,30#密码长度为8-30位"`
	ConfirmPassword string `json:"confirmPassword" v:"same:Password#两次输入的密码不一致"`
	OldPassword     string `json:"oldPassword"`
	Version         *int   `json:"version"`
}

type UpdateUserRes struct{}

type GetListReq struct {
	g.Meta   `path:"/users/list" method:"get" tags:"User" summary:"获取用户列表"`
	Page     int    `json:"page" d:"1" v:"min:1#页码最小为1"`
	Size     int    `json:"size" d:"10" v:"max:100#每页数量最大为100"`
	Uuid     string `json:"uuid" v:"uuid#UUID格式不正确"`
	Username string `json:"username"`
	Nickname string `json:"nickname"`
}

type GetListRes struct {
	Total int        `json:"total"`
	Data  []UserItem `json:"data"`
}

type GetUserReq struct {
	g.Meta `path:"/users/:id" method:"get" tags:"User" summary:"获取单个用户信息"`
	Id     string `json:"id" v:"required#用户ID不能为空" in:"path"`
}

type GetUserRes struct {
	*UserItem
}

type DeleteUserReq struct {
	g.Meta `path:"/users/:id" method:"delete" tags:"User" summary:"删除用户"`
	Id     string `json:"id" v:"required#用户ID不能为空" in:"path"`
}

type DeleteUserRes struct{}
