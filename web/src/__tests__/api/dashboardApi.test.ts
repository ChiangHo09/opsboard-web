/**
 * @file __tests__/api/dashboardApi.test.ts
 * @description 仪表盘 API 测试。
 * 覆盖：adaptDashboardStats 字段映射、空值防御、字段名兼容（camelCase/snake_case）。
 */

jest.mock('@/api/client', () => ({
    api: jest.fn(),
    ApiError: class extends Error { },
    API_ERROR_EVENT: 'api-error-notification',
    handleGlobalError: jest.fn(),
}));

import { getDashboardStats } from '@/api/dashboardApi';
import { api } from '@/api/client';
const mockApi = api as jest.MockedFunction<typeof api>;

beforeEach(() => mockApi.mockReset());

describe('getDashboardStats', () => {
    it('正常数据：应正确映射所有字段', async () => {
        mockApi.mockResolvedValueOnce({
            serverCount: 42,
            weeklyUpdates: 10,
            pendingTickets: 3,
            recentActivities: [
                { logId: 1, customerName: '客户A', updateContent: '更新了系统', updateTime: '2024-01-01' },
            ],
        });
        const result = await getDashboardStats();
        expect(result.serverCount).toBe(42);
        expect(result.weeklyUpdates).toBe(10);
        expect(result.recentActivities).toHaveLength(1);
        expect(result.recentActivities[0]).toMatchObject({
            id: '1',
            customerName: '客户A',
            updateContent: '更新了系统',
        });
    });

    it('空值防御：recentActivities 缺失时不崩溃', async () => {
        mockApi.mockResolvedValueOnce({
            serverCount: 0,
            weeklyUpdates: 0,
            pendingTickets: 0,
        });
        const result = await getDashboardStats();
        expect(result.recentActivities).toEqual([]);
    });

    it('空值防御：数值字段缺失时返回 0', async () => {
        mockApi.mockResolvedValueOnce({});
        const result = await getDashboardStats();
        expect(result.serverCount).toBe(0);
        expect(result.weeklyUpdates).toBe(0);
        expect(result.pendingTickets).toBe(0);
    });

    it('字段名兼容：应支持 snake_case 字段名（customer_name）', async () => {
        mockApi.mockResolvedValueOnce({
            serverCount: 1,
            weeklyUpdates: 0,
            pendingTickets: 0,
            recentActivities: [
                { id: 5, customer_name: '蛇形客户', update_content: '蛇形内容', update_time: '2024-06-01' },
            ],
        });
        const result = await getDashboardStats();
        expect(result.recentActivities[0].id).toBe('5');
        expect(result.recentActivities[0].customerName).toBe('蛇形客户');
        expect(result.recentActivities[0].updateContent).toBe('蛇形内容');
    });

    it('字段名兼容：camelCase 优先于 snake_case', async () => {
        mockApi.mockResolvedValueOnce({
            serverCount: 1,
            weeklyUpdates: 0,
            pendingTickets: 0,
            recentActivities: [
                { logId: 3, customerName: '驼峰客户', customer_name: '蛇形被覆盖', updateContent: '驼峰内容', updateTime: '2024-06-01' },
            ],
        });
        const result = await getDashboardStats();
        expect(result.recentActivities[0].customerName).toBe('驼峰客户');
    });
});
