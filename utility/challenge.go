// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/challenge.go
// @description 提供登录前置的 Challenge 签发与验证功能，
//
//	基于 HMAC-SHA256 签名时间戳，防止自动化脚本伪造表单提交时间。
package utility

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math/rand"
	"time"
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

// GenerateChallenge 签发一个复杂的带 HMAC 签名的防机器人指令集
// 返回值: token (HMAC 签名, hex 编码), payloadData (Base64 JSON)
func GenerateChallenge() (token string, payloadData string) {
	payload := ChallengePayload{
		Timestamp:     time.Now().UnixMilli(),
		Salt:          fmt.Sprintf("%08x", rand.Uint32()),
		HoneypotName:  fmt.Sprintf("form_sys_%06x", rand.Uint32()),
		HoneypotValue: fmt.Sprintf("%08x", rand.Uint32()),
		PoWSeed:       fmt.Sprintf("%016x", rand.Uint64()),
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
func VerifyChallenge(token string, payloadData string, minDuration time.Duration) (payload *ChallengePayload, reason string) {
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
	if elapsed > 10*time.Minute {
		return nil, fmt.Sprintf("challenge 已过期 (%v)", elapsed)
	}

	return &p, ""
}
