import { TestBed } from '@angular/core/testing';
import { MaintenanceDetailContentComponent } from './maintenance-detail-content.component';
import { MaintenanceApiService, MaintenanceRow } from './maintenance-api.service';
import { SysCodeApiService } from '../settings/sys-code-api.service';
import { CustomersApiService } from '../customers/customers-api.service';
import { ServersApiService } from '../servers/servers-api.service';
import { ProjectsApiService } from '../projects/projects-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';

const TYPE_OPTIONS = [{ codeValue: '巡检', codeLabel: '巡检' }];
const STATUS_OPTIONS = [{ codeValue: '挂起', codeLabel: '挂起' }];

function createRow(overrides: Partial<MaintenanceRow> = {}): MaintenanceRow {
  return {
    id: '1',
    taskName: '任务A',
    type: '巡检',
    status: '挂起',
    publicationTime: '2026/09/20 10:00:00',
    taskDetail: '<p>详情</p>',
    backupStartDate: '2026/09/20',
    backupEndDate: '2026/09/21',
    backupPath: '/data',
    targets: [],
    version: 1,
    ...overrides,
  } as MaintenanceRow;
}

describe('MaintenanceDetailContentComponent 脏检查与关闭行为', () => {
  let closedCount: number;
  let savedCount: number;

  beforeEach(async () => {
    closedCount = 0;
    savedCount = 0;
    await TestBed.configureTestingModule({
      imports: [MaintenanceDetailContentComponent],
      providers: [
        { provide: MaintenanceApiService, useValue: { create: () => Promise.resolve({}), update: () => Promise.resolve({}) } },
        { provide: SysCodeApiService, useValue: {
          getByType: (type: string) => Promise.resolve(type === 'maintenance_type' ? TYPE_OPTIONS : STATUS_OPTIONS),
          getDistinctTypes: () => Promise.resolve([]),
        } },
        { provide: CustomersApiService, useValue: {
          fetchRegions: () => Promise.resolve([]),
          fetchAll: () => Promise.resolve({ data: [], total: 0 }),
        } },
        { provide: ServersApiService, useValue: { fetchAll: () => Promise.resolve({ data: [], total: 0 }) } },
        { provide: ProjectsApiService, useValue: { fetchAll: () => Promise.resolve({ data: [], total: 0 }) } },
        { provide: AuthService, useValue: { hasPermission: () => true } },
        { provide: NotificationService, useValue: { warning: () => void 0, success: () => void 0, error: () => void 0 } },
      ],
    })
      .overrideComponent(MaintenanceDetailContentComponent, { set: { template: '' } })
      .compileComponents();
  });

  async function createFixture(row: MaintenanceRow | null) {
    const fixture = TestBed.createComponent(MaintenanceDetailContentComponent);
    fixture.componentInstance.closed.subscribe(() => closedCount++);
    fixture.componentInstance.saved.subscribe(() => savedCount++);
    fixture.componentRef.setInput('item', row);
    await fixture.whenStable();
    return fixture;
  }

  it('已有记录编辑态打开后未做任何修改，点「放弃修改」应退回只读且不弹提示（type/status 为空时也不误报）', async () => {
    const fixture = await createFixture(createRow({ type: '', status: '' }));
    const component = fixture.componentInstance;

    expect(component.isEditing()).toBe(false);
    component.onEdit();
    expect(component.isEditing()).toBe(true);

    component.onCancel();

    expect(component.showUnsavedConfirm()).toBe(false);
    expect(component.isEditing()).toBe(false);
    expect(closedCount).toBe(0);
  });

  it('编辑态修改内容后点「放弃修改」应弹出未保存提示', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.onEdit();
    component.taskName.set('任务A-已修改');
    component.onCancel();

    expect(component.showUnsavedConfirm()).toBe(true);
    expect(component.isEditing()).toBe(true);
  });

  it('「放弃修改」确认放弃后退回只读，不关闭详情页', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.onEdit();
    component.taskName.set('任务A-已修改');
    component.onCancel();
    component.confirmDiscard();

    expect(component.showUnsavedConfirm()).toBe(false);
    expect(component.isEditing()).toBe(false);
    expect(closedCount).toBe(0);
  });

  it('编辑态未修改时点 X（onCloseRequest）应直接关闭详情页', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.onEdit();
    component.onCloseRequest();

    expect(component.showUnsavedConfirm()).toBe(false);
    expect(closedCount).toBe(1);
  });

  it('编辑态有修改时点 X 应先弹提示，确认放弃后关闭详情页', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.onEdit();
    component.taskName.set('任务A-已修改');
    component.onCloseRequest();

    expect(component.showUnsavedConfirm()).toBe(true);
    expect(closedCount).toBe(0);

    component.confirmDiscard();

    expect(closedCount).toBe(1);
  });

  it('X 弹提示后选择继续编辑，再点「放弃修改」应只退回只读（不残留关闭意图）', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.onEdit();
    component.taskName.set('任务A-已修改');
    component.onCloseRequest();
    component.showUnsavedConfirm.set(false);
    component.onCancel();
    component.confirmDiscard();

    expect(component.isEditing()).toBe(false);
    expect(closedCount).toBe(0);
  });

  it('新建态未填写内容时点「放弃修改」直接关闭，不弹提示', async () => {
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    expect(component.isEditing()).toBe(true);

    component.onCancel();

    expect(component.showUnsavedConfirm()).toBe(false);
    expect(closedCount).toBe(1);
  });

  it('X 关闭详情页不触发保存', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.onEdit();
    component.onCloseRequest();

    expect(savedCount).toBe(0);
  });

  it('新建态发布日期默认填充当天', async () => {
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    const today = new Date();
    const expected = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    expect(component.publicationTime()).toBe(expected);
  });

  it('编辑态发布日期保留原值，不被当天覆盖', async () => {
    const fixture = await createFixture(createRow({ publicationTime: '2026/09/20 10:00:00' }));
    const component = fixture.componentInstance;

    expect(component.publicationTime()).toBe('2026/09/20 10:00:00');
  });

  it('保存校验通过后直接提交，无需二次确认', async () => {
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;
    const api = TestBed.inject(MaintenanceApiService);
    const createSpy = vi.spyOn(api, 'create').mockResolvedValue({ id: '9' } as MaintenanceRow);

    component.taskName.set('新任务');
    component.type.set('巡检');
    component.targetGroups.set([
      {
        _key: 1,
        provinceId: 'p1',
        cityId: 'c1',
        districtId: 'd1',
        regionCode: 'p1/c1/d1',
        customerId: '1',
        customerName: '客户A',
        regionName: '区域',
        serverIds: [1],
        projectIds: [],
      },
    ] as never);

    component.onSave();
    await fixture.whenStable();

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(savedCount).toBe(1);
  });
});
