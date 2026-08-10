// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/challenge.go
// @description 提供登录前置的 Challenge 签发与验证功能，
//
//	基于 HMAC-SHA256 签名时间戳，防止自动化脚本伪造表单提交时间。
package utility

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/os/gcache"
)

// ChallengePayload 定义了后端下发给前端的高级防机器人指令集
type ChallengePayload struct {
	Timestamp     int64  `json:"ts"`   // 签发时间戳，用于计算耗时和过期验证
	Salt          string `json:"salt"` // 随机盐，防重放
	HoneypotName  string `json:"hn"`   // 动态生成的无语义蜜罐字段名
	HoneypotValue string `json:"hv"`   // 动态生成的蜜罐字段应填入的特征值
	PoWSeed       string `json:"ps"`   // 工作量证明用的随机种子
	PoWDifficulty int    `json:"pd"`   // 工作量证明难度(前导0数量)
}

// challengeSecret 用于 HMAC 签名的内部密钥，由 JWT Secret 派生而来
func challengeSecret() []byte {
	jwtSecret := getJWTSecret()
	h := sha256.Sum256(append(jwtSecret, []byte("::challenge-salt")...))
	return h[:]
}

// challengeConsumedCache 记录已被消费的 challenge token，用于一次性消费防重放 (Security C3)。
// 缓存 TTL 略大于 challenge 过期窗口（10 分钟），确保窗口内的重复提交被拦截。
var challengeConsumedCache = gcache.New()

// challengeMaxTTL challenge 有效窗口（与过期校验一致），用于一次性消费缓存的保留时长。
const challengeMaxTTL = 10 * time.Minute

// randHex 使用 crypto/rand 生成 n 字节安全随机数的十六进制字符串 (Security C4)。
// 失败时返回空字符串并调用 panic，因为随机源故障属于不可恢复的致命错误。
func randHex(n int) string {
	buf := make([]byte, n)
	if _, err := rand.Read(buf); err != nil {
		panic(fmt.Sprintf("crypto/rand 生成随机数失败: %v", err))
	}
	return hex.EncodeToString(buf)
}

// GenerateChallenge 签发一个复杂的带 HMAC 签名的防机器人指令集
// 返回值: token (HMAC 签名, hex 编码), payloadData (Base64 JSON)
func GenerateChallenge() (token string, payloadData string) {
	payload := ChallengePayload{
		Timestamp:     time.Now().UnixMilli(),
		Salt:          randHex(4),
		HoneypotName:  fmt.Sprintf("form_sys_%s", randHex(3)),
		HoneypotValue: randHex(4),
		PoWSeed:       randHex(8),
		PoWDifficulty: 3, // 默认难度为 3 (针对 SHA256，需要前导3个字符为'0'，对浏览器极快，对批量脚本有一定消耗)
	}

	jsonBytes, _ := json.Marshal(payload)
	payloadData = base64.StdEncoding.EncodeToString(jsonBytes)

	mac := hmac.New(sha256.New, challengeSecret())
	mac.Write([]byte(payloadData))
	token = hex.EncodeToString(mac.Sum(nil))

	return
}

// VerifyChallenge 验证指令集签名是否合法，并解析返回完整的 Payload 对象
//
// 参数:
//   - token: 前端提交的 HMAC 签名
//   - payloadData: 前端原样提交回来的 Base64 JSON 字符串
//   - minDuration: 最小允许耗时
//
// 返回值:
//   - payload: 解析后的指令集信息，用于后续的业务逻辑校验
//   - reason: 如果验证失败，失败原因描述
//
// [Security C3]: 增加一次性消费（nonce 去重）。同一 token 在有效窗口内被重复提交时拒绝，
// 防止攻击者捕获一次合法 challenge+payload 后无限重放绕过反机器人。
func VerifyChallenge(token string, payloadData string, minDuration time.Duration) (payload *ChallengePayload, reason string) {
	ctx := context.Background()

	// 0. 一次性消费检查：token (HMAC 签名) 已使用过则拒绝
	consumedOwner, err := challengeConsumedCache.Get(ctx, token)
	if err == nil && consumedOwner != nil {
		return nil, "challenge 已使用，一次性凭证不可重放"
	}

	// 1. 验证 HMAC 签名
	mac := hmac.New(sha256.New, challengeSecret())
	mac.Write([]byte(payloadData))
	expectedMAC := hex.EncodeToString(mac.Sum(nil))

	if !hmac.Equal([]byte(token), []byte(expectedMAC)) {
		return nil, "challenge 签名不匹配或被篡改"
	}

	// 2. 解析 Payload
	jsonBytes, err := base64.StdEncoding.DecodeString(payloadData)
	if err != nil {
		return nil, "payload 解码失败"
	}

	var p ChallengePayload
	if err := json.Unmarshal(jsonBytes, &p); err != nil {
		return nil, "payload 数据格式异常"
	}

	// 3. 检查时间差
	elapsed := time.Since(time.UnixMilli(p.Timestamp))
	if elapsed < minDuration {
		return nil, fmt.Sprintf("提交过快 (%dms < %dms), 疑似机器人", elapsed.Milliseconds(), minDuration.Milliseconds())
	}

	// 4. 防过期验证
	if elapsed > challengeMaxTTL {
		return nil, fmt.Sprintf("challenge 已过期 (%v)", elapsed)
	}

	// 5. 一次性消费登记：仅在签名、时间校验全部通过后调用目标接口前消费。
	//    保留时长取 challenge 有效窗口，保证窗口内的重放被拦截。
	_ = challengeConsumedCache.Set(ctx, token, struct{}{}, challengeMaxTTL) // 失败时静默，签名/时间校验仍生效

	return &p, ""
}
