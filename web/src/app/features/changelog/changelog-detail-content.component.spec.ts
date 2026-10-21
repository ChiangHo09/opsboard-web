import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ChangelogDetailContentComponent } from './changelog-detail-content.component';
import { ChangelogApiService, ChangelogRow } from './changelog-api.service';
import { SysCodeApiService } from '../settings/sys-code-api.service';
import { CustomersApiService } from '../customers/customers-api.service';
import { ProjectsApiService } from '../projects/projects-api.service';
import { NotificationService } from '../../core/notify/notification.service';
import { TicketApiService } from '../tickets/ticket-api.service';
import { TicketPrintHostComponent } from '../tickets/print/ticket-print-host.component';

const TYPE_OPTIONS = [
  { codeValue: 'bugfix', codeLabel: '错误修复' },
  { codeValue: 'optimization', codeLabel: '功能优化' },
];
const STATUS_OPTIONS = [
  { codeValue: '完成', codeLabel: '完成' },
  { codeValue: '挂起', codeLabel: '挂起' },
];

function createRow(overrides: Partial<ChangelogRow> = {}): ChangelogRow {
  return {
    id: '1',
    customerId: '1',
    customerName: '客户A',
    projectId: '1',
    projectName: '项目A',
    updateType: 'bugfix',
    updateTypeName: '错误修复',
    status: '完成',
    statusName: '完成',
    updateTime: '2026/09/20 10:00:00',
    updateContent: '<p>内容</p>',
    version: 1,
    ...overrides,
  } as ChangelogRow;
}

describe('ChangelogDetailContentComponent 新建默认值', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangelogDetailContentComponent],
      providers: [
        { provide: ChangelogApiService, useValue: { create: () => Promise.resolve({}), update: () => Promise.resolve({}) } },
        { provide: SysCodeApiService, useValue: { getByType: (type: string) => Promise.resolve(type === 'changelog_type' ? TYPE_OPTIONS : STATUS_OPTIONS) } },
        { provide: CustomersApiService, useValue: {
          fetchRegions: () => Promise.resolve([]),
          fetchAll: () => Promise.resolve({ data: [], total: 0 }),
        } },
        { provide: ProjectsApiService, useValue: { fetchAll: () => Promise.resolve({ data: [], total: 0 }) } },
        { provide: NotificationService, useValue: { warning: () => void 0, success: () => void 0, error: () => void 0 } },
      ],
    })
      .overrideComponent(ChangelogDetailContentComponent, { set: { template: '' } })
      .compileComponents();
  });

  async function createFixture(row: ChangelogRow | null) {
    const fixture = TestBed.createComponent(ChangelogDetailContentComponent);
    fixture.componentRef.setInput('item', row);
    await fixture.whenStable();
    return fixture;
  }

  function today(): string {
    const d = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  it('新建时更新类型默认为字典 label「功能优化」、状态默认为「挂起」、发布时间默认为当天', async () => {
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    expect(component.updateType()).toBe('optimization');
    expect(component.status()).toBe('挂起');
    expect(component.updateTime()).toBe(today());
  });

  it('新建时字典无匹配项回退首项，不报错', async () => {
    TestBed.overrideProvider(SysCodeApiService, {
      useValue: {
        getByType: (type: string) =>
          Promise.resolve(
            type === 'changelog_type'
              ? [{ codeValue: 'bugfix', codeLabel: '错误修复' }]
              : [{ codeValue: 'done', codeLabel: '完成' }]
          ),
      },
    });
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    expect(component.updateType()).toBe('bugfix');
    expect(component.status()).toBe('done');
  });

  it('编辑已有记录时回填行数据，不被默认值覆盖', async () => {
    const fixture = await createFixture(createRow({ updateType: 'bugfix', status: '完成', updateTime: '2026/09/20 10:00:00' }));
    const component = fixture.componentInstance;

    expect(component.updateType()).toBe('bugfix');
    expect(component.status()).toBe('完成');
    expect(component.updateTime()).toBe('2026-09-20');
  });

  it('新建态未修改时点「放弃修改」直接关闭，不误报未保存（默认值计入基线）', async () => {
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    component.onCancel();

    expect(component.showUnsavedConfirm()).toBe(false);
  });
});

describe('ChangelogDetailContentComponent 新建保存后打印工单', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangelogDetailContentComponent],
      providers: [
        { provide: ChangelogApiService, useValue: { create: () => Promise.resolve({}), update: () => Promise.resolve({}) } },
        { provide: SysCodeApiService, useValue: { getByType: (type: string) => Promise.resolve(type === 'changelog_type' ? TYPE_OPTIONS : STATUS_OPTIONS) } },
        { provide: CustomersApiService, useValue: {
          fetchRegions: () => Promise.resolve([]),
          fetchAll: () => Promise.resolve({ data: [], total: 0 }),
        } },
        { provide: ProjectsApiService, useValue: { fetchAll: () => Promise.resolve({ data: [], total: 0 }) } },
        { provide: NotificationService, useValue: { warning: () => void 0, success: () => void 0, error: () => void 0 } },
        { provide: TicketApiService, useValue: { fetchById: () => Promise.resolve({}) } },
      ],
    })
      .overrideComponent(ChangelogDetailContentComponent, {
        set: { template: '<app-ticket-print-host />' },
      })
      .compileComponents();
  });

  it('新建记录保存后点「打印工单」应使用后端返回的新 ID', async () => {
    const fixture = TestBed.createComponent(ChangelogDetailContentComponent);
    fixture.componentRef.setInput('item', null);
    await fixture.whenStable();
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const api = TestBed.inject(ChangelogApiService);
    vi.spyOn(api, 'create').mockResolvedValue({ id: '9', version: 1 } as ChangelogRow);

    component.customerId.set('1');
    component.projectId.set('1');
    component.updateContent.set('<p>内容</p>');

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
    expect(printSpy).toHaveBeenCalledWith('C9');
  });
});
