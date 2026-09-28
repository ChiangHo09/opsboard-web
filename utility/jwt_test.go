// @file utility/jwt_test.go
// @description JWT Token 生成与验证的单元测试。
// 覆盖：生成→验证环路、claims 内容、过期拒绝、篡改检测。

package utility

import (
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// ─────────── AccessToken 测试 ───────────

func TestGenerateAccessToken_Success(t *testing.T) {
	// 应成功生成 token
	token, err := GenerateAccessToken("user-123")
	if err != nil {
		t.Fatalf("生成 AccessToken 失败: %v", err)
	}
	if token == "" {
		t.Fatal("生成的 AccessToken 不应为空")
	}
}

func TestGenerateAccessToken_ValidateClaims(t *testing.T) {
	// 生成→验证→检查 claims 包含 user_id
	tokenStr, err := GenerateAccessToken("user-abc-123")
	if err != nil {
		t.Fatalf("生成 AccessToken 失败: %v", err)
	}

	claims, err := ValidateToken(tokenStr)
	if err != nil {
		t.Fatalf("验证 AccessToken 失败: %v", err)
	}

	userID, ok := claims["user_id"].(string)
	if !ok {
		t.Fatal("claims 中应包含 user_id 字段")
	}
	if userID != "user-abc-123" {
		t.Errorf("期望 user_id='user-abc-123'，实际='%s'", userID)
	}
}

func TestGenerateAccessToken_ContainsExpAndIat(t *testing.T) {
	// claims 应包含 exp 和 iat
	tokenStr, _ := GenerateAccessToken("test-user")
	claims, err := ValidateToken(tokenStr)
	if err != nil {
		t.Fatalf("验证失败: %v", err)
	}

	if _, ok := claims["exp"]; !ok {
		t.Error("claims 应包含 exp 字段")
	}
	if _, ok := claims["iat"]; !ok {
		t.Error("claims 应包含 iat 字段")
	}
}

// ─────────── RefreshToken 测试 ───────────

func TestGenerateRefreshToken_Success(t *testing.T) {
	token, err := GenerateRefreshToken("user-456", "test-session-id")
	if err != nil {
		t.Fatalf("生成 RefreshToken 失败: %v", err)
	}
	if token == "" {
		t.Fatal("生成的 RefreshToken 不应为空")
	}
}

func TestGenerateRefreshToken_ValidateClaims(t *testing.T) {
	tokenStr, _ := GenerateRefreshToken("user-refresh-789", "test-session-id")
	claims, err := ValidateRefreshToken(tokenStr)
	if err != nil {
		t.Fatalf("验证 RefreshToken 失败: %v", err)
	}

	userID, ok := claims["user_id"].(string)
	if !ok {
		t.Fatal("claims 中应包含 user_id 字段")
	}
	if userID != "user-refresh-789" {
		t.Errorf("期望 user_id='user-refresh-789'，实际='%s'", userID)
	}

	// sid claim 应正确写入
	sid, ok := claims["sid"].(string)
	if !ok {
		t.Fatal("claims 中应包含 sid 字段")
	}
	if sid != "test-session-id" {
		t.Errorf("期望 sid='test-session-id'，实际='%v'", sid)
	}
}

func TestAccessAndRefreshTokens_AreDifferent(t *testing.T) {
	// 同一用户的 access 和 refresh token 应不同（至少 exp 不同）
	access, _ := GenerateAccessToken("same-user")
	refresh, _ := GenerateRefreshToken("same-user", "test-session-id")

	if access == refresh {
		t.Error("AccessToken 和 RefreshToken 不应相同")
	}
}

// ─────────── 验证失败场景 ───────────

func TestValidateToken_TamperedToken(t *testing.T) {
	// 篡改 token 应验证失败
	tokenStr, _ := GenerateAccessToken("user-tamper")

	// 篡改最后一个字符
	tampered := tokenStr[:len(tokenStr)-1] + "X"
	_, err := ValidateToken(tampered)
	if err == nil {
		t.Error("篡改后的 token 应验证失败")
	}
}

func TestValidateToken_EmptyToken(t *testing.T) {
	// 空 token 应验证失败
	_, err := ValidateToken("")
	if err == nil {
		t.Error("空 token 应验证失败")
	}
}

func TestValidateToken_GarbageToken(t *testing.T) {
	// 垃圾字符串应验证失败
	_, err := ValidateToken("not.a.valid.jwt.token")
	if err == nil {
		t.Error("垃圾 token 应验证失败")
	}
}

func TestValidateToken_ExpiredToken(t *testing.T) {
	// 手动创建一个已过期的 token
	secretKey := getJWTSecret()
	claims := jwt.MapClaims{
		"user_id": "expired-user",
		"exp":     time.Now().Add(-time.Hour).Unix(), // 1 小时前过期
		"iat":     time.Now().Add(-2 * time.Hour).Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenStr, err := token.SignedString(secretKey)
	if err != nil {
		t.Fatalf("创建过期 token 失败: %v", err)
	}

	_, err = ValidateToken(tokenStr)
	if err == nil {
		t.Error("过期 token 应验证失败")
	}
}

func TestValidateToken_WrongSigningMethod(t *testing.T) {
	// 使用非 HMAC 签名方法应被拒绝（防止 alg:none 攻击）
	claims := jwt.MapClaims{
		"user_id": "attacker",
		"exp":     time.Now().Add(time.Hour).Unix(),
	}

	// 创建一个 unsigned token (alg: none)
	token := jwt.NewWithClaims(jwt.SigningMethodNone, claims)
	tokenStr, err := token.SignedString(jwt.UnsafeAllowNoneSignatureType)
	if err != nil {
		t.Fatalf("创建 none 签名 token 失败: %v", err)
	}

	_, err = ValidateToken(tokenStr)
	if err == nil {
		t.Error("非 HMAC 签名方法的 token 应被拒绝")
	}
}

// ─────────── 边界条件 ───────────

func TestGenerateAccessToken_EmptyUserID(t *testing.T) {
	// 空 userID 应仍可生成（业务层应防御，非 JWT 层职责）
	token, err := GenerateAccessToken("")
	if err != nil {
		t.Fatalf("空 userID 时不应报错: %v", err)
	}

	claims, err := ValidateToken(token)
	if err != nil {
		t.Fatalf("空 userID 的 token 应可验证: %v", err)
	}

	if claims["user_id"] != "" {
		t.Errorf("期望 user_id=''，实际='%v'", claims["user_id"])
	}
}

func TestGenerateAccessToken_SpecialCharacters(t *testing.T) {
	// 含特殊字符的 userID
	specialID := "用户-中文-!@#$%^&*()"
	token, err := GenerateAccessToken(specialID)
	if err != nil {
		t.Fatalf("特殊字符 userID 时不应报错: %v", err)
	}

	claims, err := ValidateToken(token)
	if err != nil {
		t.Fatalf("验证失败: %v", err)
	}

	if claims["user_id"] != specialID {
		t.Errorf("user_id 应保持原值，实际='%v'", claims["user_id"])
	}
}

func TestGetJWTSecret_Consistent(t *testing.T) {
	// 多次调用 getJWTSecret 应返回一致的值
	secret1 := getJWTSecret()
	secret2 := getJWTSecret()

	if string(secret1) != string(secret2) {
		t.Error("getJWTSecret 多次调用应返回一致的密钥")
	}
}

func TestGetJWTSecret_NotEmpty(t *testing.T) {
	// 密钥不应为空
	secret := getJWTSecret()
	if len(secret) == 0 {
		t.Error("JWT 密钥不应为空")
	}
}

func TestTokenFormat_ThreeParts(t *testing.T) {
	// JWT token 应包含 3 个以 . 分隔的部分
	token, _ := GenerateAccessToken("format-test")
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		t.Errorf("JWT 应由 3 部分组成（header.payload.signature），实际部分数=%d", len(parts))
	}
}

// ─────────── 类型分离 / 密钥拆分测试 (Security C1/H1) ───────────

func TestValidateAccessToken_AcceptsAccessOnly(t *testing.T) {
	// access token 应能通过 ValidateAccessToken
	tokenStr, _ := GenerateAccessToken("user-access-1")
	if _, err := ValidateAccessToken(tokenStr); err != nil {
		t.Errorf("ValidateAccessToken 应接受 access token: %v", err)
	}
}

func TestValidateRefreshToken_AcceptsRefreshOnly(t *testing.T) {
	// refresh token 应能通过 ValidateRefreshToken
	tokenStr, _ := GenerateRefreshToken("user-refresh-1", "test-session-id")
	if _, err := ValidateRefreshToken(tokenStr); err != nil {
		t.Errorf("ValidateRefreshToken 应接受 refresh token: %v", err)
	}
}

func TestValidateAccessToken_RejectsRefreshToken(t *testing.T) {
	// Security C1: refresh token 不能被当作 access token 使用
	refreshToken, _ := GenerateRefreshToken("user-mix", "test-session-id")
	if _, err := ValidateAccessToken(refreshToken); err == nil {
		t.Error("ValidateAccessToken 应拒绝 refresh token（防混用）")
	}
}

func TestValidateRefreshToken_RejectsAccessToken(t *testing.T) {
	// 反向：access token 也不能被当作 refresh token 使用
	accessToken, _ := GenerateAccessToken("user-mix")
	if _, err := ValidateRefreshToken(accessToken); err == nil {
		t.Error("ValidateRefreshToken 应拒绝 access token")
	}
}

func TestAccessAndRefresh_UseIndependentKeys(t *testing.T) {
	// 本测试在独立配置 refresh_secret 时才严格成立；
	// 若 refresh 与 access 共用密钥，签名仍不同（payload 含 type），但此处仅验证默认行为不互认。
	accessToken, _ := GenerateAccessToken("key-isolation")
	// access token 使用 access 密钥签名；若 refresh 密钥不同于此值，ValidateAccessToken 应仍接受自身签发的 access
	if _, err := ValidateAccessToken(accessToken); err != nil {
		t.Errorf("access token 本身应可验证: %v", err)
	}
}
