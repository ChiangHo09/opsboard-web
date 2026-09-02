/**
 * @file src/types/user.ts
 * @description 定义了整个应用中使用的 User 数据结构。
 * @modification
 *   - [Refactor]: 扩展 User 接口以包含角色和创建时间，适配用户管理列表。
 */
'use client';

export interface User {
    userId: string;
    username: string;
    nickname: string;
    role: string;
    createdAt: string;
    updatedAt?: string;
    version?: number;
    avatar?: string;
    permissions?: string[]; // [New] 用户权限列表
}
