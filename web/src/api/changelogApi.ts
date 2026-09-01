/**
 * @file src/api/changelogApi.ts
 * @description 提供了与更新日志相关的 API 函数和类型定义。
 * @modification
 *   - [Fix]: 修复 create 请求路径，移除多余的斜杠，确保与后端路由匹配。
 *   - [Update]: 增加 updateTypeName 字段支持，展示字典表中的中文标签。
 */
'use client';

import api, { type PaginatedResponse, type GoNullTime } from './index';

// 列表行类型
export interface ChangelogRow {
    id: string;
    customerId: string;
    userId: string;
    updateTime: string;
    updateType: string;
    updateTypeName: string;
    updateContent: string;
    status: '完成' | '挂起';
    completionTime: GoNullTime;
    createdAt: string;
    updatedAt?: string;
    customerName: string;
    publisherId: string;
    publisherName: string;
    operatorId: string;
    operatorName: string;
}

// 详情类型
export interface ChangelogDetail {
    logId: number;
    customerId: number;
    customerName: string;
    projectId?: number;
    projectName?: string;
    updateType: string;
    updateTypeName: string;
    updateContent: string;
    updateTime: string;
    status: '完成' | '挂起';
    completionTime: string | null;
    createdAt: string;
    updatedAt?: string;
    version?: number;
    publisherId: string;
    publisherName: string;
    operatorId: string;
    operatorName: string;
}

interface BackendChangelogData {
    logId?: number;
    id?: number;
    customerId?: number;
    userId?: number;
    updateTime?: string;
    updateType?: string | number;
    updateTypeName?: string;
    updateContent?: string;
    status?: string;
    completionTime?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
    version?: number;
    customerName?: string;
    publisherId?: number;
    publisherName?: string;
    operatorId?: number;
    operatorName?: string;
    projectId?: number;
    projectName?: string;
}

const adaptChangelogRow = (data: BackendChangelogData): ChangelogRow => {
    return {
        id: String(data.logId || data.id || ''),
        customerId: String(data.customerId || ''),
        userId: String(data.userId || ''),
        updateTime: data.updateTime || '',
        updateType: String(data.updateType || ''),
        updateTypeName: String(data.updateTypeName || data.updateType || ''),
        updateContent: data.updateContent || '',
        status: (data.status || '挂起') as '完成' | '挂起',
        completionTime: {
            Time: data.completionTime || '',
            Valid: !!data.completionTime
        },
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt ?? undefined,
        customerName: data.customerName || '',
        publisherId: String(data.publisherId || ''),
        publisherName: data.publisherName || '',
        operatorId: String(data.operatorId || ''),
        operatorName: data.operatorName || '',
    };
};

const adaptChangelogDetail = (data: BackendChangelogData): ChangelogDetail => {
    return {
        logId: Number(data.logId || data.id || 0),
        customerId: Number(data.customerId || 0),
        customerName: data.customerName || '',
        projectId: data.projectId ? Number(data.projectId) : undefined,
        projectName: data.projectName || '',
        updateType: String(data.updateType || ''),
        updateTypeName: String(data.updateTypeName || data.updateType || ''),
        updateContent: data.updateContent || '',
        updateTime: data.updateTime || '',
        status: (data.status || '挂起') as '完成' | '挂起',
        completionTime: data.completionTime || null,
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt ?? undefined,
        version: data.version,
        publisherId: String(data.publisherId || ''),
        publisherName: data.publisherName || '',
        operatorId: String(data.operatorId || ''),
        operatorName: data.operatorName || '',
    };
};

export const changelogsApi = {
    fetchAll: async (page: number, pageSize: number, searchParams?: Record<string, string>): Promise<PaginatedResponse<ChangelogRow>> => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(pageSize),
        });

        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
        }

        const response = await api<PaginatedResponse<BackendChangelogData>>(`/changelogs/list?${params.toString()}`);
        return {
            total: response.total,
            data: response.data.map(adaptChangelogRow),
        };
    },

    fetchById: async (id: string): Promise<ChangelogDetail> => {
        const response = await api<BackendChangelogData>(`/changelogs/${id}`);
        return adaptChangelogDetail(response);
    },

    create: async (data: Partial<ChangelogDetail>): Promise<ChangelogDetail> => {
        const response = await api<BackendChangelogData>('/changelogs', {
            method: 'POST',
            body: JSON.stringify(data),
        });
        return adaptChangelogDetail(response);
    },

    updateById: async (id: string, updates: Partial<ChangelogDetail>): Promise<{ version?: number }> => {
        const response = await api<{ version?: number }>(`/changelogs/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
        });
        return response;
    },

    deleteById: (id: string): Promise<void> => {
        return api(`/changelogs/${id}`, { method: 'DELETE' });
    },

    markAsCompleted: (id: string): Promise<void> => {
        return api(`/changelogs/${id}/complete`, { method: 'PUT' });
    },

    markAsPending: (id: string): Promise<void> => {
        return api(`/changelogs/${id}/uncomplete`, { method: 'PUT' });
    },

    export: async (searchParams?: Record<string, string>): Promise<Blob> => {
        const params = new URLSearchParams();
        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
        }

        const token = sessionStorage.getItem('accessToken');
        const headers = new Headers();
        if (token) {
            headers.set('Authorization', `Bearer ${token}`);
        }

        const response = await fetch(`/api/changelogs/export?${params.toString()}`, {
            headers,
        });

        if (!response.ok) {
            throw new Error('Export failed');
        }

        return response.blob();
    }
};
