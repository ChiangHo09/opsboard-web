import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PermissionApiService } from './permission-api.service';

describe('PermissionApiService', () => {
  let service: PermissionApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PermissionApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  it('getRoles 保留后端 string 类型的 status 与 roleId', async () => {
    const promise = service.getRoles();

    controller.expectOne('/api/permission/roles').flush({
      code: 0,
      message: 'ok',
      data: {
        list: [{ roleId: 'role-admin-001', code: 'ROLE_ADMIN', name: '超级管理员', status: '1' }],
      },
    });

    const roles = await promise;
    expect(roles[0].roleId).toBe('role-admin-001');
    expect(roles[0].status).toBe('1');
  });

  it('getAllPermissions 保留 string 权限 ID，不转 number', async () => {
    const promise = service.getAllPermissions();

    controller.expectOne('/api/permission/list').flush({
      code: 0,
      message: 'ok',
      data: {
        list: [
          { permissionId: 'perm-s-001', code: 'settings:user', name: '用户管理Tab', type: 'MENU', groupId: 'settings_tabs', groupName: '设置中心' },
        ],
      },
    });

    const perms = await promise;
    expect(perms[0].permissionId).toBe('perm-s-001');
    expect(perms[0].groupId).toBe('settings_tabs');
  });

  it('getRolePermissions 原样返回 string[]（不产生 NaN）', async () => {
    const promise = service.getRolePermissions('role-user-001');

    controller.expectOne('/api/permission/role-permissions/role-user-001').flush({
      code: 0,
      message: 'ok',
      data: { list: ['perm-usr-001', 'perm-role-002'] },
    });

    const ids = await promise;
    expect(ids).toEqual(['perm-usr-001', 'perm-role-002']);
    expect(ids.some((id) => Number.isNaN(Number(id)))).toBe(true);
    expect(ids.every((id) => typeof id === 'string')).toBe(true);
  });

  it('updateRolePermissions 提交 string[] 权限 ID', () => {
    void service
      .updateRolePermissions({ roleId: 'role-user-001', permissionIds: ['perm-usr-001'] })
      .catch(() => void 0);

    const req = controller.expectOne('/api/permission/role-permissions');
    expect(req.request.method).toBe('POST');
    const body = req.request.body as Record<string, unknown>;
    expect(body['roleId']).toBe('role-user-001');
    expect(body['permissionIds']).toEqual(['perm-usr-001']);
    req.flush({ code: 0, message: 'ok', data: { success: true } });
  });

  it('updateRoleStatus 提交 string 状态（后端 in:0,1 校验）', () => {
    void service.updateRoleStatus('role-user-001', '0').catch(() => void 0);

    const req = controller.expectOne('/api/permission/roles/role-user-001/status');
    expect(req.request.method).toBe('PUT');
    const body = req.request.body as Record<string, unknown>;
    expect(body['status']).toBe('0');
    req.flush({ code: 0, message: 'ok', data: { success: true } });
  });
});
