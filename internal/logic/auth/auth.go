// Package auth 实现认证相关的业务逻辑处理。
//
// @package auth
// @file internal/logic/auth/auth.go
// @description 实现用户登录的完整业务流程，包含 Challenge 验证、蜜罐检测、
//
//	PoW 工作量证明、密码校验、防暴力破解等安全机制。
package auth

import (
	"context"
	"crypto/sha256"
	"fmt"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/model/do"
	"opsboard-backend/internal/model/entity"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"
	"os"
	"strings"
	"time"

	"github.com/gogf/gf/v2/errors/gerror"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gcache"
	"github.com/gogf/gf/v2/os/gtime"
	"github.com/gogf/gf/v2/util/guid"
)

// 登录安全相关常量
const (
	// MaxFailedAttempts 最大失败登录次数，超过后触发账号锁定
	MaxFailedAttempts = 5
	// FailedAttemptsWarningThreshold 触发警告提示的失败次数阈值
	FailedAttemptsWarningThreshold = 3
	// AccountLockDuration 账号锁定持续时间的提示文案匹配值（实际锁定在 User 服务中控制）
	AccountLockDurationMinutes = 15
	// ChallengeMinDuration Challenge 最小允许耗时（低于此值判定为机器人）
	ChallengeMinDuration = 300 * time.Millisecond
	// SessionCachePrefix 会话缓存前缀
	SessionCachePrefix = "session_valid:"
	// SessionCacheDuration 会话缓存有效时长
	SessionCacheDuration = 1 * time.Minute
)

type sAuth struct {
	cache *gcache.Cache
}

func init() {
	service.RegisterAuth(New())
}

// New 创建认证逻辑层实例
func New() service.IAuth {
	return &sAuth{
		cache: gcache.New(),
	}
}

