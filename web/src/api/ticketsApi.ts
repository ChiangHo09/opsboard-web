/**
 * @file src/api/ticketsApi.ts
 * @description 提供了与工单相关的 API 函数和类型定义。
 * @modification
 *   - [优化]: 增加 projectName 字段。
 */
'use client';

import api, { type PaginatedResponse, type GoNullTime } from './index';

export interface TicketRow {
    id: string;
    customerName: string;
    regionName?: string; // [New] 巡检工单展示第一个客户的地区
    projectName: string; // 新增
    ticketType: string;
    status: '完成' | '挂起';
    operationType: string;
    operationTypeName?: string;
    operationContent: string;
    publicationTime: string;
    completionTime: GoNullTime;
    backupStartDate?: string;
    backupEndDate?: string;
    backupPath?: string;
    maintenanceTargets?: Array<{
        targetName: string;
        targetIp: string;
    }>;
}

// 详情类型复用列表行类型
export type TicketDetail = TicketRow;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type BackendTicketData = any;

const adaptTicketRow = (data: BackendTicketData): TicketRow => {
    return {
        id: String(data.id || ''),
        customerName: data.customerName || '',
        regionName: data.regionName || '', // [New] 适配后端新字段
        projectName: data.projectName || '', // 新增
        ticketType: data.ticketType || '更新',
        status: data.status || '挂起',
        operationType: data.operationType || '',
        operationTypeName: data.operationTypeName || data.operation_type_name || '',
        operationContent: data.operationContent || '',
        publicationTime: data.publicationTime || '',
        completionTime: {
            Time: data.completionTime || '',
            Valid: !!data.completionTime
        },
        backupStartDate: data.backupStartDate || undefined,
        backupEndDate: data.backupEndDate || undefined,
        backupPath: data.backupPath || '',
        maintenanceTargets: (Array.isArray(data.targets || data.Targets) ? (data.targets || data.Targets) : []).map((t: BackendTicketData) => ({
            targetName: t.targetName || t.target_name || t.TargetName || '',
            targetIp: t.targetIp || t.target_ip || t.TargetIp || t.TargetIP || t.targetIpAddress || '',
        })),
    };
};

export const ticketsApi = {
    fetchAll: async (page: number, pageSize: number, searchParams?: Record<string, string>): Promise<PaginatedResponse<TicketRow>> => {
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(pageSize),
        });

        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });
        }

        const response = await api<PaginatedResponse<BackendTicketData>>(`/tickets/list?${params.toString()}`);
        return {
            total: response.total,
            data: (response.data || []).map(adaptTicketRow),
        };
    },

    fetchById: async (id: string): Promise<TicketDetail> => {
        const response = await api<BackendTicketData>(`/tickets/${id}`);
        return adaptTicketRow(response);
    }
};
