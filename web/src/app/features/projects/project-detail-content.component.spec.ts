import { TestBed } from '@angular/core/testing';
import { ProjectDetailContentComponent } from './project-detail-content.component';
import { ProjectsApiService, ProjectRow } from './projects-api.service';
import { CustomersApiService } from '../customers/customers-api.service';
import { SysCodeApiService } from '../settings/sys-code-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';

function createRow(overrides: Partial<ProjectRow> = {}): ProjectRow {
  return {
    id: '1',
    customerId: '10',
    customerName: '客户A',
    projectName: '项目A',
    deploymentType: 'network',
    description: '',
    createdAt: '',
    updatedAt: '',
    version: 1,
    ...overrides,
  };
}

describe('ProjectDetailContentComponent 脏检查', () => {
  let closedCount: number;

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
    closedCount = 0;
    await TestBed.configureTestingModule({
      imports: [ProjectDetailContentComponent],
      providers: [
        { provide: ProjectsApiService, useValue: { create: () => Promise.resolve(), update: () => Promise.resolve({}) } },
        {
          provide: CustomersApiService,
          useValue: {
            fetchAll: () => Promise.resolve({ data: [], total: 0 }),
            fetchRegions: () => Promise.resolve([]),
          },
        },
        {
          provide: SysCodeApiService,
          useValue: { getByType: () => Promise.resolve([{ codeValue: 'network', codeLabel: '网络版' }]) },
        },
        { provide: AuthService, useValue: { hasPermission: () => true } },
        {
          provide: NotificationService,
          useValue: { info: () => void 0, success: () => void 0, warning: () => void 0, error: () => void 0 },
        },
      ],
    }).compileComponents();
  });

  async function createFixture(row: ProjectRow) {
    const fixture = TestBed.createComponent(ProjectDetailContentComponent);
    fixture.componentInstance.closed.subscribe(() => closedCount++);
    fixture.componentRef.setInput('item', row);
    await fixture.whenStable();
    return fixture;
  }

  it('描述为空时进入编辑态不做修改，点「放弃修改」应退回只读且不弹提示', async () => {
    const fixture = await createFixture(createRow({ description: '' }));
    const component = fixture.componentInstance;

    expect(component.isEditing()).toBe(false);
    component.onEdit();
    expect(component.isEditing()).toBe(true);

    component.onCancel();

    expect(component.showUnsavedConfirm()).toBe(false);
    expect(component.isEditing()).toBe(false);
    expect(closedCount).toBe(0);
  });

  it('描述非空时进入编辑态不做修改，点 X 应直接关闭详情页且不弹提示', async () => {
    const fixture = await createFixture(createRow({ description: '<p>已有描述</p>' }));
    const component = fixture.componentInstance;

    component.onEdit();
    component.onCloseRequest();

    expect(component.showUnsavedConfirm()).toBe(false);
    expect(closedCount).toBe(1);
  });

  it('真正修改描述后点「放弃修改」仍应弹出未保存提示', async () => {
    const fixture = await createFixture(createRow({ description: '' }));
    const component = fixture.componentInstance;

    component.onEdit();
    component.description.set('<p>新的描述</p>');
    component.onCancel();

    expect(component.showUnsavedConfirm()).toBe(true);
    expect(component.isEditing()).toBe(true);
  });
});