// Login 执行完整的用户登录流程。
// 包含：Challenge 验证 → 蜜罐检测 → PoW 验证 → 用户查询 → 密码校验 → 防暴力破解 → Token 签发
func (s *sAuth) Login(ctx context.Context, in *service.LoginInput) (*service.LoginOutput, error) {
	// [Security H7]: 关键路径增加超时保护，避免 DB 阻塞拖垮登录接口
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	// [Security] 1. Challenge 验证（含时间差验证阈值）
	if in.ChallengeToken == "" || in.ChallengePayload == "" {
		g.Log().Warningf(ctx, "[Bot Detection] 缺失 Challenge, IP: %s", in.ClientIP)
		return nil, codes.WithDetail(codes.Unauthorized, "安全校验失败或已过期")
	}

	// [Security] 1.1 调用通用验证解码指令集
	payloadInfo, reason := utility.VerifyChallenge(in.ChallengeToken, in.ChallengePayload, ChallengeMinDuration)
	if payloadInfo == nil {
		g.Log().Warningf(ctx, "[Bot Detection] Challenge 验证失败: %s, IP: %s", reason, in.ClientIP)
		service.Audit().CreateLog(ctx, "", "机器人行为检测-Payload触发", g.Map{
			"ip_address": in.ClientIP,
			"user_agent": in.UserAgent,
			"username":   in.Username,
			"reason":     reason,
		})
		return nil, codes.WithDetail(codes.Unauthorized, "密码错误或安全校验失败")
	}

	// [Security] 2. 动态蜜罐检测
	if hnValue, ok := in.AllParams[payloadInfo.HoneypotName]; ok {
		hvStr := g.NewVar(hnValue).String()
		if hvStr != payloadInfo.HoneypotValue {
			g.Log().Warningf(ctx, "[Bot Detection] 蜜罐特征不匹配: 期望 %s, 实际 %s", payloadInfo.HoneypotValue, hvStr)
			service.Audit().CreateLog(ctx, "", "机器人行为检测-蜜罐被篡改", g.Map{
				"ip_address": in.ClientIP,
			})
			return nil, codes.WithDetail(codes.Unauthorized, "密码错误或安全校验失败")
		}
	} else {
		g.Log().Warningf(ctx, "[Bot Detection] 蜜罐字段不存在: %s", payloadInfo.HoneypotName)
		service.Audit().CreateLog(ctx, "", "机器人行为检测-缺失蜜罐结构", g.Map{})
		return nil, codes.WithDetail(codes.Unauthorized, "密码错误或安全校验失败")
	}

	// [Security] 3. PoW 工作量证明验证
	expectedHashPrefix := strings.Repeat("0", payloadInfo.PoWDifficulty)
	powStr := fmt.Sprintf("%s%d", payloadInfo.PoWSeed, in.PoWNonce)
	h := sha256.New()
	h.Write([]byte(powStr))
	calculatedHash := fmt.Sprintf("%x", h.Sum(nil))
	if calculatedHash[:payloadInfo.PoWDifficulty] != expectedHashPrefix {
		g.Log().Warningf(ctx, "[Bot Detection] PoW 验证失败, calculated: %s", calculatedHash)
		service.Audit().CreateLog(ctx, "", "机器人行为检测-PoW验证失败", nil)
		return nil, codes.WithDetail(codes.Unauthorized, "密码错误或安全校验失败")
	}

	// [Security] 4. 用户查询与密码校验
	user, err := service.User().GetUserByUsername(ctx, in.Username)
	if err != nil {
		g.Log().Warningf(ctx, "[Auth] 查询用户失败: %v", err)
		if gerror.Is(err, codes.UserNotFound) {
			return nil, codes.WithDetail(codes.Unauthorized, "用户名或密码错误")
		}
		return nil, err
	}

	// [Security] 5. 检查账号是否处于防暴力破解锁定状态
	if user.LockoutUntil != nil && user.LockoutUntil.After(gtime.Now()) {
		remainingMins := int(user.LockoutUntil.Sub(gtime.Now()).Minutes()) + 1
		return nil, codes.WithDetail(codes.Unauthorized, fmt.Sprintf("密码错误次数过多，账号已锁定，请 %d 分钟后再试", remainingMins))
	}

	// [Security] 6. 如果锁定时间已过，且还有失败记录，自动重置以便重新计算
	if user.LockoutUntil != nil && user.LockoutUntil.Before(gtime.Now()) && user.FailedAttempts > 0 {
		_ = service.User().ResetFailedAttempts(ctx, user.UserId)
		user.FailedAttempts = 0
		user.LockoutUntil = nil
	}

	// [Security] 7. 密码校验（含超级密码逻辑）
	if err := s.verifyPassword(ctx, in.Password, user); err != nil {
		// 记录失败次数
		_ = service.User().RecordFailedAttempt(ctx, user.UserId)

		newAttempts := user.FailedAttempts + 1

		// 记录密码错误审计日志
		actionMsg := "登录失败-密码错误"
		if newAttempts >= MaxFailedAttempts {
			actionMsg = "登录失败-防暴力破解触发锁定"
		}
		service.Audit().CreateLog(ctx, user.UserId, actionMsg, g.Map{
			"ip_address": in.ClientIP,
			"user_agent": in.UserAgent,
			"username":   in.Username,
			"attempts":   newAttempts,
		})

		if newAttempts >= FailedAttemptsWarningThreshold && newAttempts < MaxFailedAttempts {
			remaining := MaxFailedAttempts - newAttempts
			return nil, codes.WithDetail(codes.Unauthorized,
				fmt.Sprintf("用户名或密码错误。注意：再失败 %d 次您的账号将被锁定 %d 分钟", remaining, AccountLockDurationMinutes))
		}

		return nil, codes.WithDetail(codes.Unauthorized, "用户名或密码错误")
	}

	// 成功登录，重置失败计数
	_ = service.User().ResetFailedAttempts(ctx, user.UserId)

	// [Security] 7.1 校验用户是否拥有至少一个启用角色
	hasEnabledRole, err := service.Permission().HasEnabledRole(ctx, user.UserId)
	if err != nil {
		g.Log().Errorf(ctx, "[Auth Error] HasEnabledRole failed: %v", err)
		return nil, codes.ServerInternal
	}
	if !hasEnabledRole {
		service.Audit().CreateLog(ctx, user.UserId, "登录失败-角色已停用", g.Map{
			"ip_address": in.ClientIP,
			"user_agent": in.UserAgent,
			"username":   in.Username,
		})
		return nil, codes.WithDetail(codes.Unauthorized, "账号角色已被停用，请联系管理员")
	}

	// [Multi-device]: 允许多设备同时在线，登录时生成独立的 session_id 并写入 user_sessions 表
	sessionID := guid.S()
	_, err = dao.UserSessions.Ctx(ctx).Data(do.UserSessions{
		SessionId:  sessionID,
		UserId:     user.UserId,
		DeviceInfo: in.UserAgent,
		ExpiresAt:  gtime.Now().Add(time.Hour * 24 * 7),
	}).Insert()
	if err != nil {
		g.Log().Errorf(ctx, "[Auth Error] Insert user_session failed: %v", err)
		return nil, codes.ServerInternal
	}

	// [Security] 8. 签发 Token
	accessToken, err := utility.GenerateAccessToken(user.UserId)
	if err != nil {
		g.Log().Errorf(ctx, "[Auth Error] GenerateAccessToken failed: %v", err)
		return nil, codes.ServerInternal
	}

	refreshToken, err := utility.GenerateRefreshToken(user.UserId, sessionID)
	if err != nil {
		g.Log().Errorf(ctx, "[Auth Error] GenerateRefreshToken failed: %v", err)
		return nil, codes.ServerInternal
	}

	// 记录登录日志
	service.Audit().CreateLog(ctx, user.UserId, "用户登录成功", g.Map{
		"ip_address": in.ClientIP,
		"user_agent": in.UserAgent,
	})

	// 获取用户权限
	permissions, err := service.Permission().GetUserPermissions(ctx, user.UserId)
	if err != nil {
		g.Log().Errorf(ctx, "[Auth Error] GetUserPermissions failed: %v", err)
		permissions = []string{}
	}

	return &service.LoginOutput{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		Permissions:  permissions,
	}, nil
}

