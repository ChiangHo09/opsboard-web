/**
 * @file __tests__/api/ticketsApi.test.ts
 * @description 工单 API 测试。
 * 覆盖：fetchAll 数据适配与空值防御、路径正确性。
 */

jest.mock('@/api/client', () => ({
    api: jest.fn(),
    ApiError: class extends Error { },
    API_ERROR_EVENT: 'api-error-notification',
    handleGlobalError: jest.fn(),
}));

import { ticketsApi } from '@/api/ticketsApi';
import { api } from '@/api/client';
const mockApi = api as jest.MockedFunction<typeof api>;

beforeEach(() => mockApi.mockReset());

describe('ticketsApi.fetchAll', () => {
    it('正常数据：应正确适配字段', async () => {
        mockApi.mockResolvedValueOnce({
            data: [{ id: 1, customerName: '客户A', ticketType: '更新', status: '完成', operationType: '升级', operationContent: '升级系统', publicationTime: '2024-01-01', completionTime: { Time: '2024-01-02', Valid: true } }],
            total: 1,
        });
        const result = await ticketsApi.fetchAll(1, 15);
        expect(result.data[0]).toMatchObject({ id: '1', customerName: '客户A', status: '完成' });
        expect(result.data[0].completionTime).toEqual({ Time: '2024-01-02', Valid: true });
    });

    it('空列表防御：data 为 null 时不崩溃', async () => {
        mockApi.mockResolvedValueOnce({ data: null, total: 0 });
        const result = await ticketsApi.fetchAll(1, 15);
        expect(result.data).toEqual([]);
    });

    it('completionTime 为空时应标记 Valid=false', async () => {
        mockApi.mockResolvedValueOnce({
            data: [{ id: 1, completionTime: { Time: '', Valid: false } }],
            total: 1,
        });
        const result = await ticketsApi.fetchAll(1, 15);
        expect(result.data[0].completionTime).toEqual({ Time: '', Valid: false });
    });

    it('应正确适配 operationTypeName 标签字段', async () => {
        mockApi.mockResolvedValueOnce({
            data: [{ id: 1, ticketType: '更新', operationType: 'db_upgrade', operationTypeName: '数据库升级' }],
            total: 1,
        });
        const result = await ticketsApi.fetchAll(1, 15);
        expect(result.data[0].operationType).toBe('db_upgrade');
        expect(result.data[0].operationTypeName).toBe('数据库升级');
    });
});

describe('ticketsApi.fetchById', () => {
    it('应请求正确路径', async () => {
        mockApi.mockResolvedValueOnce({ id: 5, customerName: '客户' });
        await ticketsApi.fetchById('5');
        expect(mockApi).toHaveBeenCalledWith('/tickets/5');
    });

    it('应正确适配 regionName 与 targets 字段', async () => {
        mockApi.mockResolvedValueOnce({
            id: 'M1001',
            customerName: '客户A',
            regionName: '华北',
            targets: [{ targetName: 'db-1', targetIp: '10.0.0.1' }]
        });
        const detail = await ticketsApi.fetchById('M1001');
        expect(detail.regionName).toBe('华北');
        expect(detail.maintenanceTargets).toEqual([{ targetName: 'db-1', targetIp: '10.0.0.1' }]);
    });
});
