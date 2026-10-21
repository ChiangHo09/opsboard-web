import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MaintenanceDetailContentComponent } from './maintenance-detail-content.component';
import { MaintenanceApiService, MaintenanceRow } from './maintenance-api.service';
import { SysCodeApiService } from '../settings/sys-code-api.service';
import { CustomersApiService } from '../customers/customers-api.service';
import { ServersApiService } from '../servers/servers-api.service';
import { ProjectsApiService } from '../projects/projects-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';
import { TicketApiService } from '../tickets/ticket-api.service';
import { TicketPrintHostComponent } from '../tickets/print/ticket-print-host.component';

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

function testDoubleProviders() {
  return [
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
    { provide: TicketApiService, useValue: { fetchById: () => Promise.resolve({}) } },
  ];
}

describe('MaintenanceDetailContentComponent 脏检查与关闭行为', () => {
  let closedCount: number;
  let savedCount: number;

  beforeEach(async () => {
    closedCount = 0;
    savedCount = 0;
    await TestBed.configureTestingModule({
      imports: [MaintenanceDetailContentComponent],
      providers: testDoubleProviders(),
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

describe('MaintenanceDetailContentComponent 新建保存后打印工单', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaintenanceDetailContentComponent],
      providers: testDoubleProviders(),
    })
      .overrideComponent(MaintenanceDetailContentComponent, {
        set: { template: '<app-ticket-print-host />' },
      })
      .compileComponents();
  });

  it('新建记录保存后点「打印工单」应使用后端返回的新 ID', async () => {
    const fixture = TestBed.createComponent(MaintenanceDetailContentComponent);
    fixture.componentRef.setInput('item', null);
    await fixture.whenStable();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const api = TestBed.inject(MaintenanceApiService);
    vi.spyOn(api, 'create').mockResolvedValue({ id: '9' } as MaintenanceRow);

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
    fixture.detectChanges();

    expect(component.isEditing()).toBe(false);
    expect(component.isNew()).toBe(false);

    const printHost = fixture.debugElement.query(By.directive(TicketPrintHostComponent))
      .componentInstance as TicketPrintHostComponent;
    expect(printHost).toBe(component.printHost());
    const printSpy = vi.spyOn(printHost, 'print').mockResolvedValue();

    component.onPrintTicket();
    await fixture.whenStable();

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(printSpy).toHaveBeenCalledWith('M9');
  });
});

describe('MaintenanceDetailContentComponent 巡检服务器多选搜索回填（真实绑定链路）', () => {
  beforeEach(async () => {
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
          fetchAll: () => Promise.resolve({ data: [{ id: '1', customerName: '客户A', regionCode: '' }], total: 1 }),
        } },
        { provide: ServersApiService, useValue: {
          fetchAll: () => Promise.resolve({
            data: [{ id: '5', customerId: '1', serverName: 'Web-01', ip: '10.0.0.5', role: '', note: '', status: '', createdAt: '', updatedAt: '', customerName: '客户A' }],
            total: 1,
          }),
        } },
        { provide: ProjectsApiService, useValue: { fetchAll: () => Promise.resolve({ data: [], total: 0 }) } },
        { provide: AuthService, useValue: { hasPermission: () => true } },
        { provide: NotificationService, useValue: { warning: () => void 0, success: () => void 0, error: () => void 0 } },
        { provide: TicketApiService, useValue: { fetchById: () => Promise.resolve({}) } },
      ],
    })
      .overrideComponent(MaintenanceDetailContentComponent, {
        set: {
          template: `
            @for (group of targetGroups(); track group._key; let idx = $index) {
              <app-searchable-combobox
                [items]="getServersForGroup(group)"
                [values]="stringifyIds(group.serverIds)"
                (valuesChange)="onServerSelect(idx, $event)"
                labelKey="serverName"
                valueKey="id"
                [secondaryKey]="'ip'"
                [iconShape]="'rack-server'"
                label="服务器"
                [required]="true"
                [disabled]="!isEditing() || !group.customerId"
                [placeholder]="!isEditing() ? '' : (!group.customerId ? '请先选择客户' : '搜索服务器')"
                [multiSelect]="true"
                emptyText="该客户下无服务器"
              />
            }
          `,
        },
      })
      .compileComponents();
  });

  async function setupNewInspection(): Promise<ComponentFixture<MaintenanceDetailContentComponent>> {
    const fixture = TestBed.createComponent(MaintenanceDetailContentComponent);
    fixture.componentRef.setInput('item', null);
    await fixture.whenStable();

    const component = fixture.componentInstance;
    component.type.set('巡检');
    component.targetGroups.set([
      {
        _key: 0,
        provinceId: '',
        cityId: '',
        districtId: '',
        regionCode: '',
        customerId: '1',
        customerName: '客户A',
        regionName: '',
        serverIds: [],
        projectIds: [],
      },
    ]);
    fixture.detectChanges();
    return fixture;
  }

  function comboboxInput(fixture: ComponentFixture<MaintenanceDetailContentComponent>): HTMLInputElement {
    return (fixture.nativeElement as HTMLElement).querySelector('.combobox-wrapper input')!;
  }

  function comboboxOptions(fixture: ComponentFixture<MaintenanceDetailContentComponent>): HTMLElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.combobox-option'));
  }

  it('巡检：搜索后点击服务器搜索结果，文本框应立即回填服务器名（无需失焦）', async () => {
    const fixture = await setupNewInspection();
    const inputEl = comboboxInput(fixture);
    expect(inputEl).toBeTruthy();

    // 真实聚焦触发 onFocus（jsdom 的 focus() 会派发 focus 事件）
    inputEl.focus();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.app-dropdown-menu')).not.toBeNull();

    // 输入搜索词
    inputEl.value = 'Web';
    inputEl.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(comboboxOptions(fixture).length).toBe(1);

    // 点击搜索结果（mousedown，组件内 preventDefault 阻止失焦）
    comboboxOptions(fixture)[0].dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    );
    fixture.detectChanges();

    // 预期失败点：点击后 input.value 应立即为所选服务器名
    expect(inputEl.value).toBe('Web-01');
    expect(fixture.componentInstance.targetGroups()[0].serverIds).toEqual([5]);
  });

  it('巡检：点击后立即失焦（模拟 preventDefault 未拦住焦点的真实浏览器时序），文本框仍应显示所选服务器', async () => {
    const fixture = await setupNewInspection();
    const inputEl = comboboxInput(fixture);

    inputEl.focus();
    inputEl.dispatchEvent(new Event('focus'));
    fixture.detectChanges();

    inputEl.value = 'Web';
    inputEl.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    comboboxOptions(fixture)[0].dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    );
    // 模拟真实浏览器焦点被抢走时的 blur
    inputEl.dispatchEvent(new Event('blur'));
    inputEl.blur();
    fixture.detectChanges();
    expect(inputEl.value).toBe('Web-01');

    // 等 onBlur 的 150ms 定时器执行完，恢复路径也不应改变结果
    await new Promise((resolve) => setTimeout(resolve, 220));
    fixture.detectChanges();
    expect(inputEl.value).toBe('Web-01');
  });
});

