import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomSelectComponent } from './custom-select.component';

type Opt = { codeValue: string | number; codeLabel: string; disabled?: boolean };

const OPTIONS: Opt[] = [
  { codeValue: 'a', codeLabel: '甲' },
  { codeValue: 'b', codeLabel: '乙', disabled: true },
  { codeValue: 1, codeLabel: '丙' },
];

describe('CustomSelectComponent', () => {
  let fixture: ComponentFixture<CustomSelectComponent<Opt>>;
  let component: CustomSelectComponent<Opt>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomSelectComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomSelectComponent<Opt>);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('valueKey', 'codeValue');
    fixture.componentRef.setInput('labelKey', 'codeLabel');
    fixture.detectChanges();
  });

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;

  const openDropdown = (): void => {
    root().querySelector('.clr-select-wrapper')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true })
    );
    fixture.detectChanges();
  };

  const dropdownItems = (): HTMLElement[] =>
    Array.from(root().querySelectorAll('.app-dropdown-item'));

  it('无匹配值时显示占位文本', () => {
    expect(root().querySelector('select')!.textContent).toContain('请选择');
  });

  it('value 匹配选项时回显其 label（含 number/string 宽松匹配）', () => {
    fixture.componentRef.setInput('value', 'a');
    fixture.detectChanges();
    expect(root().querySelector('select')!.textContent).toContain('甲');

    // codeValue 为 number 1，value 为 string '1'：靠 == 宽松匹配保持既有行为
    fixture.componentRef.setInput('value', '1');
    fixture.detectChanges();
    expect(root().querySelector('select')!.textContent).toContain('丙');
  });

  it('点击触发器打开下拉并渲染选项（label 经类型守卫读取）', () => {
    fixture.componentRef.setInput('value', 'a');
    fixture.detectChanges();
    openDropdown();
    const items = dropdownItems();
    expect(items.length).toBe(OPTIONS.length);
    expect(items.map((el) => el.textContent?.trim())).toEqual(['甲', '乙', '丙']);
    // value 匹配项带 selected 类
    expect(items[0].classList.contains('selected')).toBe(true);
    expect(items[2].classList.contains('selected')).toBe(false);
  });

  it('disabled 选项带 disabled 类且点击不发事件', () => {
    const emitSpy = vi.spyOn(component.valueChange, 'emit');
    openDropdown();
    const items = dropdownItems();
    expect(items[1].classList.contains('disabled')).toBe(true);

    items[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(emitSpy).not.toHaveBeenCalled();
    // 下拉保持打开
    expect(root().querySelector('.app-dropdown-menu')).not.toBeNull();
  });

  it('选择可用选项：发 string 值并关闭下拉', () => {
    const emitSpy = vi.spyOn(component.valueChange, 'emit');
    openDropdown();

    dropdownItems()[2].dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    );
    fixture.detectChanges();

    // number codeValue 统一转 string 输出（API 契约为 string）
    expect(emitSpy).toHaveBeenCalledWith('1');
    expect(root().querySelector('.app-dropdown-menu')).toBeNull();
  });

  it('选项字段缺失时读取不抛错并回退空串', () => {
    fixture.componentRef.setInput('options', [{ unrelated: 1 } as unknown as Opt]);
    openDropdown();
    const items = dropdownItems();
    expect(items.length).toBe(1);
    expect(items[0].textContent?.trim()).toBe('');
    expect(root().querySelector('select')!.textContent).toContain('请选择');
  });

  it('选项为空时显示「无可选项」', () => {
    fixture.componentRef.setInput('options', []);
    openDropdown();
    expect(root().querySelector('.app-dropdown-item')!.textContent).toContain('无可选项');
  });

  it('disabled 组件点击不打开下拉', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    openDropdown();
    expect(root().querySelector('.app-dropdown-menu')).toBeNull();
  });

  it('document 点击关闭下拉（HostListener）', () => {
    openDropdown();
    expect(root().querySelector('.app-dropdown-menu')).not.toBeNull();

    document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(root().querySelector('.app-dropdown-menu')).toBeNull();
  });
});
