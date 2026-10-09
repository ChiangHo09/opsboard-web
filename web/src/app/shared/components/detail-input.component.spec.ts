import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DetailInputComponent } from './detail-input.component';

describe('DetailInputComponent', () => {
  let fixture: ComponentFixture<DetailInputComponent>;
  let component: DetailInputComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailInputComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DetailInputComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('label', '服务器名称');
    fixture.detectChanges();
  });

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => root().querySelector('input')!;

  it('渲染 label，默认非必填无星号', () => {
    expect(root().querySelector('label')!.textContent).toContain('服务器名称');
    expect(root().querySelector('.required')).toBeNull();
  });

  it('required 时渲染必填星号', () => {
    fixture.componentRef.setInput('required', true);
    fixture.detectChanges();
    expect(root().querySelector('.required')!.textContent).toBe('*');
  });

  it('非编辑态禁用输入（isEditing=false 默认）', () => {
    expect(input().disabled).toBe(true);
  });

  it('编辑态可输入，显式 disabled 仍禁用', () => {
    fixture.componentRef.setInput('isEditing', true);
    fixture.detectChanges();
    expect(input().disabled).toBe(false);

    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    expect(input().disabled).toBe(true);
  });

  it('回显 value 并透传 type', () => {
    fixture.componentRef.setInput('value', 'node-01');
    fixture.componentRef.setInput('type', 'password');
    fixture.detectChanges();
    expect(input().value).toBe('node-01');
    expect(input().type).toBe('password');
  });

  it('输入时发 string 值', () => {
    const emitSpy = vi.spyOn(component.valueChange, 'emit');
    input().value = 'changed';
    input().dispatchEvent(new Event('input'));
    expect(emitSpy).toHaveBeenCalledWith('changed');
  });
});
