// @file internal/service/middleware/encryption.go
// @description 负责全局请求及响应载荷（Payload）的非对称加解密过程。
//
// 提供对请求体的动态解密（基于请求上下文或预共享密钥）与对响应数据的加密功能。

package middleware

import (
	"bytes"
	"encoding/base64"
	"io"
	"opsboard-backend/internal/codes"
	"opsboard-backend/utility"

	"github.com/gogf/gf/v2/encoding/gjson"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
	"github.com/gogf/gf/v2/text/gstr"
)

// EncryptionMiddleware 构建应用层加解密中间件
func EncryptionMiddleware(r *ghttp.Request) {
	// 仅处理带有加密标识的请求
	encryptedKeyB64 := r.GetHeader("X-AES-Key-Encrypted")
	if encryptedKeyB64 == "" {
		r.Middleware.Next()
		return
	}

	// 1. 使用 RSA 解密对称密钥 (AES Key)
	privKey := utility.GetServerPrivateKey()
	aesKeyB64, err := utility.RSADecrypt(encryptedKeyB64, privKey)
	if err != nil {
		g.Log().Errorf(r.Context(), "[Crypto Error] RSA Decrypt failed: %v", err)
		r.SetError(codes.WithDetail(codes.InvalidParams, "安全握手失败"))
		return
	}

	// 前端传输的是 btoa(rawKey)，这里执行 Base64 解码还原 32 字节原始密钥
	aesKeyBytes, err := base64.StdEncoding.DecodeString(aesKeyB64)
	if err != nil || len(aesKeyBytes) != 32 {
		g.Log().Errorf(r.Context(), "[Crypto Error] Invalid AES key format: %v", err)
		r.SetError(codes.WithDetail(codes.InvalidParams, "握手协议不匹配"))
		return
	}

	// 2. 读取密文 Body 并解密
	// [Critical Fix]: 绝对禁止在此调用 r.GetBody()！这会导致框架缓存未解密的密水字节流，
	// 让下游的所有 r.Parse 解析拿到乱码从而失败。
	bodyBytes, _ := io.ReadAll(r.Body)
	if len(bodyBytes) > 0 {
		decryptedBody, err := utility.AESDecryptRaw(string(bodyBytes), aesKeyBytes)
		if err != nil {
			g.Log().Errorf(r.Context(), "[Crypto Error] Failed to decrypt body: %v", err)
			r.SetError(codes.WithDetail(codes.InvalidParams, "数据解析异常"))
			return
		}
		// 重写 Request Body
		r.Body = io.NopCloser(bytes.NewBufferString(decryptedBody))

		// [Critical Fix]: 必须通过手动解析并 SetParam 注入参数，
		// 解决 GF v2 在中间件运行前由于 Content-Type: json 导致的空解析缓存锁定问题。
		if jsonBody, err := gjson.DecodeToJson(decryptedBody); err == nil {
			for k, v := range jsonBody.Map() {
				r.SetParam(k, v)
			}
		}

		// [Critical Fix]: 再次调用 ReloadParam 确保 DTO 映射能识别到新注入的参数
		r.ReloadParam()
	}

	// 3. 拦截响应，进行对称加密返回
	r.Middleware.Next()

	// 获取业务返回的原始响应
	contentType := r.Response.Header().Get("Content-Type")
	// 仅对 JSON 或 Text 相关响应进行加密处理，跳过 Excel 等二进制流
	if responseBody := r.Response.BufferString(); responseBody != "" {
		isJson := gstr.ContainsI(contentType, "application/json")
		isText := gstr.ContainsI(contentType, "text/")

		// [Security Fix]: 只有当响应是合法 JSON 时才加密。
		// 防止 GoFrame 默认错误输出(形如 "[10002] message" 的纯文本)被加密后，
		// 前端解密得到非 JSON 文本进而触发 "响应格式错误"。此类非 JSON 响应保持明文，
		// 由外层 ErrorHandler 统一兜底为合法 JSON 响应。
		if (isJson || isText) && gjson.Valid(responseBody) {
			encryptedBody, encErr := utility.AESEncryptRaw(responseBody, aesKeyBytes)
			if encErr == nil {
				r.Response.ClearBuffer()
				r.Response.Header().Set("X-Response-Encrypted", "true")
				r.Response.Write(encryptedBody)
			} else {
				g.Log().Errorf(r.Context(), "[Crypto Error] Failed to encrypt response: %v", encErr)
			}
		}
	}
}
