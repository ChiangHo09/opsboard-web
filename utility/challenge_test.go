// @file utility/challenge_test.go
// @description Challenge 签发与验证的单元测试。
// 覆盖：随机源安全性 (C4)、一次性消费防重放 (C3)、过期与快速提交拦截。

package utility

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"testing"
	"time"
)

// makeChallenge 构造一个 Timestamp 为 pastTimeAgo 的、经过合法签名的 challenge，
// 用于绕过 minDuration / 过期校验，专注测试一次性消费逻辑。
func makeChallenge(t *testing.T, pastTimeAgo time.Duration) (token, payloadData string) {
	payload := ChallengePayload{
		Timestamp:     time.Now().Add(-pastTimeAgo).UnixMilli(),
		Salt:          "deadbeef01",
		HoneypotName:  "form_sys_test",
		HoneypotValue: "1234abcd",
		PoWSeed:       "seed000100020003",
		PoWDifficulty: 3,
	}
	jsonBytes, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal payload 失败: %v", err)
	}
	payloadData = base64.StdEncoding.EncodeToString(jsonBytes)

	mac := hmac.New(sha256.New, challengeSecret())
	mac.Write([]byte(payloadData))
	token = hex.EncodeToString(mac.Sum(nil))
	return token, payloadData
}

func TestChallenge_ReplayRejected(t *testing.T) {
	// Security C3: 同一 token 在有效窗口内重复提交应被拒绝（一次性消费）。
	// 用过去 1 分钟的时间戳，满足 minDuration=0 且处于 10 分钟有效窗口内。
	token, payloadData := makeChallenge(t, time.Minute)

	_, reason := VerifyChallenge(token, payloadData, time.Duration(0))
	if reason != "" {
		t.Fatalf("首次验证应成功，实际 reason=%s", reason)
	}

	// 再次提交同一 token：应因已消费而被拒绝
	_, reason = VerifyChallenge(token, payloadData, time.Duration(0))
	if reason == "" {
		t.Fatal("重复提交同一 challenge 应被拒绝（防重放）")
	}
	if reason != "challenge 已使用，一次性凭证不可重放" {
		t.Errorf("期望一次性消费提示，实际 reason=%s", reason)
	}
}

func TestChallenge_TamperedPayloadRejected(t *testing.T) {
	// 篡改 payloadData 导致 HMAC 不匹配，应被拒绝
	token, payloadData := makeChallenge(t, time.Minute)
	_ = token

	tampered := payloadData + "AAAA"
	if _, reason := VerifyChallenge("deadbeef", tampered, time.Duration(0)); reason == "" {
		t.Fatal("签名不匹配的 challenge 应验证失败")
	}
}

func TestChallenge_TooFastRejected(t *testing.T) {
	// 提交过快（elapsed < minDuration）应拒绝
	token, payloadData := makeChallenge(t, time.Millisecond) // 仅 1ms 前，必小于任意正 minDuration
	if _, reason := VerifyChallenge(token, payloadData, time.Second); reason == "" {
		t.Fatal("提交过快应被拒绝")
	}
}

func TestChallenge_ExpiredRejected(t *testing.T) {
	// 超过 10 分钟窗口应视为过期
	token, payloadData := makeChallenge(t, 11*time.Minute)
	if _, reason := VerifyChallenge(token, payloadData, time.Duration(0)); reason == "" {
		t.Fatal("过期 challenge 应被拒绝")
	}
}

func TestChallenge_GeneratedRandomFieldsUnique(t *testing.T) {
	// Security C4: 随机字段应使用安全随机源，且多次生成不重复
	seen := map[string]bool{}
	for i := 0; i < 20; i++ {
		_, payloadData := GenerateChallenge()
		jsonBytes, err := base64.StdEncoding.DecodeString(payloadData)
		if err != nil {
			t.Fatalf("解码生成 payload 失败: %v", err)
		}
		var p ChallengePayload
		if err := json.Unmarshal(jsonBytes, &p); err != nil {
			t.Fatalf("解析生成 payload 失败: %v", err)
		}
		if p.Salt == "" || p.PoWSeed == "" || p.HoneypotValue == "" || p.HoneypotName == "" {
			t.Fatal("生成的随机字段不应为空")
		}
		if seen[p.Salt] || seen[p.PoWSeed] || seen[p.HoneypotValue] {
			t.Fatal("generate 出的随机字段不应重复")
		}
		seen[p.Salt], seen[p.PoWSeed], seen[p.HoneypotValue] = true, true, true
	}
}
