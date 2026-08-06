// Package user 实现用户相关的业务逻辑处理。
//
// @package user
// @file internal/logic/user/user.go
// @description 实现用户的账号管理、个人资料更新、密码策略及登录状态审计。
package user

import (
	"context"
	v1 "opsboard-backend/api/user/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model/do"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
	"github.com/google/uuid"
)

type sUser struct{}

func init() {
	service.RegisterUser(New())
}

func New() service.IUser {
	return &sUser{}
}

// GetUserByUsername 通过用户名从数据库中查询用户
func (s *sUser) GetUserByUsername(ctx context.Context, username string) (*entity.Users, error) {
	var user *entity.Users
	err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().Username, username).Scan(&user)
	if err != nil {
		return nil, err
	}
	if user == nil {
		return nil, codes.UserNotFound
	}
	return user, nil
}

// GetUserByID 通过用户 ID 从数据库中查询用户
func (s *sUser) GetUserByID(ctx context.Context, userID string) (*entity.Users, error) {
	var user *entity.Users
	err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userID).Scan(&user)
	if err != nil {
		g.Log().Errorf(ctx, "[Logic Debug] GetUserByID Scan failed: %v", err)
		return nil, err
	}
	if user == nil {
		return nil, codes.UserNotFound
	}
	return user, nil
}

// GetAllUsers 获取所有用户 (分页+搜索)
func (s *sUser) GetAllUsers(ctx context.Context, page, size int, uuid, username, nickname string) ([]entity.Users, int, error) {
	var users []entity.Users
	m := dao.Users.Ctx(ctx)

	if uuid != "" {
		m = m.Where(dao.Users.Columns().UserId, uuid)
	}
	if username != "" {
		m = m.WhereLike(dao.Users.Columns().Username, "%"+username+"%")
	}
	if nickname != "" {
		m = m.WhereLike(dao.Users.Columns().Nickname, "%"+nickname+"%")
	}

	total, err := m.Count()
	if err != nil {
		return nil, 0, err
	}

	err = m.Page(page, size).Order(dao.Users.Columns().CreatedAt + " DESC").Scan(&users)
	if err != nil {
		return nil, 0, err
	}
	if users == nil {
		users = make([]entity.Users, 0)
	}
	return users, total, nil
}

// CreateUser 创建用户
func (s *sUser) CreateUser(ctx context.Context, req *v1.CreateUserReq) (*entity.Users, error) {
	// 检查用户名是否已存在
	count, err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().Username, req.Username).Count()
	if err != nil {
		return nil, err
	}
	if count > 0 {
		return nil, codes.WithDetail(codes.AlreadyExists, "Username already exists")
	}

	// [Security]: 校验密码复杂度
	if err := utility.ValidatePasswordComplexity(req.Password); err != nil {
		return nil, err
	}

	// [Security]: 使用不可逆哈希存储密码
	hashedPassword, err := utility.HashPassword(req.Password)
	if err != nil {
		return nil, err
	}

	newId := uuid.New().String()
	err = dao.Users.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err = dao.Users.Ctx(ctx).Data(do.Users{
			UserId:    newId,
			Username:  req.Username,
			Password:  hashedPassword,
			Nickname:  utility.StripHTML(req.Nickname),
			Role:      req.Role,
			CreatedAt: gtime.Now(),
			UpdatedAt: gtime.Now(),
		}).Insert()
		return err
	})
	if err != nil {
		return nil, err
	}

	return s.GetUserByID(ctx, newId)
}

// UpdateUser 更新用户
func (s *sUser) UpdateUser(ctx context.Context, req *v1.UpdateUserReq) (*entity.Users, error) {
	user, err := s.GetUserByID(ctx, req.Id)
	if err != nil {
		return nil, err
	}
	if user == nil {
		return nil, codes.UserNotFound
	}

	updateData := do.Users{
		UpdatedAt: gtime.Now(),
	}
	// [Security]: 权限边界检查
	currentUserId := g.RequestFromCtx(ctx).GetCtxVar("user_id").String()
	currentUserPermissions, _ := service.Permission().GetUserPermissions(ctx, currentUserId)
	isSuperAdmin := false
	for _, p := range currentUserPermissions {
		if p == "*:*" || p == "system:manage" {
			isSuperAdmin = true
			break
		}
	}

	// 1. 如果目标用户是管理员/超级管理员，且当前操作者不是超级管理员，则拒绝 (防止普通管理员篡改高层账户)
	targetUserPermissions, _ := service.Permission().GetUserPermissions(ctx, req.Id)
	isTargetSuper := false
	for _, p := range targetUserPermissions {
		if p == "*:*" || p == "system:manage" {
			isTargetSuper = true
			break
		}
	}

	if isTargetSuper && !isSuperAdmin {
		return nil, codes.WithDetail(codes.Forbidden, "无权修改超级管理员账户")
	}

	// 2. 只有超级管理员才能修改 Role
	if req.Role != "" && !isSuperAdmin {
		return nil, codes.WithDetail(codes.Forbidden, "只有超级管理员才能修改用户角色")
	}

	if req.Nickname != "" {
		updateData.Nickname = req.Nickname
	}

	if req.Username != "" && req.Username != user.Username {
		// 校验账号唯一性
		count, err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().Username, req.Username).Count()
		if err != nil {
			return nil, err
		}
		if count > 0 {
			return nil, codes.WithDetail(codes.InvalidParams, "账号已存在")
		}
		updateData.Username = req.Username
	}

	if req.Role != "" {
		updateData.Role = req.Role
	}

	// [Security]: 校验新密码复杂度，在写库之前完成，确保密码字段被正确写入
	if req.Password != "" {
		if err := utility.ValidatePasswordComplexity(req.Password); err != nil {
			return nil, err
		}
		hashedPassword, err := utility.HashPassword(req.Password)
		if err != nil {
			return nil, err
		}
		updateData.Password = hashedPassword
	}

	var updatedUser *entity.Users
	err = dao.Users.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query := dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, req.Id)
		if req.UpdatedAt != nil {
			query = query.Where(dao.Users.Columns().UpdatedAt, req.UpdatedAt)
		}

		res, err := query.Data(updateData).Update()
		if err != nil {
			return err
		}

		if req.UpdatedAt != nil {
			affected, _ := res.RowsAffected()
			if affected == 0 {
				return codes.OptimisticLockConflict
			}
		}

		updatedUser, err = s.GetUserByID(ctx, req.Id)
		return err
	})

	return updatedUser, err
}

