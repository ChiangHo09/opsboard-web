// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/password.go
// @description 提供密码相关的验证及哈希的工具函数。
package utility

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"opsboard-backend/internal/codes"
	"strings"
	"unicode"

	"github.com/gogf/gf/v2/errors/gerror"
	"golang.org/x/crypto/argon2"
)

// Argon2 推荐参数
const (
	argonMemory      = 64 * 1024 // 64 MB
	argonIterations  = 3
	argonParallelism = 2
	argonSaltLength  = 16
	argonKeyLength   = 32
)

// HashPassword 使用 Argon2id 算法生成密码哈希
func HashPassword(password string) (string, error) {
	salt := make([]byte, argonSaltLength)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}

	hash := argon2.IDKey([]byte(password), salt, argonIterations, argonMemory, argonParallelism, argonKeyLength)

	// 格式: $argon2id$v=19$m=65536,t=3,p=2$base64(salt)$base64(hash)
	b64Salt := base64.RawStdEncoding.EncodeToString(salt)
	b64Hash := base64.RawStdEncoding.EncodeToString(hash)

	encodedHash := fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s", argon2.Version, argonMemory, argonIterations, argonParallelism, b64Salt, b64Hash)

	return encodedHash, nil
}

// VerifyPassword 验证明文密码与 Argon2id 哈希是否匹配
func VerifyPassword(password, encodedHash string) (bool, error) {
	parts := strings.Split(encodedHash, "$")
	if len(parts) != 6 {
		return false, gerror.New("密码哈希格式非法")
	}

	var memory, iterations uint32
	var parallelism uint8

	// 格式: $argon2id$v=19$m=65536,t=3,p=2$base64(salt)$base64(hash)
	// parts 拆分后: [0]"", [1]"argon2id", [2]"v=19", [3]"m=65536,t=3,p=2", [4]salt, [5]hash
	_, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &memory, &iterations, &parallelism)
	if err != nil {
		return false, err
	}

	salt, err := base64.RawStdEncoding.DecodeString(parts[4])
	if err != nil {
		return false, err
	}

	hash, err := base64.RawStdEncoding.DecodeString(parts[5])
	if err != nil {
		return false, err
	}

	newHash := argon2.IDKey([]byte(password), salt, iterations, memory, parallelism, uint32(len(hash)))

	if subtle.ConstantTimeCompare(hash, newHash) == 1 {
		return true, nil
	}

	return false, nil
}

// ValidatePasswordComplexity 校验密码复杂度
// 要求密码长度 >= 8
// 至少包含大写字母、小写字母、数字、特殊字符中的 三种
func ValidatePasswordComplexity(password string) error {
	if len(password) < 8 {
		return codes.WithDetail(codes.InvalidParams, "密码长度必须至少为8位")
	}

	var hasUpper, hasLower, hasNumber, hasSpecial bool

	for _, ch := range password {
		switch {
		case unicode.IsUpper(ch):
			hasUpper = true
		case unicode.IsLower(ch):
			hasLower = true
		case unicode.IsNumber(ch):
			hasNumber = true
		case unicode.IsPunct(ch) || unicode.IsSymbol(ch) || strings.ContainsRune(" !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~", ch):
			hasSpecial = true
		}
	}

	typesCount := 0
	if hasUpper {
		typesCount++
	}
	if hasLower {
		typesCount++
	}
	if hasNumber {
		typesCount++
	}
	if hasSpecial {
		typesCount++
	}

	if typesCount < 3 {
		return codes.WithDetail(codes.InvalidParams, "密码复杂度不足：必须包含大写字母、小写字母、数字和特殊字符中的至少三种")
	}

	return nil
}
