import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JumpFilterBarComponent } from './jump-filter-bar.component';

describe('JumpFilterBarComponent', () => {
  let component: JumpFilterBarComponent;
  let fixture: ComponentFixture<JumpFilterBarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JumpFilterBarComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(JumpFilterBarComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not render when no filters', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.filter-bar')).toBeNull();
  });

  it('should render when jumpId is provided', () => {
    fixture.componentRef.setInput('jumpId', '12345');
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.filter-bar')).not.toBeNull();
    expect(compiled.textContent).toContain('记录 ID: 12345');
  });

  it('should render when dateRange is provided', () => {
    fixture.componentRef.setInput('dateRange', { start: '2024-01-01', end: '2024-01-31' });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.filter-bar')).not.toBeNull();
    expect(compiled.textContent).toContain('2024-01-01 至 2024-01-31');
  });

  it('should emit clearJumpId when chip is clicked', async () => {
    const spy = vi.spyOn(component.clearJumpId, 'emit');
    fixture.componentRef.setInput('jumpId', '12345');
    fixture.detectChanges();

    const chipClose = fixture.nativeElement.querySelector('.chip-close') as HTMLElement;
    chipClose.click();

    // 组件在收起动画（200ms）完成后才发 emit，等待其越过延迟再断言
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(spy).toHaveBeenCalled();
  });
});
