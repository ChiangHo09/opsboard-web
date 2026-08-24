/**
 * @file src/api/maintenanceApi.ts
 * @description 提供了与维护任务相关的 API 函数和类型定义。
 * @modification
 * - [Fix]: 修复 create 请求路径，移除多余的斜杠，确保与后端路由匹配。
 * - [2026-03-10] [Cleanup]: 规范化 JSDoc 头部路径与格式。
 */
'use client';

import api, { type PaginatedResponse, type GoNullString, type GoNullTime } from './index';

export interface MaintenanceTarget {
    targetType: string;
    targetId: string;
    targetName: string;
}

export interface MaintenanceTaskRow {
    id: string;
    regionName: string;
    customerName: string;
    taskName: string;
    type: string;
    status: '完成' | '挂起';
    publicationTime: string;
    completionTime: GoNullTime;
    target: GoNullString; // 列表展示用拼接字符串（targetNames）
    targets?: MaintenanceTarget[]; // 详情页编辑用结构化数据
    taskDetail?: string;
    backupStartDate?: string;
    backupEndDate?: string;
    backupPath?: string;
    updatedAt?: string;
    publisherId: string;
    publisherName: string;
    operatorId: string;
    operatorName: string;
}

interface BackendMaintenanceTarget {
  targetType?: string;
  target_type?: string;
  targetId?: number | string;
  target_id?: number | string;
  targetName?: string;
  target_name?: string;
}

interface BackendMaintenanceData {
  taskId: number;
  id?: number;
  regionName?: string;
  customerName?: string;
  taskName?: string;
  taskType?: string;
  type?: string;
  status?: string;
  createdAt?: string | null;
  publicationTime?: string | null;
  completionTime?: { Time?: string; Valid?: boolean };
  targetNames?: string[];
  targetServerName?: string;
  target?: { String?: string; Valid?: boolean } | string;
  targets?: BackendMaintenanceTarget[];
  taskDetail?: string;
  backupStartDate?: string;
  backupEndDate?: string;
  backupPath?: string;
  publisherId?: number;
  publisherName?: string;
  operatorId?: number;
  operatorName?: string;
}

const adaptMaintenanceRow = (data: BackendMaintenanceData): MaintenanceTaskRow => {
    if (!data) {
        console.warn('[maintenanceApi] adaptMaintenanceRow received null/undefined data');
        return {
            id: '',
            regionName: '',
            customerName: '',
            taskName: '',
            type: '',
            status: '挂起',
            publicationTime: '',
            completionTime: { Time: '', Valid: false },
            target: { String: '', Valid: false },
            targets: [],
            publisherId: '',
            publisherName: '',
            operatorId: '',
            operatorName: '',
        };
    }

    // 将后端返回的 targets 数组（如果存在）转换为前端格式
    const targets: MaintenanceTarget[] = (data.targets || []).map((t: BackendMaintenanceTarget) => ({
        targetType: t.targetType || t.target_type || '',
        targetId: String(t.targetId || t.target_id || ''),
        targetName: t.targetName || t.target_name || '',
    }));

    return {
        id: String(data.taskId || data.id || ''),
        regionName: data.regionName || '',
        customerName: data.customerName || '',
        taskName: data.taskName || '',
        type: data.taskType || data.type || '',
        status: (data.status === '完成' || data.status === '挂起') ? data.status : '挂起',
        publicationTime: data.createdAt || data.publicationTime || '',
        completionTime: {
            Time: data.completionTime?.Time || '',
            Valid: data.completionTime?.Valid ?? false,
        },
        target: {
            String: data.targetNames?.join(', ') || data.targetServerName || (typeof data.target === 'object' ? data.target?.String : data.target) || '',
            Valid: !!(data.targetNames?.length || data.targetServerName || data.target)
        },
        targets,
        taskDetail: data.taskDetail || '',
        backupStartDate: data.backupStartDate || '',
        backupEndDate: data.backupEndDate || '',
        backupPath: data.backupPath || '',
        publisherId: String(data.publisherId || ''),
        publisherName: data.publisherName || '',
        operatorId: String(data.operatorId || ''),
        operatorName: data.operatorName || '',
    };
};

export const maintenanceApi = {
    fetchAll: async (page: number, pageSize: number, searchParams?: Record<string, string>): Promise<PaginatedResponse<MaintenanceTaskRow>> => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(pageSize),
        });

        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
        }

        const response = await api<PaginatedResponse<BackendMaintenanceData>>(`/maintenance/list?${params.toString()}`);
        return {
            total: response.total,
            data: (response.data || []).map(adaptMaintenanceRow),
        };
    },

    fetchById: async (id: string): Promise<MaintenanceTaskRow> => {
        const response = await api<BackendMaintenanceData>(`/maintenance/${id}`);
        console.log(`[API Debug] Maintenance detail raw response for id ${id}:`, response);
        const adapted = adaptMaintenanceRow(response);
        console.log(`[API Debug] Maintenance adapted row:`, adapted);
        return adapted;
    },

    create: (data: Partial<MaintenanceTaskRow>): Promise<void> => {
        const payload = {
            taskName: data.taskName,
            taskType: data.type,
            status: data.status,
            targets: data.targets ?? [],
            backupStartDate: data.backupStartDate,
            backupEndDate: data.backupEndDate,
            backupPath: data.backupPath,
            taskDetail: data.taskDetail,
            createdAt: data.publicationTime,
        };
        return api('/maintenance', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },

    update: (id: string, data: Partial<MaintenanceTaskRow>): Promise<void> => {
        const payload = {
            taskName: data.taskName,
            taskType: data.type,
            status: data.status,
            targets: data.targets ?? [],
            backupStartDate: data.backupStartDate,
            backupEndDate: data.backupEndDate,
            backupPath: data.backupPath,
            taskDetail: data.taskDetail,
            createdAt: data.publicationTime,
            updatedAt: data.updatedAt,
        };
        return api(`/maintenance/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        });
    },

    deleteById: (id: string): Promise<void> => {
        return api(`/maintenance/${id}`, { method: 'DELETE' });
    },

    markAsCompleted: (id: string): Promise<void> => {
        return api(`/maintenance/${id}/complete`, { method: 'PUT' });
    },

    markAsPending: (id: string): Promise<void> => {
        return api(`/maintenance/${id}/uncomplete`, { method: 'PUT' });
    },

    export: async (): Promise<Blob> => {
        const token = sessionStorage.getItem('accessToken');
        const headers = new Headers();
        if (token) {
            headers.set('Authorization', `Bearer ${token}`);
        }

        const response = await fetch(`/api/maintenance/export`, {
            headers,
        });

        if (!response.ok) {
            throw new Error('Export failed');
        }

        return response.blob();
    }
};
