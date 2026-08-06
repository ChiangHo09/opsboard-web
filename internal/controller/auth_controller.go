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

	claims, err := utility.ValidateToken(req.RefreshToken)
	if err != nil {
		r.SetError(codes.WithDetail(codes.Unauthorized, "无效或已过期的刷新令牌"))
		return
	}

	userID, ok := claims["user_id"].(string)
	if !ok {
		r.SetError(codes.WithDetail(codes.Unauthorized, "刷新令牌中缺少用户信息"))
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

	claims, err := utility.ValidateToken(req.RefreshToken)
	if err != nil {
		r.SetError(codes.WithDetail(codes.Unauthorized, "无效或已过期的刷新令牌"))
		return
	}

	userID, ok := claims["user_id"].(string)
	if !ok {
		r.SetError(codes.WithDetail(codes.Unauthorized, "刷新令牌中缺少用户信息"))
		return
	}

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
