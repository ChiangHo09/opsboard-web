import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RegionCascaderComponent, type Region } from './region-cascader.component';

const REGIONS: Region[] = [
  { code: '120000', name: '天津市', parentCode: '', regionLevel: 1 },
  { code: '120100', name: '天津市市辖区', parentCode: '120000', regionLevel: 2 },
  { code: '120101', name: '和平区', parentCode: '120100', regionLevel: 3 },
];

describe('RegionCascaderComponent', () => {
  let fixture: ComponentFixture<RegionCascaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegionCascaderComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(RegionCascaderComponent);
    fixture.componentRef.setInput('regions', REGIONS);
    fixture.detectChanges();
  });

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('不给 .clr-input 叠加冗余下边框，仅保留 Clarity .clr-input-group 原生下边框', () => {
    const inputs = Array.from(root().querySelectorAll<HTMLInputElement>('.cascader-field .clr-input'));
    expect(inputs.length).toBe(3);
    for (const input of inputs) {
      expect(getComputedStyle(input).borderBottomWidth).not.toBe('1px');
    }
  });

  it('选中省市区后渲染 cds-icon[shape="times"][size="16"] 清除按钮，定位与 SearchableCombobox 对齐', () => {
    fixture.componentRef.setInput('provinceId', '120000');
    fixture.componentRef.setInput('cityId', '120100');
    fixture.componentRef.setInput('districtId', '120101');
    fixture.detectChanges();

    const clearButtons = Array.from(root().querySelectorAll<HTMLButtonElement>('.search-clear'));
    expect(clearButtons.length).toBe(3);
    for (const btn of clearButtons) {
      const icon = btn.querySelector('cds-icon');
      expect(icon).not.toBeNull();
      expect(icon!.getAttribute('shape')).toBe('times');
      expect(icon!.getAttribute('size')).toBe('16');
      const cs = getComputedStyle(btn);
      expect(cs.bottom).toBe('2px');
      expect(cs.right).toBe('6px');
      expect(cs.padding).toBe('2px');
      expect(cs.display).toBe('flex');
    }
  });

  it('mousedown 点击清除按钮触发对应层级清除并级联清空下级', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.regionChange, 'emit');
    fixture.componentInstance.selectProvince(REGIONS[0]);
    fixture.detectChanges();
    expect(root().querySelectorAll('.search-clear').length).toBe(1);

    const provinceClear = root().querySelector('.search-clear') as HTMLButtonElement;
    const evt = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    provinceClear.dispatchEvent(evt);
    fixture.detectChanges();

    expect(evt.defaultPrevented).toBe(true);
    expect(emitSpy).toHaveBeenLastCalledWith({ provinceId: '', cityId: '', districtId: '' });
    expect(root().querySelectorAll('.search-clear').length).toBe(0);
  });
});
