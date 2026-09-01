/**
 * @file src/api/projectsApi.ts
 * @description 提供了与项目相关的 API 函数。
 * @modification
 *   - [Fix]: 修复 create 请求路径，移除多余的斜杠，确保与后端路由匹配。
 */
'use client';

import api from './index';
import type { PaginatedResponse } from '@/types/common';

export interface ProjectRow {
    id: string;
    customerId: string;
    customerName: string;
    projectName: string;
    description: string;
    deploymentType: string;
    createdAt?: string;
    updatedAt?: string;
    version?: number;
}

export type ProjectDetail = ProjectRow;

interface BackendProjectData {
  projectId: number;
  id?: number;
  customerId: number;
  customerName: string;
  projectName: string;
  description?: string;
  deploymentType?: string;
  status?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
}

const adaptProjectRow = (data: BackendProjectData): ProjectRow => {
    return {
        id: String(data.projectId || data.id || ''),
        customerId: String(data.customerId || ''),
        customerName: data.customerName || '',
        projectName: data.projectName || '',
        description: data.description || '',
        deploymentType: data.deploymentType || data.status || '',
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt || '',
        version: data.version,
    };
};

export const projectsApi = {
    fetchAll: async (page: number, pageSize: number, searchParams?: { [key: string]: string }): Promise<PaginatedResponse<ProjectRow>> => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(pageSize),
        });

        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
        }

        const response = await api<PaginatedResponse<BackendProjectData>>(`/projects/list?${params.toString()}`);
        return {
            total: response.total,
            data: (response.data || []).map(adaptProjectRow),
        };
    },

    fetchById: async (id: string): Promise<ProjectDetail> => {
        const response = await api<BackendProjectData>(`/projects/${id}`);
        return adaptProjectRow(response);
    },

    create: async (data: Partial<ProjectDetail>): Promise<ProjectDetail> => {
        // [Fix]: 移除末尾的斜杠，确保请求路径为 /api/projects 而不是 /api/projects/
        const response = await api<BackendProjectData>('/projects', {
            method: 'POST',
            body: JSON.stringify(data),
        });
        return adaptProjectRow(response);
    },

    updateById: async (id: string, updates: Partial<ProjectDetail>): Promise<{ version?: number }> => {
        const response = await api<{ version?: number }>(`/projects/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
        });
        return response;
    },

    deleteById: (id: string): Promise<void> => {
        return api(`/projects/${id}`, { method: 'DELETE' });
    },
};
