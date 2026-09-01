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
    version?: number;
}

export interface SysCodeListResponse {
    data: SysCodeRow[];
    total: number;
}

interface SysCodeListRawResponse {
    data?: SysCodeRow[];
    Data?: SysCodeRow[];
    total?: number;
    Total?: number;
}

type SysCodeArrayResponse = SysCodeRow[] | { data?: SysCodeRow[]; Data?: SysCodeRow[] };

type DistinctType = { codeType: string; codeTypeName: string };

type DistinctTypeResponse = DistinctType[] | { data?: DistinctType[]; Data?: DistinctType[] };

type MaxSortResponse = number | { maxSort?: number; MaxSort?: number };

export const sysCodeApi = {
    fetchList: async (page: number, size: number, type?: string, name?: string, label?: string, value?: string): Promise<SysCodeListResponse> => {
        const params = new URLSearchParams({
            page: page.toString(),
            size: size.toString(),
        });
        if (type) params.append('type', type);
        if (name) params.append('name', name);
        if (label) params.append('label', label);
        if (value) params.append('value', value);

        const response = await api<SysCodeListRawResponse>(`/sys-codes?${params.toString()}`);
        return {
            data: response?.data || response?.Data || [],
            total: response?.total || response?.Total || 0,
        };
    },

    create: async (data: Partial<SysCodeRow>): Promise<{ id: number }> => {
        return api<{ id: number }>('/sys-codes', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    updateById: async (id: number | string, data: Partial<SysCodeRow>): Promise<{ version?: number }> => {
        const response = await api<{ version?: number }>(`/sys-codes/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
        return response;
    },

    deleteById: async (id: number | string): Promise<void> => {
        await api(`/sys-codes/${id}`, {
            method: 'DELETE',
        });
    },

    fetchById: async (id: number | string): Promise<SysCodeRow> => {
        const response = await api<SysCodeListRawResponse>(`/sys-codes?page=1&size=3000`);
        const data = response?.data || response?.Data || [];
        const found = data.find((item) => String(item.id) === String(id));
        if (!found) throw new Error("所选代码项未找到");
        return found;
    },

    fetchByType: async (codeType: string): Promise<SysCodeRow[]> => {
        const response = await api<SysCodeArrayResponse>(`/sys-codes/type/${codeType}`);

        if (!response) {
            return [];
        }

        if (Array.isArray(response)) {
            return response;
        }

        if (response.data && Array.isArray(response.data)) {
            return response.data;
        }

        if (response.Data && Array.isArray(response.Data)) {
            return response.Data;
        }

        return [];
    },

    fetchDistinctTypes: async (): Promise<Array<{ codeType: string; codeTypeName: string }>> => {
        const response = await api<DistinctTypeResponse>('/sys-codes/distinct-types');
        if (Array.isArray(response)) return response;
        return response?.data || response?.Data || [];
    },

    fetchMaxSort: async (codeType: string): Promise<number> => {
        const response = await api<MaxSortResponse>(`/sys-codes/max-sort/${codeType}`);
        return typeof response === 'number' ? response : (response?.maxSort ?? response?.MaxSort ?? 0);
    }
};
