/**
 * @file src/api/user.ts
 * @description 提供了获取用户相关信息的 API 函数。
 * @modification
 *   - [Fix]: 修复 createUser 请求路径，移除多余的斜杠，确保与后端路由匹配。
 */
'use client';

import api from './index';
import type { User } from '@/types/user';
import type { PaginatedResponse } from '@/types/common';

/**
 * 获取当前已认证用户的个人资料。
 */
export const getMe = (): Promise<User> => {
    return api('/users/me');
};

/**
 * 更新当前已认证用户的个人资料。
 */
export const updateMe = (data: Partial<User> & { username?: string, password?: string, confirmPassword?: string, oldPassword?: string }): Promise<User> => {
    return api('/users/me', {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });
};

/**
 * 获取单个用户详情
 */
export const fetchUserById = (userId: string): Promise<User> => {
    return api(`/users/${userId}`);
};

/**
 * 获取用户列表 (分页+搜索)
 */
export const fetchUsers = (page: number, size: number, params: { uuid?: string, username?: string, nickname?: string }): Promise<PaginatedResponse<User>> => {
    // 构建 query string
    const query = new URLSearchParams({
        page: String(page), // 此时传入的 page 已经是 1-based
        size: String(size),
        ...(params.uuid && { uuid: params.uuid }),
        ...(params.username && { username: params.username }),
        ...(params.nickname && { nickname: params.nickname }),
    });
    return api(`/users/list?${query.toString()}`);
};

/**
 * 创建用户
 */
export const createUser = (data: Partial<User> & { password?: string; confirmPassword?: string }): Promise<User> => {
    // [Fix] 移除末尾的斜杠，确保请求路径为 /api/users 而不是 /api/users/
    return api('/users', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });
};

/**
 * 更新用户
 */
export const updateUser = (userId: string, data: Partial<User> & { username?: string, password?: string }): Promise<User> => {
    return api(`/users/${userId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });
};


/**
 * 删除用户。
 */
export const deleteUser = (userId: string): Promise<void> => {
    return api(`/users/${userId}`, { method: 'DELETE' });
};
