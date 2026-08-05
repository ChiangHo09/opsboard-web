/**
 * @file __tests__/api/maintenanceApi.test.ts
 * @description 维护任务 API 测试。
 * 覆盖：fetchAll 数据适配与空值防御、deleteById 路径修复验证、CRUD 路径正确性。
 */

jest.mock('@/api/client', () => ({
    api: jest.fn(),
    ApiError: class extends Error { },
    API_ERROR_EVENT: 'api-error-notification',
    handleGlobalError: jest.fn(),
}));

import { maintenanceApi } from '@/api/maintenanceApi';
import { api } from '@/api/client';
const mockApi = api as jest.MockedFunction<typeof api>;

beforeEach(() => mockApi.mockReset());

describe('maintenanceApi.fetchAll', () => {
    it('正常数据：应正确适配字段', async () => {
        mockApi.mockResolvedValueOnce({
            data: [{
                taskId: 100, taskName: '系统巡检', taskType: '巡检',
                customerName: '客户A', regionName: '北京', status: '完成',
                createdAt: '2024-01-01', completionTime: '2024-01-02',
            }],
            total: 1,
        });
        const result = await maintenanceApi.fetchAll(1, 15);
        expect(result.data[0]).toMatchObject({
            id: '100',
            taskName: '系统巡检',
            type: '巡检',
            status: '完成',
        });
    });

    it('空列表防御：data 为 null 时不崩溃', async () => {
        mockApi.mockResolvedValueOnce({ data: null, total: 0 });
        const result = await maintenanceApi.fetchAll(1, 15);
        expect(result.data).toEqual([]);
    });

    it('adaptMaintenanceRow 空数据防御：传入 null 应返回默认值', async () => {
        mockApi.mockResolvedValueOnce({ data: [null], total: 1 });
        const result = await maintenanceApi.fetchAll(1, 15);
        expect(result.data[0]).toMatchObject({ id: '', taskName: '', status: '挂起' });
    });
});

describe('maintenanceApi.deleteById（路径修复验证）', () => {
    it('应使用 /maintenance/ 路径（非 /servers/）', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await maintenanceApi.deleteById('42');

        const [calledPath, calledOptions] = mockApi.mock.calls[0];
        expect(calledPath).toBe('/maintenance/42');
        expect(calledPath).not.toContain('/servers/');
        expect(calledOptions).toEqual(expect.objectContaining({ method: 'DELETE' }));
    });
});

describe('maintenanceApi.create', () => {
    it('应使用 POST 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await maintenanceApi.create({ taskName: '新任务', type: '巡检' });
        expect(mockApi).toHaveBeenCalledWith('/maintenance', expect.objectContaining({ method: 'POST' }));
    });

    it('请求体应包含正确字段映射（type → taskType）', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await maintenanceApi.create({ taskName: '新任务', type: '巡检', targets: [] });

        const body = JSON.parse(mockApi.mock.calls[0]![1]!.body as string);
        expect(body.taskType).toBe('巡检');
        expect(body.taskName).toBe('新任务');
    });
});

describe('maintenanceApi.markAsCompleted', () => {
    it('应使用 PUT 方法和 /complete 路径', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await maintenanceApi.markAsCompleted('10');
        expect(mockApi).toHaveBeenCalledWith('/maintenance/10/complete', expect.objectContaining({ method: 'PUT' }));
    });
});

describe('maintenanceApi.markAsPending', () => {
    it('应使用 PUT 方法和 /uncomplete 路径', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await maintenanceApi.markAsPending('10');
        expect(mockApi).toHaveBeenCalledWith('/maintenance/10/uncomplete', expect.objectContaining({ method: 'PUT' }));
    });
});
