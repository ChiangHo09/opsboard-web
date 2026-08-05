/**
 * @file src/api/permission.ts
 * @description 提供角色与权限管理相关的 API 客户端函数。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
import { api as client } from './client';

export interface Role {
    roleId: string;
    code: string;
    name: string;
    status: number; // 1:启用, 0:停用
    createdAt?: string;
    updatedAt?: string;
}


export interface Permission {
    permissionId: string;
    code: string;
    name: string;
    type: string;
    parentId?: string;
    groupId: string;
    groupName: string;
}

export const permissionApi = {
    /**
     * 获取所有角色
     */
    getRoles: async () => {
        return client<{ list: Role[] }>('/permission/roles', { method: 'GET' });
    },

    /**
     * 获取所有权限列表
     */
    getPermissions: async () => {
        return client<{ list: Permission[] }>('/permission/list', { method: 'GET' });
    },

    /**
     * 更新指定角色的权限
     */
    updateRolePermissions: async (roleId: string, permissionIds: string[]) => {
        return client('/permission/role-permissions', {
            method: 'POST',
            body: JSON.stringify({ roleId, permissionIds }),
        });
    },

    /**
     * 获取指定角色的权限ID列表
     */
    getRolePermissions: async (roleId: string) => {
        return client<{ list: string[] }>(`/permission/role-permissions/${roleId}`, {
            method: 'GET'
        });
    },

    /**
     * 创建新角色
     */
    createRole: async (data: { code: string; name: string }) => {
        return client('/permission/roles', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    /**
     * 更新角色状态 (启用/停用)
     */
    updateRoleStatus: async (roleId: string, status: number) => {
        return client(`/permission/roles/${roleId}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status }),
        });
    },

    /**
     * 删除角色
     */
    deleteRole: async (roleId: string) => {
        return client(`/permission/roles/${roleId}`, {
            method: 'DELETE',
        });
    }
};
