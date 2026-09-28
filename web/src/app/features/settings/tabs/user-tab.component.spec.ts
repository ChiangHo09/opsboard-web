import { TestBed } from '@angular/core/testing';
import { UserTabComponent } from './user-tab.component';
import { UserApiService } from '../user-api.service';
import { PermissionApiService } from '../permission-api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/notify/notification.service';

const CURRENT_USER_ID = 'u-self';

type UserRowWithId = Parameters<UserTabComponent['canDeleteRow']>[0];

function createRow(overrides: Partial<UserRowWithId> = {}): UserRowWithId {
  return {
    id: 'u-other',
    userId: 'u-other',
    username: 'bob',
    nickname: '鲍勃',
    role: '普通用户（ROLE_USER）',
    version: 1,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

describe('UserTabComponent 行末删除按钮可见性矩阵', () => {
  let permissions: string[];
  let getListMock: ReturnType<typeof vi.fn>;

  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    if (typeof globalThis.IntersectionObserver === 'undefined') {
      globalThis.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
        root = null;
        rootMargin = '';
        thresholds = [];
      } as unknown as typeof IntersectionObserver;
    }
  });

  beforeEach(async () => {
    permissions = ['user:delete', 'user:view_detail'];
    getListMock = vi.fn(() => Promise.resolve({ data: [], total: 0 }));

    await TestBed.configureTestingModule({
      imports: [UserTabComponent],
      providers: [
        {
          provide: UserApiService,
          useValue: { getList: getListMock, delete: vi.fn(() => Promise.resolve()) },
        },
        { provide: PermissionApiService, useValue: { getRoles: () => Promise.resolve([]) } },
        {
          provide: AuthService,
          useValue: {
            user: () => ({ userId: CURRENT_USER_ID }),
            hasPermission: (permission: string) =>
              permissions.includes(permission) || permissions.includes('*:*'),
          },
        },
        {
          provide: NotificationService,
          useValue: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
        },
      ],
    }).compileComponents();
  });

  async function createComponent() {
    const fixture = TestBed.createComponent(UserTabComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('有 user:delete 权限时他人普通角色行可删除', async () => {
    const fixture = await createComponent();

    expect(fixture.componentInstance.canDeleteRow(createRow())).toBe(true);
  });

  it('无 user:delete 权限时行不可删除', async () => {
    permissions = ['user:view_detail'];
    const fixture = await createComponent();

    expect(fixture.componentInstance.canDeleteRow(createRow())).toBe(false);
  });

  it('本人行不可删除', async () => {
    const fixture = await createComponent();
    const row = createRow({ id: CURRENT_USER_ID, userId: CURRENT_USER_ID, username: 'alice' });

    expect(fixture.componentInstance.canDeleteRow(row)).toBe(false);
  });

  it('超管行不可删除且 ROLE_ADMIN 与 ADMIN 格式均被识别', async () => {
    const fixture = await createComponent();
    const canDeleteRow = fixture.componentInstance.canDeleteRow.bind(fixture.componentInstance);

    expect(canDeleteRow(createRow({ role: '超级管理员（ROLE_ADMIN）' }))).toBe(false);
    expect(canDeleteRow(createRow({ role: '管理员（ADMIN）' }))).toBe(false);
    expect(canDeleteRow(createRow({ role: 'ROLE_ADMIN' }))).toBe(false);
    expect(canDeleteRow(createRow({ role: '普通用户（ROLE_USER）' }))).toBe(true);
  });
});