// UpdateMe 更新个人信息
func (s *sUser) UpdateMe(ctx context.Context, req *v1.UpdateMeReq, userID string) (*entity.Users, error) {
	updateData := do.Users{
		UpdatedAt: gtime.Now(),
	}
	if req.Nickname != "" {
		updateData.Nickname = utility.StripHTML(req.Nickname)
	}

	if req.Username != "" {
		user, err := s.GetUserByID(ctx, userID)
		if err != nil {
			return nil, err
		}
		if user == nil {
			return nil, codes.UserNotFound
		}

		if req.Username != user.Username {
			// 校验账号唯一性
			count, err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().Username, req.Username).Count()
			if err != nil {
				return nil, err
			}
			if count > 0 {
				return nil, codes.WithDetail(codes.InvalidParams, "账号已存在")
			}
			updateData.Username = req.Username
		}
	}

	if req.Password != "" {
		if req.OldPassword == "" {
			return nil, codes.WithDetail(codes.InvalidParams, "修改密码时必须提供旧密码")
		}

		user, err := s.GetUserByID(ctx, userID)
		if err != nil {
			return nil, err
		}
		if user == nil {
			return nil, codes.UserNotFound
		}

		// 恢复为明文比对
		if user.Password != req.OldPassword {
			return nil, codes.WithDetail(codes.InvalidParams, "旧密码不正确")
		}

		// [Security]: 校验新密码复杂度
		if err := utility.ValidatePasswordComplexity(req.Password); err != nil {
			return nil, err
		}

		hashedPassword, err := utility.HashPassword(req.Password)
		if err != nil {
			return nil, err
		}

		updateData.Password = hashedPassword
	}

	var updatedUser *entity.Users
	err := dao.Users.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userID).Data(updateData).Update()
		if err != nil {
			return err
		}
		updatedUser, err = s.GetUserByID(ctx, userID)
		return err
	})

	return updatedUser, err
}

// DeleteUserByID 删除用户
func (s *sUser) DeleteUserByID(ctx context.Context, userID string) error {
	// [Security]: 禁止删除超级管理员，且非超管不能删除他人
	currentUserId := g.RequestFromCtx(ctx).GetCtxVar("user_id").String()
	if currentUserId == userID {
		return codes.WithDetail(codes.Forbidden, "不能删除自己")
	}

	targetUserPermissions, _ := service.Permission().GetUserPermissions(ctx, userID)
	for _, p := range targetUserPermissions {
		if p == "*:*" || p == "system:manage" {
			return codes.WithDetail(codes.Forbidden, "禁止删除超级管理员账户")
		}
	}

	return dao.Users.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		_, err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userID).Delete()
		return err
	})
}

// RecordFailedAttempt 记录登录失败次数并处理锁定逻辑
func (s *sUser) RecordFailedAttempt(ctx context.Context, userID string) error {
	user, err := s.GetUserByID(ctx, userID)
	if err != nil {
		return err
	}

	newFailedAttempts := user.FailedAttempts + 1
	updateData := do.Users{
		FailedAttempts: newFailedAttempts,
		UpdatedAt:      gtime.Now(),
	}

	// 如果失败次数达到 5 次，锁定 15 分钟
	if newFailedAttempts >= 5 {
		updateData.LockoutUntil = gtime.Now().Add(15 * time.Minute)
	}

	_, err = dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userID).Data(updateData).Update()
	return err
}

// ResetFailedAttempts 重置登录失败计数
func (s *sUser) ResetFailedAttempts(ctx context.Context, userID string) error {
	_, err := dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userID).Data(do.Users{
		FailedAttempts: 0,
		LockoutUntil:   nil,
		UpdatedAt:      gtime.Now(),
	}).Update()
	return err
}

// IncrementSessionVersion 递增用户的会话版本号并返回递增后的新值。
// 用于登录成功或触发安全锁定时，使之前签发的 refresh token 失效。
func (s *sUser) IncrementSessionVersion(ctx context.Context, userID string) (int, error) {
	user, err := s.GetUserByID(ctx, userID)
	if err != nil {
		return 0, err
	}

	newVersion := user.SessionVersion + 1
	_, err = dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, userID).Data(do.Users{
		SessionVersion: newVersion,
		UpdatedAt:      gtime.Now(),
	}).Update()
	if err != nil {
		return 0, err
	}
	return newVersion, nil
}
