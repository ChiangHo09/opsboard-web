import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { UserDetailContentComponent } from './user-detail-content.component';
import { UserApiService, UserRow } from '../user-api.service';
import { PermissionApiService, RoleRow } from '../permission-api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/notify/notification.service';

const CURRENT_USER_ID = 'u-self';

function createRow(overrides: Partial<UserRow> = {}): UserRow {
  return {
    userId: 'u-other',
    username: 'bobby',
    nickname: '鲍勃',
    role: '普通用户（ROLE_USER）',
    version: 3,
    createdAt: '2026-01-01 00:00:00',
    updatedAt: '2026-01-02 00:00:00',
    ...overrides,
  };
}

function readLabels(fixture: ComponentFixture<UserDetailContentComponent>): string[] {
  return Array.from(
    fixture.nativeElement.querySelectorAll('app-detail-input label') as NodeListOf<HTMLElement>
  ).map((label) => (label.textContent ?? '').replace(/\s+/g, ' ').trim());
}

describe('UserDetailContentComponent 密码与原密码校验', () => {
  let updateMock: ReturnType<typeof vi.fn>;
  let updateMeMock: ReturnType<typeof vi.fn>;
  let createMock: ReturnType<typeof vi.fn>;
  let warningMock: ReturnType<typeof vi.fn>;
  let successMock: ReturnType<typeof vi.fn>;
  let isSuperAdmin: boolean;
  let permissions: string[];

  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  beforeEach(async () => {
    isSuperAdmin = false;
    permissions = ['user:update', 'user:delete', 'user:view_detail'];
    updateMock = vi.fn(() => Promise.resolve(createRow()));
    updateMeMock = vi.fn(() => Promise.resolve(createRow()));
    createMock = vi.fn(() => Promise.resolve(createRow()));
    warningMock = vi.fn();
    successMock = vi.fn();

    const roles: RoleRow[] = [
      { roleId: 'r1', code: 'ROLE_USER', name: '普通用户', status: '1' },
      { roleId: 'r2', code: 'ROLE_ADMIN', name: '超级管理员', status: '1' },
    ];

    await TestBed.configureTestingModule({
      imports: [UserDetailContentComponent],
      providers: [
        {
          provide: UserApiService,
          useValue: {
            getById: vi.fn(() => Promise.resolve(createRow())),
            create: createMock,
            update: updateMock,
            updateMe: updateMeMock,
          },
        },
        { provide: PermissionApiService, useValue: { getRoles: () => Promise.resolve(roles) } },
        {
          provide: AuthService,
          useValue: {
            user: () => ({ userId: CURRENT_USER_ID }),
            hasPermission: (permission: string) =>
              permission === '*:*' ? isSuperAdmin : isSuperAdmin || permissions.includes(permission),
          },
        },
        {
          provide: NotificationService,
          useValue: {
            info: vi.fn(),
            success: successMock,
            warning: warningMock,
            error: vi.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  async function createFixture(row: UserRow | null) {
    const fixture = TestBed.createComponent(UserDetailContentComponent);
    fixture.componentRef.setInput('item', row);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('超管编辑他人渲染新密码与确认新密码但无原密码字段', async () => {
    isSuperAdmin = true;
    const fixture = await createFixture(createRow());
    const labels = readLabels(fixture);

    expect(labels.some((label) => label.includes('新密码'))).toBe(true);
    expect(labels.some((label) => label.includes('确认新密码'))).toBe(true);
    expect(labels.some((label) => label.includes('原密码'))).toBe(false);
  });

  it('非超管编辑他人填新密码后渲染必填原密码字段', async () => {
    isSuperAdmin = false;
    const fixture = await createFixture(createRow());
    expect(readLabels(fixture).some((label) => label.includes('原密码'))).toBe(false);

    fixture.componentInstance.password.set('Aa1!aaaa');
    fixture.detectChanges();

    const oldPasswordLabel = readLabels(fixture).find((label) => label.includes('原密码'));
    expect(oldPasswordLabel).toBeDefined();
    expect(oldPasswordLabel).toContain('*');
  });

  it('非超管编辑他人缺原密码时保存被拦截且不发请求', async () => {
    isSuperAdmin = false;
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.password.set('Aa1!aaaa');
    component.confirmPassword.set('Aa1!aaaa');
    component.onSave();
    await fixture.whenStable();

    expect(warningMock).toHaveBeenCalledWith('修改密码时需输入被修改用户的原密码');
    expect(updateMock).not.toHaveBeenCalled();
    expect(updateMeMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('本人改登录账号缺当前密码时保存被拦截且不发请求', async () => {
    isSuperAdmin = false;
    const fixture = await createFixture(createRow({ userId: CURRENT_USER_ID, username: 'alice' }));
    const component = fixture.componentInstance;

    component.username.set('alice-new');
    component.onSave();
    await fixture.whenStable();

    expect(warningMock).toHaveBeenCalledWith('修改登录账号需输入当前密码');
    expect(updateMeMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('新密码复杂度不合规时保存被拦截且不发请求', async () => {
    isSuperAdmin = false;
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.password.set('abc');
    component.confirmPassword.set('abc');
    component.onSave();
    await fixture.whenStable();

    expect(warningMock).toHaveBeenCalledWith(
      '密码需 8-30 位，且至少包含大写字母、小写字母、数字、特殊字符中的三种'
    );
    expect(updateMock).not.toHaveBeenCalled();
    expect(updateMeMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('非超管编辑他人携带正确原密码时调用 userApi.update 且请求体含密码字段', async () => {
    isSuperAdmin = false;
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.password.set('Aa1!aaaa');
    component.confirmPassword.set('Aa1!aaaa');
    component.oldPassword.set('OldPass1!');
    component.onSave();
    await fixture.whenStable();

    expect(warningMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledTimes(1);
    const calls = updateMock.mock.calls as [string, Record<string, unknown>][];
    expect(calls[0][0]).toBe('u-other');
    expect(calls[0][1]).toMatchObject({
      password: 'Aa1!aaaa',
      confirmPassword: 'Aa1!aaaa',
      oldPassword: 'OldPass1!',
      version: 3,
    });
    expect(updateMeMock).not.toHaveBeenCalled();
    expect(successMock).toHaveBeenCalledWith('用户信息已更新');
  });
});
