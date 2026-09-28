// @file internal/controller/auth_controller.go
// @description 处理认证相关的 HTTP 请求。
// @modification
//   - [Refactor]: 适配新的错误处理机制，使用 codes 包返回错误。
//   - [Fix]: 修复 UserID 字段引用错误 (UserID -> UserId)。
//   - [Fix]: 修复 UserId 类型不匹配问题 (string vs uuid.UUID)。
//   - [Fix]: 使用 response.Success 包装成功响应，确保返回 {code: 0, message: "Success", data: ...} 格式。

package controller

import (
	v1 "opsboard-backend/api/auth/v1"
	"opsboard-backend/internal/codes"
	"opsboard-backend/internal/dao"
	"opsboard-backend/internal/response"
	"opsboard-backend/internal/service"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// Login 处理用户登录请求，将安全校验与认证逻辑委托给 auth logic 层
func Login(r *ghttp.Request) {
	var req *v1.LoginReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	result, err := service.Auth().Login(r.Context(), &service.LoginInput{
		Username:         req.Username,
		Password:         req.Password,
		ChallengeToken:   req.ChallengeToken,
		ChallengePayload: req.ChallengePayload,
		PoWNonce:         req.PoWNonce,
		ClientIP:         r.GetClientIp(),
		UserAgent:        r.UserAgent(),
		AllParams:        r.GetMap(),
	})
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, v1.LoginRes{
		AccessToken:  result.AccessToken,
		RefreshToken: result.RefreshToken,
		Permissions:  result.Permissions,
	})
}

func RefreshToken(r *ghttp.Request) {
	var req *v1.RefreshReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	claims, err := utility.ValidateRefreshToken(req.RefreshToken)
	if err != nil {
		r.SetError(codes.WithDetail(codes.Unauthorized, "无效或已过期的刷新令牌"))
		return
	}

	userID, ok := claims["user_id"].(string)
	if !ok {
		r.SetError(codes.WithDetail(codes.Unauthorized, "刷新令牌中缺少用户信息"))
		return
	}

	// [Security] 校验 refresh token 中的 sv (session_version) 是否与用户当前版本一致。
	// 若不一致，说明该 token 已被吊销（登录或安全锁定时递增了版本号）。
	tokenSid, ok := claims["sid"].(string)
	if !ok {
		r.SetError(codes.WithDetail(codes.Unauthorized, "刷新令牌缺少会话标识"))
		return
	}

	count, err := dao.UserSessions.Ctx(r.Context()).Where(dao.UserSessions.Columns().SessionId, tokenSid).Count()
	if err != nil || count == 0 {
		r.SetError(codes.WithDetail(codes.Unauthorized, "会话已失效，请重新登录"))
		return
	}

	newAccessToken, err := utility.GenerateAccessToken(userID)
	if err != nil {
		r.SetError(codes.ServerInternal)
		return
	}

	// [Fix] 使用 response.Success 包装响应
	response.Success(r, v1.RefreshRes{AccessToken: newAccessToken})
}

// GetChallenge 签发登录前置的高级防护指令集
func GetChallenge(r *ghttp.Request) {
	token, payloadData := utility.GenerateChallenge()
	response.Success(r, v1.ChallengeRes{
		Token:   token,
		Payload: payloadData,
	})
}

// GetPublicKey 获取用于加密通信的 RSA 公钥
func GetPublicKey(r *ghttp.Request) {
	pubKey := utility.GetServerPublicKey()
	response.Success(r, g.Map{
		"publicKey": pubKey,
	})
}

// Reauth 处理已登录用户的会话续接请求。
// 使用 refreshToken 识别用户身份，校验密码后签发新 token 对。
func Reauth(r *ghttp.Request) {
	var req *v1.ReauthReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	claims, err := utility.ValidateRefreshToken(req.RefreshToken)
	if err != nil {
		r.SetError(codes.WithDetail(codes.Unauthorized, "无效或已过期的刷新令牌"))
		return
	}

	userID, ok := claims["user_id"].(string)
	if !ok {
		r.SetError(codes.WithDetail(codes.Unauthorized, "刷新令牌中缺少用户信息"))
		return
	}

	// [Security] reauth 不校验 sv：因为 /lock 接口已递增 session_version，
	// 若此处校验 sv 会导致用户在锁定界面输入正确密码也无法续接。
	// reauth 以密码作为第二因素，攻击者即使拿到 refresh token 不知道密码也无法续接。

	result, err := service.Auth().Reauth(r.Context(), &service.ReauthInput{
		UserID:    userID,
		Password:  req.Password,
		ClientIP:  r.GetClientIp(),
		UserAgent: r.UserAgent(),
	})
	if err != nil {
		r.SetError(err)
		return
	}

	response.Success(r, v1.ReauthRes{
		AccessToken:  result.AccessToken,
		RefreshToken: result.RefreshToken,
		Permissions:  result.Permissions,
	})
}

// Lock 安全锁定：前端会话超时时调用，递增用户的 session_version 使 refresh token 失效。
// 此接口为幂等操作：即使 refresh token 已过期或被吊销，也返回成功（不泄露 token 有效性）。
func Lock(r *ghttp.Request) {
	var req *v1.LockReq
	if err := r.Parse(&req); err != nil {
		r.SetError(codes.WithDetail(codes.InvalidParams, err.Error()))
		return
	}

	claims, err := utility.ValidateRefreshToken(req.RefreshToken)
	if err != nil {
		// token 无效或已过期，会话已不可续接，直接返回成功（幂等）
		response.Success(r, v1.LockRes{})
		return
	}

	_, ok := claims["user_id"].(string)
	if !ok {
		response.Success(r, v1.LockRes{})
		return
	}

	// 递增 session_version，使该用户所有已签发的 refresh token 失效
	tokenSid, ok := claims["sid"].(string)
	if ok {
		// [Security C2] 仅吊销当前设备的 session_id
		if _, err := dao.UserSessions.Ctx(r.Context()).Where(dao.UserSessions.Columns().SessionId, tokenSid).Delete(); err != nil {
			g.Log().Warningf(r.Context(), "[Lock] Delete user_session failed for sid %s: %v", tokenSid, err)
		}
	}

	response.Success(r, v1.LockRes{})
}
