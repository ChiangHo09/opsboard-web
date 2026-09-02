/**
 * @file __tests__/api/user.test.ts
 * @description 用户 API 测试。
 * 覆盖：fetchUsers 分页、空列表防御、CRUD 路径/方法正确性。
 */

import { fetchUsers, createUser, updateUser, deleteUser, getMe, updateMe } from '@/api/user';

// 模拟 client
jest.mock('@/api/client', () => ({
    api: jest.fn(),
    ApiError: class extends Error { status: number; code: number; data: unknown; constructor(m: string, s: number, c: number, d: unknown) { super(m); this.status = s; this.code = c; this.data = d; } },
    API_ERROR_EVENT: 'api-error-notification',
    handleGlobalError: jest.fn(),
}));

import { api } from '@/api/client';
const mockApi = api as jest.MockedFunction<typeof api>;

beforeEach(() => {
    mockApi.mockReset();
});

describe('fetchUsers', () => {
    it('正常分页数据：应正确返回 data 和 total', async () => {
        mockApi.mockResolvedValueOnce({
            data: [
                { userId: 'u1', username: 'admin', nickname: '管理员', role: 'ADMIN', createdAt: '2024-01-01' },
                { userId: 'u2', username: 'user1', nickname: '用户1', role: 'USER', createdAt: '2024-01-02' },
            ],
            total: 2,
            page: 1,
            size: 15,
        });

        const result = await fetchUsers(1, 15, {});
        expect(result.total).toBe(2);
        expect(result.data).toHaveLength(2);
        expect(result.data[0].userId).toBe('u1');
    });

    it('空列表：data 为空数组时不应崩溃', async () => {
        mockApi.mockResolvedValueOnce({ data: [], total: 0 });
        const result = await fetchUsers(1, 15, {});
        expect(result.data).toEqual([]);
        expect(result.total).toBe(0);
    });

    it('请求参数：应正确拼接 query string', async () => {
        mockApi.mockResolvedValueOnce({ data: [], total: 0 });
        await fetchUsers(2, 10, { username: 'test' });

        const calledUrl = mockApi.mock.calls[0][0] as string;
        expect(calledUrl).toContain('page=2');
        expect(calledUrl).toContain('size=10');
        expect(calledUrl).toContain('username=test');
    });

    it('搜索参数为空时：不应附加空值参数', async () => {
        mockApi.mockResolvedValueOnce({ data: [], total: 0 });
        await fetchUsers(1, 15, { username: '', uuid: '' });

        const calledUrl = mockApi.mock.calls[0][0] as string;
        expect(calledUrl).not.toContain('username=');
        expect(calledUrl).not.toContain('uuid=');
    });
});

describe('createUser', () => {
    it('应使用 POST 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce({ userId: 'new-id' });
        await createUser({ username: 'newuser', password: '123456' });

        expect(mockApi).toHaveBeenCalledWith('/users', expect.objectContaining({
            method: 'POST',
        }));
    });
});

describe('updateUser', () => {
    it('应使用 PUT 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce({});
        await updateUser('u1', { nickname: '新名字' });

        expect(mockApi).toHaveBeenCalledWith('/users/u1', expect.objectContaining({
            method: 'PUT',
        }));
    });
});

describe('deleteUser', () => {
    it('应使用 DELETE 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce(undefined);
        await deleteUser('u1');

        expect(mockApi).toHaveBeenCalledWith('/users/u1', expect.objectContaining({
            method: 'DELETE',
        }));
    });
});

describe('getMe', () => {
    it('应请求 /users/me', async () => {
        mockApi.mockResolvedValueOnce({ userId: 'me', username: 'admin' });
        await getMe();
        expect(mockApi).toHaveBeenCalledWith('/users/me');
    });
});

describe('updateMe', () => {
    it('应使用 PUT 方法请求 /users/me', async () => {
        mockApi.mockResolvedValueOnce({});
        await updateMe({ nickname: '新昵称' });
        expect(mockApi).toHaveBeenCalledWith('/users/me', expect.objectContaining({
            method: 'PUT',
        }));
    });
});
