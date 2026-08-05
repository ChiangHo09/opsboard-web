/**
 * @file src/api/sysCodeApi.ts
 * @description 系统通用的字典与预设代码表相关接口。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import api from './index';

export interface SysCodeRow {
    id: number;
    codeType: string;
    codeTypeName: string;
    codeLabel: string;
    codeValue: string;
    sort: number;
    cssClass: string;
    listClass: string;
    status: string;
    remark: string;
    createdAt: string;
    updatedAt: string;
}

export interface SysCodeListResponse {
    data: SysCodeRow[];
    total: number;
}

export const sysCodeApi = {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    fetchList: async (page: number, size: number, type?: string, name?: string, label?: string, value?: string): Promise<SysCodeListResponse> => {
        const params = new URLSearchParams({
            page: page.toString(),
            size: size.toString(),
        });
        if (type) params.append('type', type);
        if (name) params.append('name', name);
        if (label) params.append('label', label);
        if (value) params.append('value', value);

        const response = await api<any>(`/sys-codes?${params.toString()}`);
        return {
            data: response?.data || response?.Data || [],
            total: response?.total || response?.Total || 0,
        };
    },

    create: async (data: Partial<SysCodeRow>): Promise<{ id: number }> => {
        return api<any>('/sys-codes', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    updateById: async (id: number | string, data: Partial<SysCodeRow>): Promise<void> => {
        return api<any>(`/sys-codes/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    },

    deleteById: async (id: number | string): Promise<void> => {
        return api<any>(`/sys-codes/${id}`, {
            method: 'DELETE',
        });
    },

    fetchById: async (id: number | string): Promise<SysCodeRow> => {
        const response = await api<any>(`/sys-codes?page=1&size=3000`);
        const data = response?.data || response?.Data || [];
        const found = data.find((item: SysCodeRow) => String(item.id) === String(id));
        if (!found) throw new Error("所选代码项未找到");
        return found;
    },

    fetchByType: async (codeType: string): Promise<SysCodeRow[]> => {
        // [Fix]: 兼容各种可能的嵌套响应格式 ({ data: [...] }, { Data: [...] }, [...])
        const response = await api<any>(`/sys-codes/type/${codeType}`);

        console.log(`[sysCodeApi Debug] Raw response for ${codeType}:`, response);

        if (!response) {
            return [];
        }

        // 1. 直接是数组
        if (Array.isArray(response)) {
            return response;
        }

        // 2. 嵌套在 data 字段 (lowercase)
        if (response.data && Array.isArray(response.data)) {
            return response.data;
        }

        // 3. 嵌套在 Data 字段 (PascalCase)
        if (response.Data && Array.isArray(response.Data)) {
            return response.Data;
        }

        return [];
    },

    fetchDistinctTypes: async (): Promise<Array<{ codeType: string; codeTypeName: string }>> => {
        const response = await api<any>('/sys-codes/distinct-types');
        // 后端返回结构经过 api() 处理后可能是 { data: [] } 或直接是数组
        if (Array.isArray(response)) return response;
        return response?.data || response?.Data || [];
    },

    fetchMaxSort: async (codeType: string): Promise<number> => {
        const response = await api<any>(`/sys-codes/max-sort/${codeType}`);
        // 映射后端 v1.GetMaxSortRes { MaxSort: int }
        return typeof response === 'number' ? response : (response?.maxSort ?? response?.MaxSort ?? 0);
    }
};
