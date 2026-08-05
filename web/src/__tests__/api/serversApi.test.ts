/**
 * @file __tests__/api/serversApi.test.ts
 * @description 服务器 API 测试。
 * 覆盖：fetchAll 数据适配与空值防御、CRUD 路径正确性。
 */

jest.mock('@/api/client', () => ({
    api: jest.fn(),
    ApiError: class extends Error { },
    API_ERROR_EVENT: 'api-error-notification',
    handleGlobalError: jest.fn(),
}));

import { serversApi } from '@/api/serversApi';
import { api } from '@/api/client';
const mockApi = api as jest.MockedFunction<typeof api>;

beforeEach(() => mockApi.mockReset());

describe('serversApi.fetchAll', () => {
    it('正常数据：应正确适配字段', async () => {
        mockApi.mockResolvedValueOnce({
            data: [{
                serverId: 1, serverName: 'web-01', ipAddress: '10.0.0.1',
                role: 'web', customerName: '客户A',
                status: '0', createdAt: '2024-01-01', updatedAt: '2024-01-01',
            }],
            total: 1,
        });
        const result = await serversApi.fetchAll(1, 15);
        expect(result.total).toBe(1);
        expect(result.data[0]).toMatchObject({
            id: '1',
            serverName: 'web-01',
            ip: '10.0.0.1',
        });
    });

    it('空列表防御：data 为 null 时不崩溃', async () => {
        mockApi.mockResolvedValueOnce({ data: null, total: 0 });
        const result = await serversApi.fetchAll(1, 15);
        expect(result.data).toEqual([]);
    });

    it('空列表防御：data 为 undefined 时不崩溃', async () => {
        mockApi.mockResolvedValueOnce({ total: 0 });
        const result = await serversApi.fetchAll(1, 15);
        expect(result.data).toEqual([]);
    });

    it('搜索参数：应正确拼接到 URL', async () => {
        mockApi.mockResolvedValueOnce({ data: [], total: 0 });
        await serversApi.fetchAll(1, 15, { serverName: 'web' });
        const url = mockApi.mock.calls[0][0] as string;
        expect(url).toContain('serverName=web');
    });
});

describe('serversApi.fetchById', () => {
    it('应请求正确路径', async () => {
        mockApi.mockResolvedValueOnce({ serverId: 1, serverName: 'test' });
        await serversApi.fetchById('1');
        expect(mockApi).toHaveBeenCalledWith('/servers/1');
    });
});

describe('serversApi.create', () => {
    it('应使用 POST 方法和正确路径（无尾斜杠）', async () => {
        mockApi.mockResolvedValueOnce({ serverId: 2 });
        await serversApi.create({ serverName: 'new-server' });
        expect(mockApi).toHaveBeenCalledWith('/servers', expect.objectContaining({ method: 'POST' }));
    });
});

describe('serversApi.deleteById', () => {
    it('应使用 DELETE 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await serversApi.deleteById('5');
        expect(mockApi).toHaveBeenCalledWith('/servers/5', expect.objectContaining({ method: 'DELETE' }));
    });
});
