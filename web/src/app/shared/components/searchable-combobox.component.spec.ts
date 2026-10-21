import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchableComboboxComponent } from './searchable-combobox.component';

type Item = { id: string; name: string; ip?: string; disabled?: boolean };

const ITEMS: Item[] = [
  { id: '1', name: '客户A', ip: '10.0.0.1' },
  { id: '2', name: '客户B', ip: '10.0.0.2' },
  { id: '3', name: '其他', ip: '192.168.1.1' },
];

describe('SearchableComboboxComponent', () => {
  let fixture: ComponentFixture<SearchableComboboxComponent>;
  let component: SearchableComboboxComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchableComboboxComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchableComboboxComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('items', ITEMS);
    fixture.componentRef.setInput('labelKey', 'name');
    fixture.componentRef.setInput('valueKey', 'id');
    fixture.detectChanges();
  });

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => root().querySelector('.combobox-wrapper input')!;
  const options = (): HTMLElement[] => Array.from(root().querySelectorAll('.combobox-option'));

  const openDropdown = (): void => {
    input().dispatchEvent(new Event('focus'));
    fixture.detectChanges();
  };

  const type = (text: string): void => {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const clickOption = (index: number): void => {
    options()[index].dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    );
    fixture.detectChanges();
  };

  it('打开下拉时渲染全部候选项（label/value 经类型守卫读取）', () => {
    openDropdown();
    expect(options().length).toBe(ITEMS.length);
    expect(options()[0].textContent).toContain('客户A');
  });

  it('按 label 关键词过滤候选项', () => {
    openDropdown();
    type('b');
    expect(options().length).toBe(1);
    expect(options()[0].textContent).toContain('客户B');
  });

  it('按 secondaryKey 关键词过滤候选项', () => {
    fixture.componentRef.setInput('secondaryKey', 'ip');
    openDropdown();
    type('192');
    expect(options().length).toBe(1);
    expect(options()[0].textContent).toContain('其他');
  });

  it('无匹配项时显示 emptyText', () => {
    openDropdown();
    type('zzz');
    expect(options().length).toBe(0);
    expect(root().querySelector('.combobox-empty')!.textContent).toContain('无匹配结果');
  });

  it('单选：选择候选项发 string 值、回填显示文本并关闭下拉', () => {
    const emitSpy = vi.spyOn(component.valueChange, 'emit');
    openDropdown();
    clickOption(1);

    expect(emitSpy).toHaveBeenCalledWith('2');
    expect(root().querySelector('.app-dropdown-menu')).toBeNull();

    // 模拟父组件回填 value（组件为受控模式，显示文本由 value 同步）
    fixture.componentRef.setInput('value', '2');
    fixture.detectChanges();
    expect(input().value).toBe('客户B');
  });

  it('外部 value 变化时（下拉关闭态）同步显示其 label', () => {
    fixture.componentRef.setInput('value', '1');
    fixture.detectChanges();
    expect(input().value).toBe('客户A');
  });

  it('多选：点击候选项切换 values，已选项带 selected 类', () => {
    fixture.componentRef.setInput('multiSelect', true);
    const emitSpy = vi.spyOn(component.valuesChange, 'emit');
    openDropdown();

    clickOption(0);
    expect(emitSpy).toHaveBeenLastCalledWith(['1']);
    // 模拟父组件回填 values 后，选中态与勾选图标由 values 驱动
    fixture.componentRef.setInput('values', ['1']);
    fixture.detectChanges();
    expect(options()[0].classList.contains('selected')).toBe(true);
    // 多选保持下拉打开
    expect(root().querySelector('.app-dropdown-menu')).not.toBeNull();

    clickOption(1);
    expect(emitSpy).toHaveBeenLastCalledWith(['1', '2']);
    fixture.componentRef.setInput('values', ['1', '2']);

    // 再次点击已选项 → 取消选中
    clickOption(0);
    expect(emitSpy).toHaveBeenLastCalledWith(['2']);
  });

  it('多选：点击候选项后立即回填显示文本，无需失焦', () => {
    fixture.componentRef.setInput('multiSelect', true);
    openDropdown();

    clickOption(0);
    fixture.componentRef.setInput('values', ['1']);
    fixture.detectChanges();
    expect(input().value).toBe('客户A');

    clickOption(1);
    expect(input().value).toBe('客户A, 客户B');
    // 多选保持下拉打开
    expect(root().querySelector('.app-dropdown-menu')).not.toBeNull();
  });

  it('多选（服务器字段 round-trip）：搜索后点击，父组件经 Number/String 转换回填 values 时仍立即回填', async () => {
    fixture.componentRef.setInput('multiSelect', true);
    const emitSpy = vi.spyOn(component.valuesChange, 'emit');
    openDropdown();
    type('a');
    clickOption(0);

    // 模拟父组件 onServerSelect: serverIds = values.map(Number)，模板 stringifyIds 回传
    const emitted = emitSpy.mock.lastCall![0] as string[];
    fixture.componentRef.setInput('values', emitted.map(Number).map(String));
    fixture.detectChanges();

    expect(input().value).toBe('客户A');
    // 下拉保持打开且仍显示过滤结果
    expect(root().querySelector('.app-dropdown-menu')).not.toBeNull();

    // 模拟失焦恢复路径做对照
    input().dispatchEvent(new Event('blur'));
    await new Promise((resolve) => setTimeout(resolve, 220));
    fixture.detectChanges();
    expect(input().value).toBe('客户A');
  });

  it('清除后输入框重新获得焦点，可直接键入继续搜索', () => {
    fixture.componentRef.setInput('value', '1');
    fixture.detectChanges();
    const focusSpy = vi.spyOn(input(), 'focus');

    const clear = root().querySelector('.combobox-clear') as HTMLElement;
    clear.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    fixture.componentRef.setInput('value', null);
    fixture.detectChanges();

    expect(focusSpy).toHaveBeenCalled();

    type('b');
    expect(options().length).toBe(1);
    expect(options()[0].textContent).toContain('客户B');
  });

  it('有选中值时显示清除按钮，点击后发 null 并清空', () => {
    fixture.componentRef.setInput('value', '1');
    fixture.detectChanges();
    const emitSpy = vi.spyOn(component.valueChange, 'emit');

    const clear = root().querySelector('.combobox-clear') as HTMLElement;
    expect(clear).not.toBeNull();

    clear.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(emitSpy).toHaveBeenCalledWith(null);

    // 模拟父组件回填 value=null 后清除按钮消失
    fixture.componentRef.setInput('value', null);
    fixture.detectChanges();
    expect(root().querySelector('.combobox-clear')).toBeNull();
    expect(input().value).toBe('');
  });

  it('单选：点击清除按钮后下拉立即打开并展示候选列表（无需先键入字符）', () => {
    fixture.componentRef.setInput('value', '1');
    fixture.detectChanges();

    const clear = root().querySelector('.combobox-clear') as HTMLElement;
    clear.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(component.dropdownOpen()).toBe(true);
    expect(root().querySelector('.app-dropdown-menu')).not.toBeNull();
    expect(options().length).toBe(ITEMS.length);
  });

  it('失焦后延迟关闭下拉并恢复显示文本', async () => {
    fixture.componentRef.setInput('value', '1');
    fixture.detectChanges();

    openDropdown();
    type('b');
    expect(root().querySelector('.app-dropdown-menu')).not.toBeNull();

    input().dispatchEvent(new Event('blur'));
    // onBlur 内 150ms 延迟关闭
    await new Promise((resolve) => setTimeout(resolve, 220));
    fixture.detectChanges();

    expect(root().querySelector('.app-dropdown-menu')).toBeNull();
    expect(input().value).toBe('客户A');
  });

  it('disabled 时不渲染清除按钮与下拉', () => {
    fixture.componentRef.setInput('value', '1');
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    openDropdown();
    expect(root().querySelector('.combobox-clear')).toBeNull();
    expect(root().querySelector('.app-dropdown-menu')).toBeNull();
  });
});
