/**
 * @file src/api/client.ts
 * @description API 客户端核心逻辑，包括 ApiError 定义、请求拦截和全局错误处理。
 * @modification
 *   - [Fix]: 彻底移除所有 any 类型，使用类型守卫和接口定义确保类型安全，符合 ESLint 规范。
 *   - [Fix]: 在 handleRefreshToken 重定向时检查当前路径，避免如果在 /login 下引发无限刷新死循环，并完善了 localStorage 的清理。
 */
'use client';

import { ApiResponse, ErrorCode } from '@/types/api';
import { rsaEncrypt, aesEncrypt, aesDecrypt } from './crypto';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api';

// 缓存 RSA 公钥，避免重复请求
let cachedPublicKey: string | null = null;

let refreshTokenPromise: Promise<string> | null = null;

/**
 * 自定义 API 错误类
 */
export class ApiError extends Error {
    status: number;
    code: number;
    data: unknown;

    constructor(message: string, status: number, code: number, data: unknown) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.data = data;
        Object.defineProperty(this, 'message', {
            enumerable: true,
            value: message,
        });
        Object.setPrototypeOf(this, ApiError.prototype);
    }
}

/**
 * API 配置选项
 */
export interface ApiOptions extends RequestInit {
    skipTokenRefresh?: boolean;
    skipErrorHandling?: boolean;
}

/**
 * 全局通知事件定义
 */
export const API_ERROR_EVENT = 'api-error-notification';

export interface ApiErrorEventDetail {
    message: string;
    severity: 'error' | 'warning' | 'info' | 'success';
}

/**
 * 触发全局通知
 */
const triggerNotification = (message: string, severity: ApiErrorEventDetail['severity'] = 'error') => {
    if (typeof window !== 'undefined') {
        const cleanMessage = message.replace(/^\[\d+\]\s*/, '');

        const event = new CustomEvent<ApiErrorEventDetail>(API_ERROR_EVENT, {
            detail: { message: cleanMessage, severity }
        });
        window.dispatchEvent(event);
    }
};

/**
 * 全局错误处理策略
 */
export function handleGlobalError(error: ApiError) {
    if (error.status === 401 || error.code === ErrorCode.Unauthorized) {
        return;
    }

    if (error.code === 409000) {
        triggerNotification(error.message || '⚠️ 该数据在您编辑期间已被他人修改，请刷新重试', 'warning');
        return;
    }

    if (error.code >= 20000 && error.code < 100000) {
        triggerNotification(error.message || '业务操作失败', 'warning');
        return;
    }

    if (error.code >= 10000 && error.code < 20000) {
        console.error('[API System Error]', error);
        triggerNotification(error.message || '服务器繁忙，请稍后再试', 'error');
        return;
    }

    triggerNotification(error.message || '发生未知错误', 'error');
}

/**
 * 类型守卫：判断是否为对象
 */
const isObject = (val: unknown): val is Record<string, unknown> =>
    typeof val === 'object' && val !== null;

/**
 * 获取服务端的 RSA 公钥
 */
const fetchPublicKey = async (): Promise<string> => {
    if (cachedPublicKey) return cachedPublicKey;
    const baseUrl = API_BASE_URL.replace(/\/+$/, '');
    // [Fix]: 显式禁用 HTTP 缓存，避免 fetch 命中浏览器缓存的旧 308 重定向响应
    //   导致默认 redirect:'follow' 陷入重定向循环而被浏览器终止，表现为 Failed to fetch。
    const res = await fetch(`${baseUrl}/auth/public-key`, {
        cache: 'no-store',
    });
    const data = await res.json() as ApiResponse<{ publicKey: string }>;
    if (data.code === 0 && data.data?.publicKey) {
        cachedPublicKey = data.data.publicKey;
        return cachedPublicKey;
    }
    throw new Error('无法获取服务端安全密钥');
};

/**
 * 基础请求方法
 */
