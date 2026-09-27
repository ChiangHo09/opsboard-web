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

	// [Security]: 仅超级管理员能为新用户分配超级管理员角色，防止普通管理员提权
	roleCode, roleId, err := s.resolveAndValidateRole(ctx, req.Role, true)
	if err != nil {
		return nil, err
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
			Role:      roleCode,
			CreatedAt: gtime.Now(),
			UpdatedAt: gtime.Now(),
		}).Insert()
		if err != nil {
			return err
		}
		return s.setUserRole(ctx, tx, newId, roleId)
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
		if p == "*:*" {
			isSuperAdmin = true
			break
		}
	}

	// 1. 如果目标用户是管理员/超级管理员，且当前操作者不是超级管理员，则拒绝 (防止普通管理员篡改高层账户)
	targetUserPermissions, _ := service.Permission().GetUserPermissions(ctx, req.Id)
	isTargetSuper := false
	for _, p := range targetUserPermissions {
		if p == "*:*" {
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

	// [Security]: 解析并校验新的角色编码（含超级管理员角色二次校验）
	roleId := ""
	if req.Role != "" {
		var err error
		normalizedRole, resolvedRoleId, err := s.resolveAndValidateRole(ctx, req.Role, isSuperAdmin)
		if err != nil {
			return nil, err
		}
		updateData.Role = normalizedRole
		roleId = resolvedRoleId
	}

	var usernameChanged bool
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
		usernameChanged = true
	}

	// [Security]: 校验新密码复杂度，在写库之前完成，确保密码字段被正确写入
	if req.Password != "" {
		if !isSuperAdmin {
			if req.OldPassword == "" {
				return nil, codes.WithDetail(codes.InvalidParams, "修改密码时必须提供原密码")
			}
			oldPwdMatches, err := utility.VerifyPassword(req.OldPassword, user.Password)
			if err != nil {
				return nil, codes.WithDetail(codes.InvalidParams, "原密码不正确")
			}
			if !oldPwdMatches {
				return nil, codes.WithDetail(codes.InvalidParams, "原密码不正确")
			}
		}
		if err := utility.ValidatePasswordComplexity(req.Password); err != nil {
			return nil, err
		}
		hashedPassword, err := utility.HashPassword(req.Password)
		if err != nil {
			return nil, err
		}
		updateData.Password = hashedPassword
	}

	if req.Version != nil {
		updateData.Version = utility.NextVersion(req.Version)
	}

	var updatedUser *entity.Users
	err = dao.Users.Transaction(ctx, func(ctx context.Context, tx gdb.TX) error {
		query, locked := utility.ApplyVersionLock(
			dao.Users.Ctx(ctx).Where(dao.Users.Columns().UserId, req.Id),
			dao.Users.Columns().Version, req.Version,
		)

		res, err := query.Data(updateData).Update()
		if err != nil {
			return err
		}

		if err := utility.AssertVersionAffected(res, locked); err != nil {
			return err
		}

		// [New]: 若角色被更新，同步 user_roles 关联（先清后插，保持唯一约束稳定）
		if roleId != "" {
			if _, err := dao.UserRoles.Ctx(ctx).
				Where(dao.UserRoles.Columns().UserId, req.Id).
				Delete(); err != nil {
				return err
			}
			if err := s.setUserRole(ctx, tx, req.Id, roleId); err != nil {
				return err
			}
		}

		updatedUser, err = s.GetUserByID(ctx, req.Id)
		return err
	})
	if err != nil {
		return nil, err
	}

	// [Security] 登录账号变更后递增会话版本号，吊销旧 refresh token 强制重新登录
	if usernameChanged {
		if _, verr := s.IncrementSessionVersion(ctx, req.Id); verr != nil {
			g.Log().Warningf(ctx, "[UpdateUser] IncrementSessionVersion failed for user %s: %v", req.Id, verr)
		}
	}

	return updatedUser, nil
}