describe('MaintenanceDetailContentComponent 编辑清除客户后恢复全量候选', () => {
  const REGIONS = [
    { regionCode: 'p1', regionName: '广东省', parentCode: '', regionLevel: 1 },
    { regionCode: 'p1/c1', regionName: '深圳市', parentCode: 'p1', regionLevel: 2 },
    { regionCode: 'p1/c1/d1', regionName: '南山区', parentCode: 'p1/c1', regionLevel: 3 },
    { regionCode: 'p2', regionName: '浙江省', parentCode: '', regionLevel: 1 },
    { regionCode: 'p2/c2', regionName: '杭州市', parentCode: 'p2', regionLevel: 2 },
    { regionCode: 'p2/c2/d2', regionName: '西湖区', parentCode: 'p2/c2', regionLevel: 3 },
  ];
  const CUSTOMERS = [
    { id: '1', customerName: '广东客户', contactPerson: '', contactPhone: '', note: '', createdAt: '', regionCode: 'p1/c1/d1', regionName: '广东省 深圳市 南山区' },
    { id: '2', customerName: '浙江客户', contactPerson: '', contactPhone: '', note: '', createdAt: '', regionCode: 'p2/c2/d2', regionName: '浙江省 杭州市 西湖区' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaintenanceDetailContentComponent],
      providers: [
        { provide: MaintenanceApiService, useValue: { create: () => Promise.resolve({}), update: () => Promise.resolve({}) } },
        { provide: SysCodeApiService, useValue: {
          getByType: (type: string) => Promise.resolve(type === 'maintenance_type' ? TYPE_OPTIONS : STATUS_OPTIONS),
          getDistinctTypes: () => Promise.resolve([]),
        } },
        { provide: CustomersApiService, useValue: {
          fetchRegions: () => Promise.resolve(REGIONS),
          fetchAll: () => Promise.resolve({ data: CUSTOMERS, total: CUSTOMERS.length }),
        } },
        { provide: ServersApiService, useValue: { fetchAll: () => Promise.resolve({ data: [], total: 0 }) } },
        { provide: ProjectsApiService, useValue: { fetchAll: () => Promise.resolve({ data: [], total: 0 }) } },
        { provide: AuthService, useValue: { hasPermission: () => true } },
        { provide: NotificationService, useValue: { warning: () => void 0, success: () => void 0, error: () => void 0 } },
        { provide: TicketApiService, useValue: { fetchById: () => Promise.resolve({}) } },
      ],
    })
      .overrideComponent(MaintenanceDetailContentComponent, { set: { template: '' } })
      .compileComponents();
  });

  async function createEditingFixture(): Promise<ComponentFixture<MaintenanceDetailContentComponent>> {
    const fixture = TestBed.createComponent(MaintenanceDetailContentComponent);
    fixture.componentRef.setInput('item', createRow({
      targets: [{ targetType: 'CUSTOMER', targetId: '1', targetName: '广东客户' }],
    }));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('编辑态清除客户后应清空地区字段并恢复全量候选（可搜到其他地区客户）', async () => {
    const fixture = await createEditingFixture();
    const component = fixture.componentInstance;

    // 前置：编辑模式组已按原客户地区回填，候选被限定在原地区
    expect(component.targetGroups()[0].customerId).toBe('1');
    expect(component.targetGroups()[0].districtId).toBe('p1/c1/d1');
    expect(component.getCustomersForGroup(component.targetGroups()[0]).map(c => c.id)).toEqual(['1']);

    component.onCustomerSelect(0, null);
    fixture.detectChanges();

    const g = component.targetGroups()[0];
    expect(g.customerId).toBe('');
    expect(g.customerName).toBe('');
    expect(g.regionName).toBe('');
    expect(g.provinceId).toBe('');
    expect(g.cityId).toBe('');
    expect(g.districtId).toBe('');
    expect(g.regionCode).toBe('');
    expect(g.serverIds).toEqual([]);
    expect(g.projectIds).toEqual([]);

    // 清除后候选恢复全量，两个地区的客户均在列
    const candidates = component.getCustomersForGroup(component.targetGroups()[0]);
    expect(candidates.map(c => c.id)).toEqual(['1', '2']);
    // 模拟按关键字继续搜索：另一地区客户可被搜到
    expect(candidates.filter(c => c.customerName.includes('浙江')).map(c => c.id)).toEqual(['2']);
  });
});
