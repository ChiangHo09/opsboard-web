import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ClrAccordionPanel } from '@clr/angular/accordion';
import { ErrorLogDetailContentComponent } from './error-log-detail-content.component';
import { ErrorLogRow } from '../error-log-api.service';

function createRow(overrides: Partial<ErrorLogRow> = {}): ErrorLogRow {
  return {
    id: 'err-1',
    source: 'frontend',
    level: 'error',
    message: 'TypeError: x is not a function',
    stack: 'at foo (app.js:1:1)',
    url: 'http://localhost/app/tickets',
    apiPath: '/api/tickets',
    userId: 'u-1',
    userName: '张三',
    userAgent: 'Mozilla/5.0',
    ipAddress: '10.0.0.1',
    context: '{"status":500}',
    createdAt: '2026-01-02T03:04:05',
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

function readPanels(fixture: ComponentFixture<ErrorLogDetailContentComponent>): ClrAccordionPanel[] {
  return fixture.debugElement
    .queryAll(By.directive(ClrAccordionPanel))
    .map((de) => de.injector.get(ClrAccordionPanel));
}

describe('ErrorLogDetailContentComponent', () => {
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

  async function createFixture(row: ErrorLogRow) {
    const fixture = TestBed.createComponent(ErrorLogDetailContentComponent);
    fixture.componentRef.setInput('item', row);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('只读回显字段并做来源/级别中文映射，用户与空值兜底显示', async () => {
    const fixture = await createFixture(createRow());
    const fields = readFields(fixture.nativeElement);

    expect(fields.length).toBe(7);
    expect(fields[0]).toEqual({ label: '来源', value: '前端', disabled: true });
    expect(fields[1]).toEqual({ label: '级别', value: '错误', disabled: true });
    expect(fields[2]).toEqual({ label: '发生时间', value: '2026/01/02 03:04:05', disabled: true });
    expect(fields[3]).toEqual({ label: '用户', value: '张三', disabled: true });
    expect(fields[4]).toEqual({ label: 'IP 地址', value: '10.0.0.1', disabled: true });
    expect(fields[5]).toEqual({ label: '页面/接口', value: '/api/tickets', disabled: true });
    expect(fields[6]).toEqual({ label: 'User-Agent', value: 'Mozilla/5.0', disabled: true });

    const mapped = await createFixture(
      createRow({ source: 'backend', level: 'warning', userName: '', userId: 'u-2' })
    );
    const mappedFields = readFields(mapped.nativeElement);
    expect(mappedFields[0].value).toBe('后端');
    expect(mappedFields[1].value).toBe('警告');
    expect(mappedFields[3].value).toBe('u-2');

    const fallback = await createFixture(
      createRow({ source: 'other', level: 'other', userName: '', userId: '', apiPath: '', ipAddress: '' })
    );
    const fallbackFields = readFields(fallback.nativeElement);
    expect(fallbackFields[0].value).toBe('other');
    expect(fallbackFields[1].value).toBe('other');
    expect(fallbackFields[3].value).toBe('-');
    expect(fallbackFields[4].value).toBe('-');
    expect(fallbackFields[5].value).toBe('http://localhost/app/tickets');
  });

  it('footer 原始报文按钮切换全部折叠面板，label 随展开状态同步', async () => {
    const fixture = await createFixture(createRow());
    const component = fixture.componentInstance;

    const buttons = component.secondaryButtons();
    expect(buttons.length).toBe(1);
    expect(buttons[0].style).toBe('outline');
    expect(buttons[0].visible?.()).toBe(true);
    expect(buttons[0].label).toBe('查看原始报文');

    buttons[0].onClick();
    fixture.detectChanges();

    const panels = readPanels(fixture);
    expect(panels.length).toBe(3);
    expect(panels.every((p) => p.panelOpen)).toBe(true);
    expect(component.secondaryButtons()[0].label).toBe('收起原始报文');

    component.secondaryButtons()[0].onClick();
    fixture.detectChanges();
    expect(panels.every((p) => p.panelOpen)).toBe(false);
    expect(component.secondaryButtons()[0].label).toBe('查看原始报文');
  });

  it('Accordion 展开后展示错误消息、堆栈与上下文，面板事件回写信号', async () => {
    const fixture = await createFixture(
      createRow({ message: 'boom', stack: 'at foo', context: '{"a":1}' })
    );
    const component = fixture.componentInstance;

    component.toggleRaw();
    fixture.detectChanges();

    const pres = Array.from(
      fixture.nativeElement.querySelectorAll('pre.raw-json')
    ) as HTMLPreElement[];
    expect(pres.length).toBe(3);
    expect(pres[0].textContent).toContain('boom');
    expect(pres[1].textContent).toContain('at foo');
    expect(pres[2].textContent).toContain('"a": 1');

    const panels = readPanels(fixture);
    panels[2].panelOpenChange.emit(false);
    expect(component.showContext()).toBe(false);
    expect(component.showMessage()).toBe(true);
  });

  it('堆栈与上下文为空时不渲染对应面板，全部为空时按钮不可见', async () => {
    const fixture = await createFixture(createRow({ stack: '', context: '' }));
    expect(readPanels(fixture).length).toBe(1);

    const empty = await createFixture(createRow({ message: '', stack: '', context: '' }));
    expect(empty.componentInstance.secondaryButtons()[0].visible?.()).toBe(false);
    expect(readPanels(empty).length).toBe(0);
  });

  it('上下文为非法 JSON 时兜底展示原文且不抛错', async () => {
    const fixture = await createFixture(createRow({ context: '{invalid json' }));
    const component = fixture.componentInstance;

    expect(component.contextJson()).toBe('{invalid json');

    component.toggleRaw();
    fixture.detectChanges();
    const pres = Array.from(
      fixture.nativeElement.querySelectorAll('pre.raw-json')
    ) as HTMLPreElement[];
    expect(pres[pres.length - 1].textContent).toContain('{invalid json');
  });
});