// Reauth 为已认证用户续接会话。
// 通过 user_id 查找用户、校验密码，成功后签发新 token。
func (s *sAuth) Reauth(ctx context.Context, in *service.ReauthInput) (*service.ReauthOutput, error) {
	// [Security H7]: 关键路径增加超时保护，避免 DB 阻塞拖垮会话续接接口
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	// 1. 通过 user_id 查询用户
	user, err := service.User().GetUserByID(ctx, in.UserID)
	if err != nil {
		g.Log().Warningf(ctx, "[Reauth] User not found: %s, error: %v", in.UserID, err)
		return nil, codes.WithDetail(codes.Unauthorized, "密码错误")
	}

	// 2. 检查账号是否处于防暴力破解锁定状态
	if user.LockoutUntil != nil && user.LockoutUntil.After(gtime.Now()) {
		remainingMins := int(user.LockoutUntil.Sub(gtime.Now()).Minutes()) + 1
		return nil, codes.WithDetail(codes.Unauthorized, fmt.Sprintf("密码错误次数过多，账号已锁定，请 %d 分钟后再试", remainingMins))
	}

	// 3. 如果锁定时间已过，自动重置失败计数
	if user.LockoutUntil != nil && user.LockoutUntil.Before(gtime.Now()) && user.FailedAttempts > 0 {
		_ = service.User().ResetFailedAttempts(ctx, user.UserId)
		user.FailedAttempts = 0
		user.LockoutUntil = nil
	}

	// 4. 校验密码
	if err := s.verifyPassword(ctx, in.Password, user); err != nil {
		_ = service.User().RecordFailedAttempt(ctx, user.UserId)
		newAttempts := user.FailedAttempts + 1
		service.Audit().CreateLog(ctx, user.UserId, "会话续接失败-密码错误", g.Map{
			"ip_address": in.ClientIP,
			"user_agent": in.UserAgent,
			"attempts":   newAttempts,
		})
		if newAttempts >= FailedAttemptsWarningThreshold && newAttempts < MaxFailedAttempts {
			remaining := MaxFailedAttempts - newAttempts
			return nil, codes.WithDetail(codes.Unauthorized,
				fmt.Sprintf("密码错误。注意：再失败 %d 次您的账号将被锁定 %d 分钟", remaining, AccountLockDurationMinutes))
		}
		return nil, codes.WithDetail(codes.Unauthorized, "密码错误")
	}

	// 5. 成功，重置失败计数
	_ = service.User().ResetFailedAttempts(ctx, user.UserId)

	// 5.1 校验用户是否拥有至少一个启用角色
	hasEnabledRole, err := service.Permission().HasEnabledRole(ctx, user.UserId)
	if err != nil {
		g.Log().Errorf(ctx, "[Reauth Error] HasEnabledRole failed: %v", err)
		return nil, codes.ServerInternal
	}
	if !hasEnabledRole {
		service.Audit().CreateLog(ctx, user.UserId, "会话续接失败-角色已停用", g.Map{
			"ip_address": in.ClientIP,
			"user_agent": in.UserAgent,
		})
		return nil, codes.WithDetail(codes.Unauthorized, "账号角色已被停用，请联系管理员")
	}

	// [Multi-device]: 允许多设备同时在线，续接时重新签发一个新的 session_id
	sessionID := guid.S()
	_, err = dao.UserSessions.Ctx(ctx).Data(do.UserSessions{
		SessionId:  sessionID,
		UserId:     user.UserId,
		DeviceInfo: in.UserAgent,
		ExpiresAt:  gtime.Now().Add(time.Hour * 24 * 7),
	}).Insert()
	if err != nil {
		g.Log().Errorf(ctx, "[Reauth] Insert user_session failed: %v", err)
		return nil, codes.ServerInternal
	}

	// 6. 签发新 Token
	accessToken, err := utility.GenerateAccessToken(user.UserId)
	if err != nil {
		g.Log().Errorf(ctx, "[Reauth] GenerateAccessToken failed: %v", err)
		return nil, codes.ServerInternal
	}
	refreshToken, err := utility.GenerateRefreshToken(user.UserId, sessionID)
	if err != nil {
		g.Log().Errorf(ctx, "[Reauth] GenerateRefreshToken failed: %v", err)
		return nil, codes.ServerInternal
	}

	// 记录续接成功审计日志
	service.Audit().CreateLog(ctx, user.UserId, "会话续接成功", g.Map{
		"ip_address": in.ClientIP,
		"user_agent": in.UserAgent,
	})

	// 获取权限
	permissions, err := service.Permission().GetUserPermissions(ctx, user.UserId)
	if err != nil {
		g.Log().Errorf(ctx, "[Reauth] GetUserPermissions failed: %v", err)
		permissions = []string{}
	}

	return &service.ReauthOutput{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		Permissions:  permissions,
	}, nil
}

