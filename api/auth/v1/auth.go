// @file api/auth/v1/auth.go
// @description 认证相关的 API 请求和响应结构定义。
// @modification
//   - [Feature]: 从 controller 提取结构体到 api 层，符合 GoFrame v2 规范。
//   - [Feature]: 新增 Challenge 签发接口和蜜罐+时间戳验证字段。

package v1

import "github.com/gogf/gf/v2/frame/g"

type LoginReq struct {
	g.Meta   `path:"/auth/login" method:"post" tags:"Auth" summary:"用户登录"`
	Username string `json:"username" v:"required#用户名不能为空"`
	Password string `json:"password" v:"required|length:8,30#密码不能为空|密码长度为8-30位"`
	// Challenge 高级防机器人验证：Token 和 Payload
	ChallengeToken   string `json:"ct,omitempty"`
	ChallengePayload string `json:"cp,omitempty"`
	PoWNonce         int    `json:"cn,omitempty"`
	ClientEnv        string `json:"ce,omitempty"`
}

type LoginRes struct {
	AccessToken  string   `json:"accessToken"`
	RefreshToken string   `json:"refreshToken"`
	Permissions  []string `json:"permissions"` // [New] 用户权限列表
}

// ChallengeRes 登录前置的 Challenge 签发响应
type ChallengeRes struct {
	Token   string `json:"token"`
	Payload string `json:"payload"`
}

type RefreshReq struct {
	g.Meta       `path:"/auth/refresh" method:"post" tags:"Auth" summary:"刷新令牌"`
	RefreshToken string `json:"refreshToken" v:"required#刷新令牌不能为空"`
}

type RefreshRes struct {
	AccessToken string `json:"accessToken"`
}

type ReauthReq struct {
	g.Meta       `path:"/auth/reauth" method:"post" tags:"Auth" summary:"会话续接"`
	RefreshToken string `json:"refreshToken" v:"required#刷新令牌不能为空"`
	Password     string `json:"password" v:"required|length:8,30#密码不能为空|密码长度为8-30位"`
}

type ReauthRes struct {
	AccessToken  string   `json:"accessToken"`
	RefreshToken string   `json:"refreshToken"`
	Permissions  []string `json:"permissions"`
}

// LockReq 安全锁定请求：前端会话超时触发，使当前用户的 refresh token 失效
type LockReq struct {
	g.Meta       `path:"/auth/lock" method:"post" tags:"Auth" summary:"安全锁定"`
	RefreshToken string `json:"refreshToken" v:"required#刷新令牌不能为空"`
}

type LockRes struct {
	// 空响应，前端只关心请求是否成功
}
