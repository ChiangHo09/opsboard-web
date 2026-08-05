/**
 * @file src/api/crypto.ts
 * @description 提供前端通信层所需的 RSA 与 AES 加解密工具函数，支持 Web Crypto API。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
import JSEncrypt from 'jsencrypt';
import CryptoJS from 'crypto-js';
/**
 * 使用 RSA 公钥加密对称密钥 (AES Key)
 */
export const rsaEncrypt = (plainText: string, publicKey: string): string | false => {
    const encryptor = new JSEncrypt();
    encryptor.setPublicKey(publicKey);
    return encryptor.encrypt(plainText);
};

/**
 * 使用 crypto-js 计算 SHA-256 哈希值并返回小写 Hex 字符串，用于工作量证明 (PoW) 计算
 * [Feature]: 更换为 crypto-js 使得本地非 HTTPS 的开发环境也能做 PoW 运算，避免 window.crypto.subtle 为 undefined 导致无限拦截。
 */
export function sha256Hex(plainText: string): string {
    return CryptoJS.SHA256(plainText).toString(CryptoJS.enc.Hex);
}

/**
 * 使用 Web Crypto API 实现 AES-GCM 加密
 */
export async function aesEncrypt(plainText: string, keyBuffer: ArrayBuffer): Promise<string> {
    const crypto = window.crypto;
    const key = await crypto.subtle.importKey(
        'raw', keyBuffer, 'AES-GCM', false, ['encrypt']
    );
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plainText);

    const cipherText = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv }, key, encoded
    );

    const combined = new Uint8Array(iv.length + cipherText.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(cipherText), iv.length);

    return btoa(String.fromCharCode(...combined));
}

/**
 * 使用 Web Crypto API 实现 AES-GCM 解密
 */
export async function aesDecrypt(base64Data: string, keyBuffer: ArrayBuffer): Promise<string> {
    const data = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
    const crypto = window.crypto;
    const key = await crypto.subtle.importKey(
        'raw', keyBuffer, 'AES-GCM', false, ['decrypt']
    );

    const iv = data.slice(0, 12);
    const cipherText = data.slice(12);

    const plainBuffer = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv }, key, cipherText
    );

    return new TextDecoder().decode(plainBuffer);
}