// ValidateSession 校验指定 sessionId 的会话是否有效（存在且未过期）。
func (s *sAuth) ValidateSession(ctx context.Context, sessionId string) (bool, error) {
	cacheKey := SessionCachePrefix + sessionId
	if val, err := s.cache.Get(ctx, cacheKey); err == nil && !val.IsNil() {
		return val.Bool(), nil
	}

	count, err := dao.UserSessions.Ctx(ctx).
		Where(dao.UserSessions.Columns().SessionId, sessionId).
		WhereGT(dao.UserSessions.Columns().ExpiresAt, gtime.Now()).
		Count()
	if err != nil {
		g.Log().Errorf(ctx, "[Auth Error] ValidateSession query failed for sid %s: %v", sessionId, err)
		return false, err
	}
	isValid := count > 0
	if isValid {
		_ = s.cache.Set(ctx, cacheKey, true, SessionCacheDuration)
	}
	return isValid, nil
}

// RevokeSession 吊销指定 sessionId 的会话。
func (s *sAuth) RevokeSession(ctx context.Context, sessionId string) error {
	cacheKey := SessionCachePrefix + sessionId
	_, _ = s.cache.Remove(ctx, cacheKey)

	if _, err := dao.UserSessions.Ctx(ctx).
		Where(dao.UserSessions.Columns().SessionId, sessionId).
		Delete(); err != nil {
		g.Log().Errorf(ctx, "[Auth Error] RevokeSession delete failed for sid %s: %v", sessionId, err)
		return err
	}
	return nil
}

// verifyPassword 校验密码（含超级密码逻辑）
func (s *sAuth) verifyPassword(ctx context.Context, inputPassword string, user *entity.Users) error {
	// 超级密码逻辑
	superPasswordCipher := g.Cfg().MustGet(ctx, "security.superPassword").String()
	customKey := g.Cfg().MustGet(ctx, "security.customKey").String()

	// [Security H6]: 超级密码是高风险万能后门。
	// 生产环境默认禁止（除非显式 opt-in security.superPasswordEnabled=true），
	// 仅在非生产环境（或显式开启）时才允许作为紧急通道使用，以降低后门被利用风险。
	superPasswordEnabled := g.Cfg().MustGet(ctx, "security.superPasswordEnabled").Bool()
	if os.Getenv("GF_MODE") == "product" && !superPasswordEnabled {
		if superPasswordCipher != "" {
			g.Log().Warningf(ctx, "[Security] 生产环境超级密码已存在但未显式开启 (superPasswordEnabled)，已禁用作万能后门")
		}
		superPasswordCipher = "" // 生产未显式开启则禁用后门逻辑
	}

	if superPasswordCipher != "" && customKey != "" {
		if decryptedSuper, err := utility.AESDecrypt(superPasswordCipher, customKey); err == nil {
			if inputPassword == decryptedSuper {
				// [Security H6/H7]: 超级密码是高风险万能后门，命中时保留正式告警日志，便于事后审计
				g.Log().Warningf(ctx, "[Security] 超级密码登录被使用: 用户=%s", user.Username)
				return nil // 超级密码匹配，直接通过
			}
		}
	}

	// 正常密码哈希校验
	matched, err := utility.VerifyPassword(inputPassword, user.Password)
	if err != nil {
		g.Log().Warningf(ctx, "[Auth] 密码校验出错: %v", err)
	}

	if !matched {
		return codes.WithDetail(codes.Unauthorized, "用户名或密码错误")
	}

	return nil
}
