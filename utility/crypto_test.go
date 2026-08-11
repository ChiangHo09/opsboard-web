// @file utility/crypto_test.go
// @description AES 加解密单元测试（覆盖 AESEncrypt/AESDecrypt/AESDecryptWithKeys 与 Raw 变体）。
// 断言只验证 AES-GCM 加解密环路与密钥派生算法的输出长度，不绑定具体 KDF，
// 以便在 MD5→SHA-256 迁移后仍作为回归基线。

package utility

import (
	"strings"
	"testing"
)

func TestAESRoundTrip(t *testing.T) {
	cases := []struct {
		name  string
		plain string
		key   string
	}{
		{"simple", "192.168.50.100", "m5-test-key"},
		{"chinese", "服务器IP 10.10.1.5 内网地址", "a-b-c-主密钥-@2026"},
		{"special-chars", `proxy:80?tls&host="a"<b>#c`, "k3y!@# $%^&*()"},
		{"long-text", strings.Repeat("这是一段需要加密的较长明文 content / padding ", 20), "some-secret"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			cipher, err := AESEncrypt(tc.plain, tc.key)
			if err != nil {
				t.Fatalf("AESEncrypt failed: %v", err)
			}
			if cipher == "" {
				t.Fatal("AESEncrypt returned empty ciphertext")
			}
			got, err := AESDecrypt(cipher, tc.key)
			if err != nil {
				t.Fatalf("AESDecrypt failed: %v", err)
			}
			if got != tc.plain {
				t.Errorf("roundtrip mismatch: got %q want %q", got, tc.plain)
			}
		})
	}
}

func TestAESDecryptWrongKey(t *testing.T) {
	cipher, err := AESEncrypt("10.0.0.1", "correct-key")
	if err != nil {
		t.Fatalf("AESEncrypt failed: %v", err)
	}
	if _, err := AESDecrypt(cipher, "wrong-key"); err == nil {
		t.Error("expected error when decrypting with wrong key, got nil")
	}
}

func TestAESDecryptWithKeys(t *testing.T) {
	mainKey := "current-main-key"
	oldKey := "old-key-123"
	plain := "172.16.1.9"

	// 用旧密钥加密，主密钥应解不开
	oldCipher, err := AESEncrypt(plain, oldKey)
	if err != nil {
		t.Fatalf("AESEncrypt(oldKey) failed: %v", err)
	}
	if _, err := AESDecrypt(oldCipher, mainKey); err == nil {
		t.Fatal("main key should not decrypt ciphertext made with old key")
	}

	// 用 [main, old] 顺序，应通过索引 1 (旧密钥) 解开
	got, idx, err := AESDecryptWithKeys(oldCipher, []string{mainKey, oldKey})
	if err != nil {
		t.Fatalf("AESDecryptWithKeys failed: %v", err)
	}
	if idx != 1 {
		t.Errorf("expected index=1 (old key), got %d", idx)
	}
	if got != plain {
		t.Errorf("mismatch: got %q want %q", got, plain)
	}

	// 空 key 应被跳过
	if _, _, err := AESDecryptWithKeys(oldCipher, []string{"", oldKey}); err != nil {
		t.Fatalf("empty-key skip failed: %v", err)
	}

	// 所有 key 都错时返回错误
	if _, _, err := AESDecryptWithKeys(oldCipher, []string{"a", "b"}); err == nil {
		t.Error("expected error when no key matches, got nil")
	}
}

func TestAESDecryptWithKeysIndexZero(t *testing.T) {
	mainKey := "cur"
	cipher, err := AESEncrypt("10.1.1.1", mainKey)
	if err != nil {
		t.Fatalf("AESEncrypt failed: %v", err)
	}
	_, idx, err := AESDecryptWithKeys(cipher, []string{mainKey, "stale"})
	if err != nil {
		t.Fatalf("AESDecryptWithKeys failed: %v", err)
	}
	if idx != 0 {
		t.Errorf("expected index=0 (main key), got %d", idx)
	}
}

func TestAESRawRoundTrip(t *testing.T) {
	// AES-256 key: 32 字节
	key := make([]byte, 32)
	for i := range key {
		key[i] = byte(i + 1)
	}
	plain := `{"username":"sudo","cmd":"whoami"}`

	cipher, err := AESEncryptRaw(plain, key)
	if err != nil {
		t.Fatalf("AESEncryptRaw failed: %v", err)
	}
	got, err := AESDecryptRaw(cipher, key)
	if err != nil {
		t.Fatalf("AESDecryptRaw failed: %v", err)
	}
	if got != plain {
		t.Errorf("raw roundtrip mismatch: got %q want %q", got, plain)
	}
}

func TestAESRawWrongKey(t *testing.T) {
	key := make([]byte, 32)
	for i := range key {
		key[i] = byte(i + 1)
	}
	badKey := make([]byte, 32)
	for i := range badKey {
		badKey[i] = byte(i + 2)
	}

	cipher, err := AESEncryptRaw("payload", key)
	if err != nil {
		t.Fatalf("AESEncryptRaw failed: %v", err)
	}
	if _, err := AESDecryptRaw(cipher, badKey); err == nil {
		t.Error("expected AES-GCM auth failure with wrong key, got nil")
	}
}

func TestAESDerivedKeyLengthIsValid(t *testing.T) {
	// 无论当前 KDF 是 MD5(16B) 还是 SHA-256(32B)，派生出的 key 都必须能被 aes.NewCipher 接受。
	// 这里通过真实加解密隐式验证，并额外验证密文形式稳定（base64 非空且可再次解密）。
	for _, key := range []string{"k", "a-longer-secret-key-for-testing-2026"} {
		cipher, err := AESEncrypt("data", key)
		if err != nil {
			t.Fatalf("AESEncrypt with key %q failed: %v", key, err)
		}
		if strings.ContainsAny(cipher, "\n\r ") {
			t.Errorf("ciphertext contains whitespace for key %q: %q", key, cipher)
		}
		if got, err := AESDecrypt(cipher, key); err != nil || got != "data" {
			t.Errorf("redis decrypt failed for key %q: err=%v got=%q", key, err, got)
		}
	}
}
