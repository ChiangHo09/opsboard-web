/**
 * @file src/api/auditLogApi.ts
 * @description 提供与操作日志相关的 API 函数。
 * @modification
 *   - [Fix]: 适配后端 GoFrame CLI 生成的 `entity.AuditLogs` 结构体。
 *   - [Fix]: 修复字段映射 (logId -> id)。
 */
'use client';

import api, { type PaginatedResponse } from './index';
import type { User } from '@/types/user';

export interface AuditLog {
    id: number;
    userId: string;
    action: string;
    details: string;
    createdAt: string;
    user?: User; // 关联的用户信息
}

interface BackendAuditLogData {
    logId?: number;
    id?: number;
    userId?: number;
    action?: string;
    details?: string;
    createdAt?: string | null;
    user?: User;
}

const adaptAuditLog = (data: BackendAuditLogData): AuditLog => {
    return {
        // 后端 entity.AuditLogs 使用 logId 作为主键
        id: Number(data.logId || data.id || 0),
        userId: String(data.userId || ''),
        action: data.action || '',
        details: data.details || '',
        createdAt: data.createdAt || '',
        user: data.user,
    };
};

export const auditLogsApi = {
    fetchAll: async (page: number, pageSize: number, searchParams: Record<string, string | undefined> = {}): Promise<PaginatedResponse<AuditLog>> => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(pageSize),
            ...Object.fromEntries(
                Object.entries(searchParams).filter(([_, v]) => v !== undefined && v !== '')
            ) as Record<string, string>,
        });
        const response = await api<PaginatedResponse<BackendAuditLogData>>(`/audit-logs/list?${params.toString()}`);
        return {
            total: response.total,
            data: (response.data || []).map(adaptAuditLog),
        };
    },
    fetchById: async (id: number | string): Promise<AuditLog> => {
        const response = await api<BackendAuditLogData>(`/audit-logs/${id}`);
        return adaptAuditLog(response);
    },
};
