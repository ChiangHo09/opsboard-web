import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ClrAccordionPanel } from '@clr/angular/accordion';
import { AuditLogDetailContentComponent } from './audit-log-detail-content.component';
import { AuditLogRow } from '../audit-log-api.service';

function createRow(overrides: Partial<AuditLogRow> = {}): AuditLogRow {
  return {
    id: 'log-1',
    userId: 'u-1',
    action: 'USER_CREATE',
    details: '',
    createdAt: '2026-01-02T03:04:05',
    userName: '张三',
    ...overrides,
  };
}

interface FieldView {
  label: string;
  value: string;
  disabled: boolean;
}

function readFields(nativeElement: HTMLElement): FieldView[] {
  return Array.from(nativeElement.querySelectorAll('app-detail-input')).map((el) => {
    const input = el.querySelector('input') as HTMLInputElement;
    return {
      label: (el.querySelector('label')?.textContent ?? '').trim(),
      value: input.value,
      disabled: input.disabled,
    };
  });
}

function readSectionTitles(nativeElement: HTMLElement): string[] {
  return Array.from(nativeElement.querySelectorAll('.section-title') as NodeListOf<HTMLElement>).map(
    (el) => (el.textContent ?? '').trim()
  );
}

describe('AuditLogDetailContentComponent', () => {
  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideNoopAnimations()],
    });
  });

  async function createFixture(row: AuditLogRow) {
    const fixture = TestBed.createComponent(AuditLogDetailContentComponent);
    fixture.componentRef.setInput('item', row);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('基本信息只读回显操作用户、行为类别与操作时间，userName 为空时兜底显示', async () => {
    const fixture = await createFixture(createRow());
    const fields = readFields(fixture.nativeElement);

    expect(fields.length).toBe(3);
    expect(fields[0]).toEqual({ label: '操作用户', value: '张三', disabled: true });
    expect(fields[1]).toEqual({ label: '行为类别', value: 'USER_CREATE', disabled: true });
    expect(fields[2]).toEqual({ label: '操作时间', value: '2026/01/02 03:04:05', disabled: true });

    const fallback = await createFixture(createRow({ userName: '', userId: '' }));
    expect(readFields(fallback.nativeElement)[0].value).toBe('-');
  });

  it('业务参数与元数据按键值渲染中文 label 与取值，body 为空对象时不渲染 Body 分区', async () => {
    const details = JSON.stringify({
      body: { username: 'alice', password: 'p@ss' },
      ip_address: '10.0.0.1',
      method: 'POST',
    });
    const fixture = await createFixture(createRow({ details }));

    const map = new Map(readFields(fixture.nativeElement).map((f) => [f.label, f.value]));
    expect(map.get('用户名')).toBe('alice');
    expect(map.get('密码')).toBe('p@ss');
    expect(map.get('IP 地址')).toBe('10.0.0.1');
    expect(map.get('请求方法')).toBe('POST');
    expect(readSectionTitles(fixture.nativeElement)).toEqual(['业务参数 (Body)', '元数据']);

    const emptyBody = await createFixture(
      createRow({ details: JSON.stringify({ body: {}, ip_address: '10.0.0.1' }) })
    );
    expect(readSectionTitles(emptyBody.nativeElement)).toEqual(['元数据']);
  });

  it('details 非空时 footer 提供原始报文切换按钮，点击后 label 与 showRaw 同步切换', async () => {
    const fixture = await createFixture(createRow({ details: '{"a":1}' }));
    const component = fixture.componentInstance;

    const buttons = component.secondaryButtons();
    expect(buttons.length).toBe(1);
    expect(buttons[0].style).toBe('outline');
    expect(buttons[0].visible?.()).toBe(true);
    expect(buttons[0].label).toBe('查看原始报文');

    buttons[0].onClick();
    expect(component.showRaw()).toBe(true);
    expect(component.secondaryButtons()[0].label).toBe('收起原始报文');

    component.secondaryButtons()[0].onClick();
    expect(component.showRaw()).toBe(false);
    expect(component.secondaryButtons()[0].label).toBe('查看原始报文');
  });

  it('details 为空时按钮 visible 为 false', async () => {
    const fixture = await createFixture(createRow({ details: '' }));
    expect(fixture.componentInstance.secondaryButtons()[0].visible?.()).toBe(false);
  });

  it('showRaw 与 Accordion 展开联动，面板事件回写 showRaw', async () => {
    const details = JSON.stringify({ body: { username: 'alice' } });
    const fixture = await createFixture(createRow({ details }));
    const component = fixture.componentInstance;

    const panelDe = fixture.debugElement.query(By.directive(ClrAccordionPanel));
    const panel = panelDe.injector.get(ClrAccordionPanel);
    expect(panel.panelOpen).toBe(false);

    component.secondaryButtons()[0].onClick();
    fixture.detectChanges();

    expect(panel.panelOpen).toBe(true);
    const pre = fixture.nativeElement.querySelector('pre.raw-json') as HTMLPreElement;
    expect(pre.textContent).toContain('"username": "alice"');

    panel.panelOpenChange.emit(false);
    expect(component.showRaw()).toBe(false);
  });

  it('details 为非法 JSON 时 rawJson 返回原文且不抛错', async () => {
    const fixture = await createFixture(createRow({ details: '{invalid json' }));
    const component = fixture.componentInstance;

    expect(component.rawJson()).toBe('{invalid json');
    expect(component.parsedBodyKeys()).toEqual([]);
    expect(component.parsedMetadataKeys()).toEqual([]);
  });
});