const rawFetch = async <T>(endpoint: string, config: RequestInit): Promise<T> => {
    const baseUrl = API_BASE_URL.replace(/\/+$/, '');
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${baseUrl}${path}`;

    // 1. 密钥交换与数据加密 (跳过公钥接口本身)
    let aesKeyBuffer: ArrayBuffer | null = null;
    if (!endpoint.includes('/auth/public-key')) {
        try {
            const pubKey = await fetchPublicKey();
            // 生成 256-bit 随机 AES 密钥
            aesKeyBuffer = window.crypto.getRandomValues(new Uint8Array(32)).buffer;
            const aesKeyRaw = Array.from(new Uint8Array(aesKeyBuffer), c => String.fromCharCode(c)).join('');

            // 使用 RSA 加密 AES 密钥
            const encryptedKey = rsaEncrypt(btoa(aesKeyRaw), pubKey);
            if (encryptedKey) {
                config.headers = new Headers(config.headers);
                (config.headers as Headers).set('X-AES-Key-Encrypted', encryptedKey);

                // 如果有 Body，进行加密
                if (config.body && typeof config.body === 'string') {
                    config.body = await aesEncrypt(config.body, aesKeyBuffer);
                }
            }
        } catch (e) {
            console.error('[Crypto] Encryption failed, falling back to plain text:', e);
        }
    }

    const response = await fetch(url, {
        ...config,
        cache: 'no-store',
    });

    let text = await response.text();

    // 2. 响应解密
    const isEncrypted = response.headers.get('X-Response-Encrypted') === 'true';
    if (isEncrypted && aesKeyBuffer && text) {
        try {
            text = await aesDecrypt(text, aesKeyBuffer);
        } catch (e) {
            console.error('[Crypto] Decryption failed:', e);
            throw new ApiError(`数据解密失败`, response.status, ErrorCode.ServerInternal, null);
        }
    }

    let resBody: unknown;
    try {
        resBody = text ? JSON.parse(text) : null;
    } catch {
        // [Fix]: 响应不是合法 JSON（例如反代层在服务不可达时返回纯文本 Internal Server Error / HTML 错误页）。
        //   不再笼统报"响应格式错误"，而是在保留该语义的同时透出原文片段，方便定位是后端未启动还是代理异常。
        const snippet = (text || '').trim().slice(0, 120);
        throw new ApiError(
            snippet ? `响应格式错误: ${snippet}` : '响应格式错误',
            response.status,
            ErrorCode.ServerInternal,
            null
        );
    }

    if (!response.ok) {
        const body = isObject(resBody) ? resBody : {};
        const message = (body.message as string) || response.statusText || '请求失败';
        const code = typeof body.code === 'number' ? body.code : ErrorCode.ServerInternal;
        throw new ApiError(message, response.status, code, body.data);
    }

    if (isObject(resBody) && 'code' in resBody) {
        const resData = resBody as unknown as ApiResponse<T>;
        if (resData.code !== ErrorCode.Success) {
            throw new ApiError(resData.message || '操作失败', response.status, resData.code, resData.data);
        }
        return resData.data;
    }

    return resBody as T;
};

/**
 * 刷新 Token 逻辑
 */
const handleRefreshToken = async (): Promise<string> => {
    const refreshToken = sessionStorage.getItem('refreshToken');
    if (!refreshToken) throw new Error('No refresh token');

    try {
        const baseUrl = API_BASE_URL.replace(/\/+$/, '');
        const response = await fetch(`${baseUrl}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
            cache: 'no-store',
        });

        if (!response.ok) throw new Error('Refresh failed');

        const resData = (await response.json()) as ApiResponse<{ accessToken: string }>;

        // 兼容处理：如果后端返回的是标准的 ApiResponse 结构，则从 data 中取，否则尝试直接从根部取
        let newAccessToken = '';
        if (resData.code !== undefined && resData.data) {
            newAccessToken = resData.data.accessToken;
        } else {
            // 这里的 resData 实际上可能不符合 ApiResponse 接口，但在 JS 运行时我们可以安全地尝试读取
            const rawData = resData as unknown as Record<string, string>;
            newAccessToken = rawData.accessToken || '';
        }

        if (!newAccessToken) throw new Error('Invalid token response');

        sessionStorage.setItem('accessToken', newAccessToken);
        return newAccessToken;
    } catch (error) {
        sessionStorage.removeItem('accessToken');
        sessionStorage.removeItem('refreshToken');
        if (typeof window !== 'undefined') {
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('permissions');
            if (window.location.pathname !== '/login') {
                window.location.assign('/login');
            }
        }
        throw error;
    }
};

/**
 * 清除 API 客户端状态（如正在进行的刷新请求）
 */
export const clearApiState = () => {
    refreshTokenPromise = null;
};

/**
 * 导出的统一 API 调用方法
 */
export async function api<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
    const token = typeof window !== 'undefined' ? sessionStorage.getItem('accessToken') : null;

    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }
    headers.set('Accept', 'application/json');
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const config: RequestInit = { ...options, headers };

    try {
        return await rawFetch<T>(endpoint, config);
    } catch (error) {
        if (error instanceof ApiError) {
            const isLocked = typeof window !== 'undefined' && sessionStorage.getItem('sessionLocked') === '1';
            if ((error.status === 401 || error.code === ErrorCode.Unauthorized) && !options.skipTokenRefresh && !isLocked) {
                if (!refreshTokenPromise) {
                    refreshTokenPromise = handleRefreshToken();
                }
                try {
                    const newAccessToken = await refreshTokenPromise;
                    refreshTokenPromise = null;
                    headers.set('Authorization', `Bearer ${newAccessToken}`);
                    return await rawFetch<T>(endpoint, { ...options, headers });
                } catch (refreshError) {
                    refreshTokenPromise = null;
                    throw refreshError;
                }
            }

            if (!options.skipErrorHandling) {
                handleGlobalError(error);
            }
        }
        throw error;
    }
}
