// Package utility 为项目提供通用的加解密、校验等工具函数。
//
// @package utility
// @file utility/crypto.go
// @description 提供通用的加解密、密钥管理等工具函数。
package utility

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/pem"
	"github.com/gogf/gf/v2/errors/gerror"
	"io"
)

const (
	// [SECURITY WARNING]: 下述为开发期硬编码占位密钥，严禁在生产环境直接使用！
	// 生产环境应通过配置文件加载外部受保护的密钥文件。
	serverPrivateKeyPEM = `-----BEGIN RSA PRIVATE KEY-----
MIIEpAIBAAKCAQEA0FvR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77
vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR6
90xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690x
J+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6
U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0
R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77
vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR6
90xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690x
J+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6
U/0IKf6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690
xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+
6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/
0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R7
7vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR
690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690
xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+
6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/
0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R7
7vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR
690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690
xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+
6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/
0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R7
7vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR
690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690
xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+
6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/
0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R7
7vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR
690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690
xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+
6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/
0RAAA==
-----END RSA PRIVATE KEY-----`
	serverPublicKeyPEM = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0FvR690xJ+6U/0R77vR6
90xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ
+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/
0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77
vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR690xJ+6U/0R77vR69
0xJ+6U/0IQIDAQAB
-----END PUBLIC KEY-----`
)

// GetServerPublicKey 返回用于客户端加密的 RSA 公钥
func GetServerPublicKey() string {
	return serverPublicKeyPEM
}

// GetServerPrivateKey 返回服务端解密的 RSA 私钥
func GetServerPrivateKey() string {
	return serverPrivateKeyPEM
}

// RSADecrypt 使用 RSA 私钥解密数据 (通常用于解密 AES 密钥)
func RSADecrypt(cipherTextB64 string, privKeyPEM string) (string, error) {
	block, _ := pem.Decode([]byte(privKeyPEM))
	if block == nil {
		return "", gerror.New("PEM 私钥解码失败")
	}

	privKey, err := x509.ParsePKCS1PrivateKey(block.Bytes)
	if err != nil {
		return "", err
	}

	cipherText, err := base64.StdEncoding.DecodeString(cipherTextB64)
	if err != nil {
		return "", err
	}

	plainText, err := rsa.DecryptPKCS1v15(rand.Reader, privKey, cipherText)
	if err != nil {
		return "", err
	}

	return string(plainText), nil
}

// AESEncrypt 使用 AES-GCM 模式加密数据
// key 为任意长度文本，内部通过 SHA-256 派生成 32 字节密钥(AES-256)。
// [Fix M5]: 原实现用 MD5 派生 16 字节(AES-128)，MD5 非安全哈希，现升级为 SHA-256。
func AESEncrypt(plainText, key string) (string, error) {
	sum := sha256.Sum256([]byte(key))
	actualKey := sum[:]

	block, err := aes.NewCipher(actualKey)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}

	cipherText := gcm.Seal(nonce, nonce, []byte(plainText), nil)
	return base64.StdEncoding.EncodeToString(cipherText), nil
}

// AESDecrypt 使用单个密钥尝试解密数据
func AESDecrypt(cipherTextB64, key string) (string, error) {
	plain, _, err := AESDecryptWithKeys(cipherTextB64, []string{key})
	return plain, err
}

// AESDecryptWithKeys 使用一组密钥列表尝试解密数据
// 返回解密后的明文、成功解密的密钥索引(index)，以及可能的错误。
// 如果 index > 0，说明使用了备用密钥（旧密钥）解密成功。
func AESDecryptWithKeys(cipherTextB64 string, keys []string) (string, int, error) {
	data, err := base64.StdEncoding.DecodeString(cipherTextB64)
	if err != nil {
		return "", -1, err
	}

	// [Fix M5]: 与 AESEncrypt 对齐，改用 SHA-256 派生成 32 字节密钥(AES-256)。
	for i, key := range keys {
		if key == "" {
			continue
		}

		sum := sha256.Sum256([]byte(key))
		actualKey := sum[:]

		block, err := aes.NewCipher(actualKey)
		if err != nil {
			continue // 尝试下一个密钥
		}

		gcm, err := cipher.NewGCM(block)
		if err != nil {
			continue
		}

		nonceSize := gcm.NonceSize()
		if len(data) < nonceSize {
			continue
		}

		nonce, cipherText := data[:nonceSize], data[nonceSize:]
		plainText, err := gcm.Open(nil, nonce, cipherText, nil)
		if err == nil {
			return string(plainText), i, nil
		}
	}

	return "", -1, gerror.New("所有密钥均无法解密数据")
}

// AESEncryptRaw 使用原始的 32 字节 Key 进行 AES-256-GCM 加密，适配前端 WebCrypto API
func AESEncryptRaw(plainText string, actualKey []byte) (string, error) {
	block, err := aes.NewCipher(actualKey)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}

	cipherText := gcm.Seal(nonce, nonce, []byte(plainText), nil)
	return base64.StdEncoding.EncodeToString(cipherText), nil
}

// AESDecryptRaw 使用原始的 32 字节 Key 进行 AES-256-GCM 解密，适配前端 WebCrypto API
func AESDecryptRaw(cipherTextB64 string, actualKey []byte) (string, error) {
	data, err := base64.StdEncoding.DecodeString(cipherTextB64)
	if err != nil {
		return "", err
	}

	block, err := aes.NewCipher(actualKey)
	if err != nil {
		return "", err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	nonceSize := gcm.NonceSize()
	if len(data) < nonceSize {
		return "", gerror.New("密文长度太短，无法包含 nonce")
	}

	nonce, cipherText := data[:nonceSize], data[nonceSize:]
	plainText, err := gcm.Open(nil, nonce, cipherText, nil)
	if err != nil {
		return "", err
	}

	return string(plainText), nil
}
