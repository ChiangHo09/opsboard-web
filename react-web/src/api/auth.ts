/**
 * @file src/api/auth.ts
 * @description 提供了认证相关的 API 函数，包括登录和 Challenge 签发。
 * @modification
 *   - [Next.js 适配]: 标记为 `'use client'`。
 *   - [Feature]: 登录请求跳过全局错误处理，由页面自行处理错误显示。
 *   - [Feature]: 新增 getChallenge API 和蜜罐+时间戳验证字段。
 */
'use client';

import { api } from './client';

export interface Credentials {
    username: string;
    password: string;
    // Challenge 相关字段
    ct?: string;       // Token
    cp?: string;       // Payload base64
    cn?: number;       // PoW Nonce
    ce?: string;       // ClientEnv Base64
    // 动态蜜罐字段，名称由服务端在 Challenge 中动态下发
    [key: string]: string | number | undefined;
}

export interface LoginResponse {
    accessToken: string;
    refreshToken: string;
    permissions: string[]; // [New] 用户权限列表
}

export interface ChallengeResponse {
    token: string;
    payload: string;
}

/**
 * 获取登录 Challenge（HMAC 签名时间戳），用于防机器人验证
 */
export const getChallenge = (): Promise<ChallengeResponse> => {
    return api<ChallengeResponse>('/auth/challenge', {
        method: 'GET',
        skipTokenRefresh: true,
        skipErrorHandling: true,
    });
};

export const login = (credentials: Credentials): Promise<LoginResponse> => {
    return api<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
        // [核心修改] 告诉 api 客户端，如果此请求失败，不要尝试刷新令牌
        skipTokenRefresh: true,
        // [核心修改] 登录接口的错误由登录页面自己处理（显示在输入框下方），不需要全局 Toast
        skipErrorHandling: true,
    });
};

/**
 * 会话续接接口。
 * 使用 refreshToken 识别用户身份，并通过密码校验后签发新的 token 对。
 * 用于「安全锁定」界面重新输入密码续接会话。
 */
export const reauth = (refreshToken: string, password: string): Promise<LoginResponse> => {
    return api<LoginResponse>('/auth/reauth', {
        method: 'POST',
        body: JSON.stringify({ refreshToken, password }),
        skipTokenRefresh: true,
        skipErrorHandling: true,
    });
};

/**
 * 安全锁定接口。
 * 前端会话超时触发，通知服务端递增 session_version，使当前 refreshToken 失效。
 * 此接口为幂等操作，即使 token 已过期也会返回成功。
 */
export const lock = (refreshToken: string): Promise<void> => {
    return api<void>('/auth/lock', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
        skipTokenRefresh: true,
        skipErrorHandling: true,
    });
};

