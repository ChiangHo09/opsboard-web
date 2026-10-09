import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface RoleRow {
  roleId: string;
  code: string;
  name: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PermissionRow {
  permissionId: string;
  code: string;
  name: string;
  type: string;
  parentId?: string;
  groupId: string;
  groupName: string;
}

interface BackendRoleRow {
  roleId?: string;
  role_id?: string;
  code?: string;
  name?: string;
  status?: string | number;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

interface BackendPermissionRow {
  permissionId?: string;
  permission_id?: string;
  code?: string;
  name?: string;
  type?: string;
  parentId?: string;
  parent_id?: string;
  groupId?: string;
  group_id?: string;
  groupName?: string;
  group_name?: string;
}

@Injectable({ providedIn: 'root' })
export class PermissionApiService {
  private readonly api = inject(ApiClient);

  getRoles(): Promise<RoleRow[]> {
    return firstValueFrom(
      this.api
        .get<BackendRoleRow[] | { list: BackendRoleRow[] }>('/permission/roles')
        .pipe(map((res) => (Array.isArray(res) ? res : res.list ?? []).map(adaptRole)))
    );
  }

  getRolePermissions(roleId: string): Promise<string[]> {
    return firstValueFrom(
      this.api
        .get<string[] | { list: string[] }>(`/permission/role-permissions/${roleId}`)
        .pipe(map((res) => (Array.isArray(res) ? res : res.list ?? [])))
    );
  }

  getAllPermissions(): Promise<PermissionRow[]> {
    return firstValueFrom(
      this.api
        .get<BackendPermissionRow[] | { list: BackendPermissionRow[] }>('/permission/list')
        .pipe(map((res) => (Array.isArray(res) ? res : res.list ?? []).map(adaptPermission)))
    );
  }

  createRole(data: { code: string; name: string }): Promise<RoleRow> {
    return firstValueFrom(
      this.api
        .post<BackendRoleRow>('/permission/roles', data)
        .pipe(map(adaptRole))
    );
  }

  updateRolePermissions(data: { roleId: string; permissionIds: string[] }): Promise<void> {
    return firstValueFrom(
      this.api
        .post<void>('/permission/role-permissions', data)
        .pipe(map(() => void 0))
    );
  }

  updateRoleStatus(roleId: string, status: string): Promise<void> {
    return firstValueFrom(
      this.api
        .put<void>(`/permission/roles/${roleId}/status`, { status })
        .pipe(map(() => void 0))
    );
  }

  deleteRole(roleId: string): Promise<void> {
    return firstValueFrom(
      this.api
        .delete(`/permission/roles/${roleId}`)
        .pipe(map(() => void 0))
    );
  }
}

function adaptRole(r: BackendRoleRow): RoleRow {
  return {
    roleId: r.roleId ?? r.role_id ?? '',
    code: r.code ?? '',
    name: r.name ?? '',
    status: r.status !== undefined && r.status !== null ? String(r.status) : '1',
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
  };
}

function adaptPermission(r: BackendPermissionRow): PermissionRow {
  return {
    permissionId: r.permissionId ?? r.permission_id ?? '',
    code: r.code ?? '',
    name: r.name ?? '',
    type: r.type ?? '',
    parentId: r.parentId ?? r.parent_id,
    groupId: r.groupId ?? r.group_id ?? '',
    groupName: r.groupName ?? r.group_name ?? '',
  };
}
