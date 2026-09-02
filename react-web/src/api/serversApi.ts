/**
 * @file src/api/serversApi.ts
 * @description 提供了与服务器相关的 API 函数，支持资源管理与导出。
 * @modification
 * - [Fix]: 修复 create 请求路径，移除多余的斜杠，确保与后端路由匹配。
 * - [2026-03-10] [Cleanup]: 规范化 JSDoc 头部路径与格式。
 */
'use client';

import api from './index';
import type { PaginatedResponse } from '@/types/common';
import type { ServerRow, ServerDetail } from '@/types/server';

export type { ServerRow, ServerDetail };

interface BackendServerData {
  serverId: number;
  id?: number;
  customerId: number;
  customerIds?: number[];
  customerName: string;
  serverName: string;
  ipAddress?: string;
  ip?: string;
  role?: string;
  usageNote?: string;
  note?: string;
  status: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
  hardware: {
    processorModel?: string;
    memoryValue?: number;
    memoryUnit?: string;
    diskTotalValue?: number;
    diskTotalUnit?: string;
  } | null;
  disks?: Array<{
    id?: number;
    diskPath?: string;
    usedValue?: number;
    usedUnit?: string;
    totalValue?: number;
    totalUnit?: string;
  }>;
}

const adaptServerRow = (data: BackendServerData): ServerRow => {
    return {
        id: String(data.serverId || data.id || ''),
        customerId: String(data.customerId || ''),
        customerName: data.customerName || '',
        serverName: data.serverName || '',
        ip: data.ipAddress || data.ip || '',
        role: data.role || '',
        note: data.usageNote || data.note || '',
        status: data.status || '0',
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt || '',
    };
};

const adaptServerDetail = (data: BackendServerData): ServerDetail => {
    return {
        id: Number(data.serverId || data.id || 0),
        customerId: Number(data.customerId || 0),
        customerIds: data.customerIds || [], // [New]: 适配多客户 ID 列表
        customerName: data.customerName || '',
        serverName: data.serverName || '',
        ipAddress: data.ipAddress || data.ip || '',
        role: data.role || '',
        usageNote: data.usageNote || data.note || '',
        status: data.status || '0',
        processorModel: data.hardware?.processorModel || '未录入',
        memory: data.hardware ? { value: data.hardware.memoryValue ?? '', unit: data.hardware.memoryUnit as 'GB' | 'TB' } : { value: '', unit: 'GB' },
        diskCapacity: {
            total: data.hardware ? { value: data.hardware.diskTotalValue ?? '', unit: data.hardware.diskTotalUnit as 'GB' | 'TB' } : { value: '', unit: 'TB' },
            partitions: (data.disks || []).map((d) => ({
                id: d.id ?? 0,
                path: d.diskPath ?? '',
                usedSpace: { value: d.usedValue ?? 0, unit: d.usedUnit as 'GB' | 'TB' },
                totalSpace: { value: d.totalValue ?? 0, unit: d.totalUnit as 'GB' | 'TB' }
            }))
        },
        hasHardware: data.hardware != null, // [New]: 后端是否存在硬件记录
        hasDisks: Array.isArray(data.disks) && data.disks.length > 0, // [New]: 后端是否存在磁盘分区记录
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt || '',
        version: data.version,
    };
};

export const serversApi = {
    fetchAll: async (page: number, pageSize: number, searchParams?: Record<string, string>): Promise<PaginatedResponse<ServerRow>> => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(pageSize),
        });

        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
        }

        const response = await api<PaginatedResponse<BackendServerData>>(`/servers/list?${params.toString()}`);
        return {
            total: response.total,
            data: (response.data || []).map(adaptServerRow),
        };
    },

    fetchById: async (id: string): Promise<ServerDetail> => {
        const response = await api<BackendServerData>(`/servers/${id}`);
        return adaptServerDetail(response);
    },

    create: async (data: Partial<ServerDetail>): Promise<ServerDetail> => {
        // [Fix]: 移除末尾的斜杠，确保请求路径为 /api/servers 而不是 /api/servers/
        const response = await api<BackendServerData>('/servers', {
            method: 'POST',
            body: JSON.stringify(data),
        });
        return adaptServerDetail(response);
    },

    updateById: async (id: string, updates: Partial<ServerDetail>): Promise<{ version?: number }> => {
        return api<{ version?: number }>(`/servers/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
        });
    },

    deleteById: (id: string): Promise<void> => {
        return api(`/servers/${id}`, { method: 'DELETE' });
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

        const response = await fetch(`/api/servers/export?${params.toString()}`, {
            headers,
        });

        if (!response.ok) {
            throw new Error('Export failed');
        }

        return response.blob();
    }
};
