import { TestBed } from '@angular/core/testing';
import { SysCodeDetailContentComponent } from './sys-code-detail-content.component';
import { SysCodeApiService, SysCodeRow } from '../sys-code-api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/notify/notification.service';

function createRow(overrides: Partial<SysCodeRow> = {}): SysCodeRow {
  return {
    id: 1,
    codeType: 'ORDER',
    codeTypeName: '订单',
    codeLabel: '订单类型',
    codeValue: 'order_type',
    sort: 3,
    cssClass: '',
    listClass: '',
    status: '1',
    remark: '备注A',
    createdAt: '',
    updatedAt: '',
    version: 1,
    ...overrides,
  };
}

function adaptedCreateResult(id: number): SysCodeRow {
  return {
    id,
    codeType: '',
    codeTypeName: '',
    codeLabel: '',
    codeValue: '',
    sort: 0,
    cssClass: '',
    listClass: '',
    status: '0',
    remark: '',
    createdAt: '',
    updatedAt: '',
  };
}

describe('SysCodeDetailContentComponent', () => {
  let distinctTypes: string[];
  let maxSort: number;
  let maxSortCalls: string[];
  let createCalls: Partial<SysCodeRow>[];
  let updateCalls: Partial<SysCodeRow>[];
  let savedCount: number;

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
    distinctTypes = [];
    maxSort = 0;
    maxSortCalls = [];
    createCalls = [];
    updateCalls = [];
    savedCount = 0;

    await TestBed.configureTestingModule({
      imports: [SysCodeDetailContentComponent],
      providers: [
        {
          provide: SysCodeApiService,
          useValue: {
            getDistinctTypes: () => Promise.resolve(distinctTypes),
            getMaxSort: (codeType: string) => {
              maxSortCalls.push(codeType);
              return Promise.resolve(maxSort);
            },
            create: (data: Partial<SysCodeRow>) => {
              createCalls.push(data);
              return Promise.resolve(adaptedCreateResult(7));
            },
            update: (id: number, data: Partial<SysCodeRow>) => {
              updateCalls.push(data);
              return Promise.resolve({ version: 5 });
            },
          },
        },
        { provide: AuthService, useValue: { hasPermission: () => true } },
        {
          provide: NotificationService,
          useValue: { info: () => void 0, success: () => void 0, warning: () => void 0, error: () => void 0 },
        },
      ],
    }).compileComponents();
  });

  async function createFixture(row: SysCodeRow | null) {
    const fixture = TestBed.createComponent(SysCodeDetailContentComponent);
    fixture.componentInstance.saved.subscribe(() => savedCount++);
    fixture.componentRef.setInput('item', row);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('已有记录回填各字段且进入只读态', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    expect(component.isEditing()).toBe(false);

    const inputs = fixture.nativeElement.querySelectorAll('app-detail-input input') as NodeListOf<HTMLInputElement>;
    expect(inputs.length).toBe(5);
    expect(inputs[0].value).toBe('ORDER');
    expect(inputs[1].value).toBe('订单');
    expect(inputs[2].value).toBe('订单类型');
    expect(inputs[3].value).toBe('order_type');
    expect(inputs[4].value).toBe('3');
    inputs.forEach((input) => expect(input.disabled).toBe(true));

    expect(component.status()).toBe('1');
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.value).toBe('备注A');
    expect(textarea.disabled).toBe(true);
  });

  it('新建时表单为空且处于编辑态', async () => {
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    expect(component.isEditing()).toBe(true);

    const inputs = fixture.nativeElement.querySelectorAll('app-detail-input input') as NodeListOf<HTMLInputElement>;
    expect(inputs[0].value).toBe('');
    expect(inputs[1].value).toBe('');
    expect(inputs[2].value).toBe('');
    expect(inputs[3].value).toBe('');
    inputs.forEach((input) => expect(input.disabled).toBe(false));

    expect(component.sort()).toBe(0);
    expect(component.version()).toBeUndefined();
  });

  it('改变代码类别输入后 filteredTypes 只保留匹配项', async () => {
    distinctTypes = ['ORDER', 'USER', 'DEVICE'];
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    expect(component.filteredTypes()).toEqual(['ORDER', 'USER', 'DEVICE']);

    const codeTypeInput = fixture.nativeElement.querySelector('app-detail-input input') as HTMLInputElement;
    codeTypeInput.value = 'us';
    codeTypeInput.dispatchEvent(new Event('input'));

    expect(component.codeType()).toBe('us');
    expect(component.filteredTypes()).toEqual(['USER']);
  });

  it('选择类别建议后 sort 取 getMaxSort 返回值 + 1', async () => {
    distinctTypes = ['ORDER', 'USER'];
    maxSort = 3;
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    const buttons = fixture.nativeElement.querySelectorAll('.type-suggestions button') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(2);
    buttons[0].click();
    await fixture.whenStable();

    expect(maxSortCalls).toEqual(['ORDER']);
    expect(component.codeType()).toBe('ORDER');
    expect(component.sort()).toBe(4);
  });

  it('更新保存后回写新版本号且退出编辑态', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    component.onEdit();
    component.codeLabel.set('订单类型-已修改');
    component.onSave();
    await fixture.whenStable();

    expect(savedCount).toBe(1);
    expect(updateCalls.length).toBe(1);
    expect(updateCalls[0].version).toBe(1);
    expect(component.isEditing()).toBe(false);
    expect(component.version()).toBe(5);
    expect(component.codeLabel()).toBe('订单类型-已修改');

    component.onSave();
    await fixture.whenStable();

    expect(updateCalls.length).toBe(2);
    expect(updateCalls[1].version).toBe(5);
  });

  it('创建保存后合并返回 id 与本地表单值，不清空表单', async () => {
    const fixture = await createFixture(null);
    const component = fixture.componentInstance;

    component.codeType.set('ORDER');
    component.codeTypeName.set('订单');
    component.codeLabel.set('订单类型');
    component.codeValue.set('order_type');
    component.onSave();
    await fixture.whenStable();

    expect(savedCount).toBe(1);
    expect(createCalls.length).toBe(1);
    expect(component.isEditing()).toBe(false);
    expect(component.source()?.id).toBe(7);
    expect(component.codeType()).toBe('ORDER');
    expect(component.codeTypeName()).toBe('订单');
    expect(component.codeLabel()).toBe('订单类型');
    expect(component.codeValue()).toBe('order_type');
    expect(component.status()).toBe('1');
  });
});
