import CryptoJS from 'crypto-js';

/**
 * 使用 crypto-js 计算 SHA-256 哈希值并返回小写 Hex 字符串，用于工作量证明 (PoW) 计算
 */
export function sha256Hex(plainText: string): string {
    return CryptoJS.SHA256(plainText).toString(CryptoJS.enc.Hex);
}
