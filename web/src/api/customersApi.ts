/**
 * @file src/api/customersApi.ts
 * @description 提供了与客户相关的 API 函数。
 * @modification
 *   - [Refactor]: 区域关联逻辑迁移：由 regionId 变更为 regionCode。
 *   - [Refactor]: 更新 Region 接口，使用 parentCode 维护层级关系。
 */
'use client';

import api from './index';
import type { PaginatedResponse } from '@/types/common';
// import { CustomerRow } from '@/types/customer'; 已经由下方提供接口

export interface CustomerRow {
    id: string;
    customerName: string;
    contactPerson: string;
    contactPhone: string;
    note: string;
    createdAt?: string;
    updatedAt?: string;
    version?: number;
    regionCode: string;
    regionName: string;
}


// 详情类型复用列表行类型
export type CustomerDetail = CustomerRow;

export interface Region {
    regionId: number;
    regionCode: string;
    regionName: string;
    parentCode: string | null;
    regionLevel: number;
}

interface BackendCustomerData {
  customerId: number;
  id?: number;
  customerName: string;
  contactPerson?: string;
  contactPhone?: string;
  note?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
  regionCode?: string;
  regionName?: string;
}

const adaptCustomerRow = (data: BackendCustomerData): CustomerRow => {
    return {
        id: String(data.customerId || data.id || ''),
        customerName: data.customerName || '',
        contactPerson: data.contactPerson || '',
        contactPhone: data.contactPhone || '',
        note: data.note || '',
        createdAt: data.createdAt || '',
        updatedAt: data.updatedAt || '',
        version: data.version,
        regionCode: data.regionCode || '',
        regionName: data.regionName || '',
    };
};

export const customersApi = {
    fetchAll: async (page: number, pageSize: number, searchParams?: { [key: string]: string }): Promise<PaginatedResponse<CustomerRow>> => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(pageSize),
        });

        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
        }

        const response = await api<PaginatedResponse<BackendCustomerData>>(`/customers/list?${params.toString()}`);
        return {
            total: response.total,
            data: (response.data || []).map(adaptCustomerRow),
        };
    },

    fetchById: async (id: string): Promise<CustomerDetail> => {
        const response = await api<BackendCustomerData>(`/customers/${id}`);
        return adaptCustomerRow(response);
    },

    create: async (data: Partial<CustomerDetail>): Promise<CustomerDetail> => {
        // [Fix]: 移除末尾的斜杠，确保请求路径为 /api/customers 而不是 /api/customers/
        const response = await api<BackendCustomerData>('/customers', {
            method: 'POST',
            body: JSON.stringify(data),
        });
        return adaptCustomerRow(response);
    },

    updateById: async (id: string, updates: Partial<CustomerDetail>): Promise<{ version?: number }> => {
        const response = await api<{ version?: number }>(`/customers/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
        });
        return response;
    },

    deleteById: (id: string): Promise<void> => {
        return api(`/customers/${id}`, { method: 'DELETE' });
    },

    fetchRegions: async (): Promise<Region[]> => {
        return api<Region[]>('/customers/regions');
    }
};
