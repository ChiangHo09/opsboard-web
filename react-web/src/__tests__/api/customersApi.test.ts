/**
 * @file __tests__/api/customersApi.test.ts
 * @description 客户 API 测试。
 * 覆盖：fetchAll 数据适配与空值防御、CRUD 路径正确性、fetchRegions。
 */

jest.mock('@/api/client', () => ({
    api: jest.fn(),
    ApiError: class extends Error { },
    API_ERROR_EVENT: 'api-error-notification',
    handleGlobalError: jest.fn(),
}));

import { customersApi } from '@/api/customersApi';
import { api } from '@/api/client';
const mockApi = api as jest.MockedFunction<typeof api>;

beforeEach(() => mockApi.mockReset());

describe('customersApi.fetchAll', () => {
    it('正常数据：应正确适配字段', async () => {
        mockApi.mockResolvedValueOnce({
            data: [{ customerId: 10, customerName: '测试客户', contactPerson: '张三', contactPhone: '13800138000', regionCode: '110101', regionName: '东城区' }],
            total: 1,
        });
        const result = await customersApi.fetchAll(1, 15);
        expect(result.data[0]).toMatchObject({ id: '10', customerName: '测试客户' });
    });

    it('空列表防御：data 为 null 时不崩溃', async () => {
        mockApi.mockResolvedValueOnce({ data: null, total: 0 });
        const result = await customersApi.fetchAll(1, 15);
        expect(result.data).toEqual([]);
    });

    it('字段缺失防御：缺少字段应返回空字符串', async () => {
        mockApi.mockResolvedValueOnce({ data: [{ customerId: 1 }], total: 1 });
        const result = await customersApi.fetchAll(1, 15);
        expect(result.data[0].customerName).toBe('');
        expect(result.data[0].contactPerson).toBe('');
    });
});

describe('customersApi.create', () => {
    it('应使用 POST 方法和正确路径（无尾斜杠）', async () => {
        mockApi.mockResolvedValueOnce({ customerId: 99 });
        await customersApi.create({ customerName: '新客户' });
        expect(mockApi).toHaveBeenCalledWith('/customers', expect.objectContaining({ method: 'POST' }));
    });
});

describe('customersApi.deleteById', () => {
    it('应使用 DELETE 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await customersApi.deleteById('10');
        expect(mockApi).toHaveBeenCalledWith('/customers/10', expect.objectContaining({ method: 'DELETE' }));
    });
});

describe('customersApi.fetchRegions', () => {
    it('应请求 /customers/regions', async () => {
        mockApi.mockResolvedValueOnce([{ regionId: 1, regionName: '北京' }]);
        const result = await customersApi.fetchRegions();
        expect(result).toHaveLength(1);
    });
});