// UpdateMe 更新个人信息
func (s *sUser) UpdateMe(ctx context.Context, req *v1.UpdateMeReq, userID string) (*entity.Users, error) {
	updateData := do.Users{
		UpdatedAt: gtime.Now(),
	}
	if req.Nickname != "" {
		updateData.Nickname = utility.StripHTML(req.Nickname)
	}

	var user *entity.Users
	oldPwdVerified := false

	var usernameChanged bool
	if req.Username != "" {
		var err error
		if user == nil {
			user, err = s.GetUserByID(ctx, userID)
			if err != nil {
				return nil, err
			}
			if user == nil {
				return nil, codes.UserNotFound
			}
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
			usernameChanged = true
		}
	}

	if usernameChanged && req.Password == "" {
		if req.OldPassword == "" {
			return nil, codes.WithDetail(codes.InvalidParams, "修改登录账号时必须提供当前密码")
		}
		oldPwdMatches, err := utility.VerifyPassword(req.OldPassword, user.Password)
		if err != nil {
			return nil, codes.WithDetail(codes.InvalidParams, "当前密码不正确")
		}
		if !oldPwdMatches {
			return nil, codes.WithDetail(codes.InvalidParams, "当前密码不正确")
		}
		oldPwdVerified = true
	}

	if req.Password != "" {
		if req.OldPassword == "" {
			return nil, codes.WithDetail(codes.InvalidParams, "修改密码时必须提供旧密码")
		}

		if user == nil {
			var err error
			user, err = s.GetUserByID(ctx, userID)
			if err != nil {
				return nil, err
			}
			if user == nil {
				return nil, codes.UserNotFound
			}
		}

		if !oldPwdVerified {
			// 校验旧密码（Argon2id 哈希比对）
			oldPwdMatches, err := utility.VerifyPassword(req.OldPassword, user.Password)
			if err != nil {
				return nil, codes.WithDetail(codes.InvalidParams, "旧密码不正确")
			}
			if !oldPwdMatches {
				return nil, codes.WithDetail(codes.InvalidParams, "旧密码不正确")
			}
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
	if err != nil {
		return nil, err
	}

	// [Security] 登录账号变更后递增会话版本号，吊销旧 refresh token 强制重新登录
	if usernameChanged {
		if _, verr := s.IncrementSessionVersion(ctx, userID); verr != nil {
			g.Log().Warningf(ctx, "[UpdateMe] IncrementSessionVersion failed for user %s: %v", userID, verr)
		}
	}

	return updatedUser, nil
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
		if p == "*:*" {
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

// resolveAndValidateRole 将用户输入的角色编码归一化，并返回该角色在 roles 表中的编码与 role_id（以 0 值区分）。
// 安全要点：非超级管理员输入超级管理员角色（ADMIN/ROLE_ADMIN）时将返回拒绝，防止提权。
// 容错：若角色编码在 roles 表中不存在（如遗留自由文本），不报错，仅返回规范化编码与空 roleId，
//
//	由调用方决定是否跳过 user_roles 写入（与该用户拥有的实际权限一致）。
func (s *sUser) resolveAndValidateRole(ctx context.Context, roleInput string, isSuperAdmin bool) (string, string, error) {
	roleCode := roleInput
	switch roleInput {
	case "ADMIN":
		roleCode = "ROLE_ADMIN"
	case "USER":
		roleCode = "ROLE_USER"
	}

	if roleCode == "ROLE_ADMIN" && !isSuperAdmin {
		return "", "", codes.WithDetail(codes.Forbidden, "只有超级管理员才能分配超级管理员角色")
	}

	var role *entity.Roles
	err := dao.Roles.Ctx(ctx).
		WhereIn(dao.Roles.Columns().Code, []interface{}{roleInput, roleCode}).
		Scan(&role)
	if err != nil {
		return "", "", err
	}
	if role == nil {
		// 角色未在 roles 表中定义，保留原编码、无关联 role_id
		return roleCode, "", nil
	}
	return role.Code, role.RoleId, nil
}

// setUserRole 在事务内为用户写入一条 user_roles 关联记录。
// 应在 dao 事务回调中调用：传入的 ctx 已携带当前事务上下文。
// 依赖 uk_user_roles(user_id, role_id) 唯一约束保证幂等；roleId 为空时跳过写入。
func (s *sUser) setUserRole(ctx context.Context, _ gdb.TX, userID, roleId string) error {
	if roleId == "" {
		return nil
	}
	_, err := dao.UserRoles.Ctx(ctx).Data(do.UserRoles{
		UserId:    userID,
		RoleId:    roleId,
		CreatedAt: gtime.Now(),
	}).Insert()
	return err
}
