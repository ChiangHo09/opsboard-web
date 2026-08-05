/**
 * @file src/api/versionLogApi.ts
 * @description 提供了与版本变更日志相关的 API 函数和类型定义。
 * @modification
 *   - [Fix]: 更新 fetchAll 的请求路径为 '/version-logs/list'，以匹配后端路由变更。
 *   - [Feature]: 新增 fetchPaginated 方法，支持服务端分页与搜索过滤。
 */
'use client';

import api from './index';

export interface VersionLog {
    id: number;
    version: string;
    buildDate: string;
    logContent: string;
    createdAt: string;
    updatedAt: string;
}

export interface VersionLogSearchParams {
    page?: number;
    pageSize?: number;
    version?: string;
    startTime?: string;
    endTime?: string;
    logContent?: string;
}

export interface PaginatedVersionLogsResult {
    data: VersionLog[];
    total: number;
    page: number;
    size: number;
    totalPages: number;
}

export const versionLogApi = {
    /** 分页获取版本日志，支持按版本号和构建日期范围筛选 */
    fetchPaginated: (params: VersionLogSearchParams): Promise<PaginatedVersionLogsResult> => {
        const query = new URLSearchParams();
        if (params.page) query.set('page', String(params.page));
        if (params.pageSize) query.set('pageSize', String(params.pageSize));
        if (params.version) query.set('version', params.version);
        if (params.startTime) query.set('startTime', params.startTime);
        if (params.endTime) query.set('endTime', params.endTime);
        if (params.logContent) query.set('logContent', params.logContent);
        return api<PaginatedVersionLogsResult>(`/version-logs/list?${query.toString()}`);
    },
    fetchById: (id: string): Promise<VersionLog> => {
        return api<VersionLog>(`/version-logs/${id}`);
    },
    create: (data: Partial<VersionLog>): Promise<{ id: number }> => {
        return api<{ id: number }>('/version-logs', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },
    updateById: (id: string, data: Partial<VersionLog>): Promise<void> => {
        return api<void>(`/version-logs/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    },
    deleteById: (id: string): Promise<void> => {
        return api<void>(`/version-logs/${id}`, {
            method: 'DELETE',
        });
    },
};
