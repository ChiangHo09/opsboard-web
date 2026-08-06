// ================================================================================
// Code generated and maintained by GoFrame CLI tool. DO NOT EDIT.
// You can delete these comments if you wish manually maintain this interface file.
// ================================================================================

package service

import (
	"context"
	v1 "opsboard-backend/api/user/v1"
	"opsboard-backend/internal/model/entity"
)

type (
	IUser interface {
		// GetUserByUsername 通过用户名从数据库中查询用户
		GetUserByUsername(ctx context.Context, username string) (*entity.Users, error)
		// GetUserByID 通过用户 ID 从数据库中查询用户
		GetUserByID(ctx context.Context, userID string) (*entity.Users, error)
		// GetAllUsers 获取所有用户 (分页+搜索)
		GetAllUsers(ctx context.Context, page int, size int, uuid string, username string, nickname string) ([]entity.Users, int, error)
		// CreateUser 创建用户
		CreateUser(ctx context.Context, req *v1.CreateUserReq) (*entity.Users, error)
		// UpdateUser 更新用户
		UpdateUser(ctx context.Context, req *v1.UpdateUserReq) (*entity.Users, error)
		// UpdateMe 更新个人信息
		UpdateMe(ctx context.Context, req *v1.UpdateMeReq, userID string) (*entity.Users, error)
		// DeleteUserByID 删除用户
		DeleteUserByID(ctx context.Context, userID string) error
		// RecordFailedAttempt 记录登录失败次数并处理锁定逻辑
		RecordFailedAttempt(ctx context.Context, userID string) error
		// ResetFailedAttempts 重置登录失败计数
		ResetFailedAttempts(ctx context.Context, userID string) error
		// IncrementSessionVersion 递增用户的会话版本号，使旧 refresh token 失效
		IncrementSessionVersion(ctx context.Context, userID string) (int, error)
	}
)

var (
	localUser IUser
)

func User() IUser {
	if localUser == nil {
		panic("implement not found for interface IUser, forgot register?")
	}
	return localUser
}

func RegisterUser(i IUser) {
	localUser = i
}
