/**
 * @file __tests__/api/permission.test.ts
 * @description 权限 API 测试。
 * 覆盖：getRoles/getPermissions 返回 list 字段、CRUD 路径正确性。
 */

jest.mock('@/api/client', () => ({
    api: jest.fn(),
    ApiError: class extends Error { },
    API_ERROR_EVENT: 'api-error-notification',
    handleGlobalError: jest.fn(),
}));

import { permissionApi } from '@/api/permission';
import { api } from '@/api/client';
const mockApi = api as jest.MockedFunction<typeof api>;

beforeEach(() => mockApi.mockReset());

describe('permissionApi.getRoles', () => {
    it('正常数据：应返回包含 list 字段的对象', async () => {
        const roles = [
            { roleId: 'r1', code: 'ROLE_ADMIN', name: '超级管理员', status: 1 },
            { roleId: 'r2', code: 'ROLE_USER', name: '普通用户', status: 1 },
        ];
        mockApi.mockResolvedValueOnce({ list: roles });
        const result = await permissionApi.getRoles();
        expect(result.list).toHaveLength(2);
        expect(result.list[0].code).toBe('ROLE_ADMIN');
    });

    it('空列表：list 为空数组时不应崩溃', async () => {
        mockApi.mockResolvedValueOnce({ list: [] });
        const result = await permissionApi.getRoles();
        expect(result.list).toEqual([]);
    });
});

describe('permissionApi.getPermissions', () => {
    it('正常数据：应返回包含 list 字段的对象', async () => {
        mockApi.mockResolvedValueOnce({ list: [{ permissionId: 'p1', code: 'user:read', name: '查看用户' }] });
        const result = await permissionApi.getPermissions();
        expect(result.list).toHaveLength(1);
    });
});

describe('permissionApi.getRolePermissions', () => {
    it('应返回包含 list 字段的权限 ID 数组', async () => {
        mockApi.mockResolvedValueOnce({ list: ['p1', 'p2', 'p3'] });
        const result = await permissionApi.getRolePermissions('r1');
        expect(result.list).toEqual(['p1', 'p2', 'p3']);
    });

    it('应请求正确路径', async () => {
        mockApi.mockResolvedValueOnce({ list: [] });
        await permissionApi.getRolePermissions('role-123');
        expect(mockApi).toHaveBeenCalledWith('/permission/role-permissions/role-123', expect.objectContaining({ method: 'GET' }));
    });
});

describe('permissionApi.updateRolePermissions', () => {
    it('应使用 POST 方法发送 roleId 和 permissionIds', async () => {
        mockApi.mockResolvedValueOnce({});
        await permissionApi.updateRolePermissions('r1', ['p1', 'p2']);

        expect(mockApi).toHaveBeenCalledWith('/permission/role-permissions', expect.objectContaining({ method: 'POST' }));
        const body = JSON.parse(mockApi.mock.calls[0]![1]!.body as string);
        expect(body).toEqual({ roleId: 'r1', permissionIds: ['p1', 'p2'] });
    });
});

describe('permissionApi.createRole', () => {
    it('应使用 POST 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce({});
        await permissionApi.createRole({ code: 'ROLE_TEST', name: '测试角色' });
        expect(mockApi).toHaveBeenCalledWith('/permission/roles', expect.objectContaining({ method: 'POST' }));
    });
});

describe('permissionApi.deleteRole', () => {
    it('应使用 DELETE 方法和正确路径', async () => {
        mockApi.mockResolvedValueOnce({});
        await permissionApi.deleteRole('r2');
        expect(mockApi).toHaveBeenCalledWith('/permission/roles/r2', expect.objectContaining({ method: 'DELETE' }));
    });
});

describe('permissionApi.updateRoleStatus', () => {
    it('应使用 PUT 方法发送状态值', async () => {
        mockApi.mockResolvedValueOnce({});
        await permissionApi.updateRoleStatus('r2', 0);
        expect(mockApi).toHaveBeenCalledWith('/permission/roles/r2/status', expect.objectContaining({ method: 'PUT' }));
        const body = JSON.parse(mockApi.mock.calls[0]![1]!.body as string);
        expect(body.status).toBe(0);
    });
});
