/**
 * @file src/api/dashboardApi.ts
 * @description 提供了与仪表盘相关的 API 函数和类型定义。
 * @modification
 *   - [Fix]: 适配后端 GoFrame CLI 生成的 `entity.Changelogs` 结构体。
 *   - [Fix]: 修复字段映射 (logId -> id)。
 *   - [Fix]: 修复客户名称显示问题。后端返回的字段名是驼峰式的 `customerName`，
 *     但在某些 GoFrame 默认配置下，Scan 到 map 或 struct 时可能会变成 `customer_name`。
 *     增加了对 `customer_name` 的兼容处理。
 */
'use client';

import api from './index';

export interface DashboardStats {
    serverCount: number;
    weeklyUpdates: number;
    pendingTickets: number;
    recentActivities: {
        id: string;
        customerName: string;
        updateContent: string;
        updateTime: string;
        status: string;
    }[];
}

export interface DashboardActivityLog {
    id?: string | number;
    logId?: string | number;
    customerName?: string;
    customer_name?: string;
    updateContent?: string;
    update_content?: string;
    updateTime?: string;
    update_time?: string;
    status?: string;
}

export interface BackendDashboardData {
    serverCount?: number;
    weeklyUpdates?: number;
    pendingTickets?: number;
    recentActivities?: DashboardActivityLog[];
}

/**
 * 适配后端返回的仪表盘数据
 * 
 * @param data - 后端原始数据
 * @returns 适配后的前端 DashboardStats 对象
 */
const adaptDashboardStats = (data: BackendDashboardData): DashboardStats => {
    return {
        serverCount: data.serverCount || 0,
        weeklyUpdates: data.weeklyUpdates || 0,
        pendingTickets: data.pendingTickets || 0,
        recentActivities: (data.recentActivities || []).map((activity: DashboardActivityLog) => ({
            // 后端现在统一返回 id 为字符串格式
            id: String(activity.id || activity.logId || `temp-${Math.random()}`),
            customerName: activity.customerName || activity.customer_name || '',
            updateContent: activity.updateContent || activity.update_content || '',
            updateTime: activity.updateTime || activity.update_time || '',
            status: activity.status || '',
        })),
    };
};

/**
 * 获取仪表盘统计数据
 * 
 * @returns 包含统计信息和最近活动的 Promise
 */
export const getDashboardStats = async (): Promise<DashboardStats> => {
    const response = await api<BackendDashboardData>('/dashboard/stats');
    return adaptDashboardStats(response);
};
