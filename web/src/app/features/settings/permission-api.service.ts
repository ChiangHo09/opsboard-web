import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface RoleRow {
  roleId: string;
  code: string;
  name: string;
  status: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PermissionRow {
  permissionId: number;
  code: string;
  name: string;
  type: string;
  parentId?: number;
  groupId: number;
  groupName: string;
}

interface BackendRoleRow {
  roleId?: string;
  role_id?: string;
  code?: string;
  name?: string;
  status?: number;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

interface BackendPermissionRow {
  permissionId?: number;
  permission_id?: number;
  code?: string;
  name?: string;
  type?: string;
  parentId?: number;
  parent_id?: number;
  groupId?: number;
  group_id?: number;
  groupName?: string;
  group_name?: string;
}

@Injectable({ providedIn: 'root' })
export class PermissionApiService {
  private readonly api = inject(ApiClient);

  getRoles(): Promise<RoleRow[]> {
    return new Promise((resolve, reject) => {
      this.api
        .get<{ list: BackendRoleRow[] }>('/permission/roles')
        .pipe(map((res) => (res.list ?? []).map(adaptRole)))
        .subscribe({ next: resolve, error: reject });
    });
  }

  getRolePermissions(roleId: string): Promise<number[]> {
    return new Promise((resolve, reject) => {
      this.api
        .get<{ list: number[] }>(`/permission/role-permissions/${roleId}`)
        .pipe(map((res) => (res.list ?? []).map(Number)))
        .subscribe({ next: resolve, error: reject });
    });
  }

  getAllPermissions(): Promise<PermissionRow[]> {
    return new Promise((resolve, reject) => {
      this.api
        .get<{ list: BackendPermissionRow[] }>('/permission/list')
        .pipe(map((res) => (res.list ?? []).map(adaptPermission)))
        .subscribe({ next: resolve, error: reject });
    });
  }

  createRole(data: { code: string; name: string }): Promise<RoleRow> {
    return new Promise((resolve, reject) => {
      this.api
        .post<BackendRoleRow>('/permission/roles', data)
        .pipe(map(adaptRole))
        .subscribe({ next: resolve, error: reject });
    });
  }

  updateRolePermissions(data: { roleId: string; permissionIds: number[] }): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api
        .post<void>('/permission/role-permissions', data)
        .subscribe({ next: () => resolve(), error: reject });
    });
  }

  updateRoleStatus(roleId: string, status: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api
        .put<void>(`/permission/roles/${roleId}/status`, { status })
        .subscribe({ next: () => resolve(), error: reject });
    });
  }

  deleteRole(roleId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.api
        .delete(`/permission/roles/${roleId}`)
        .subscribe({ next: () => resolve(), error: reject });
    });
  }
}

function adaptRole(r: BackendRoleRow): RoleRow {
  return {
    roleId: r.roleId ?? r.role_id ?? '',
    code: r.code ?? '',
    name: r.name ?? '',
    status: r.status !== undefined && r.status !== null ? Number(r.status) : 1,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}

function adaptPermission(r: BackendPermissionRow): PermissionRow {
  return {
    permissionId: r.permissionId ?? r.permission_id ?? 0,
    code: r.code ?? '',
    name: r.name ?? '',
    type: r.type ?? '',
    parentId: r.parentId ?? r.parent_id,
    groupId: r.groupId ?? r.group_id ?? 0,
    groupName: r.groupName ?? r.group_name ?? '',
  };
}
