import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationService } from '../../core/notify/notification.service';
import { ToastNotificationComponent } from './toast-notification.component';

describe('ToastNotificationComponent', () => {
  let service: NotificationService;
  let fixture: ComponentFixture<ToastNotificationComponent>;
  let component: ToastNotificationComponent;

  const alerts = (): HTMLElement[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.alert'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToastNotificationComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ToastNotificationComponent);
    component = fixture.componentInstance;
    service = TestBed.inject(NotificationService);
    fixture.detectChanges();
  });

  it('无通知时不渲染 alert', () => {
    expect(alerts().length).toBe(0);
  });

  it('按严重度渲染对应 Clarity alert 类型（error→danger）', () => {
    service.error('删除失败');
    fixture.detectChanges();

    const list = alerts();
    expect(list.length).toBe(1);
    expect(list[0].classList.contains('alert-danger')).toBe(true);
    expect(list[0].textContent).toContain('删除失败');
  });

  it('多条通知按 createdAt 追加渲染', () => {
    service.success('已保存');
    service.warning('即将过期');
    fixture.detectChanges();

    expect(alerts().length).toBe(2);
    expect(alerts()[0].classList.contains('alert-success')).toBe(true);
    expect(alerts()[1].classList.contains('alert-warning')).toBe(true);
  });

  it('getAlertType 四级严重度映射正确', () => {
    expect(component.getAlertType('error')).toBe('danger');
    expect(component.getAlertType('warning')).toBe('warning');
    expect(component.getAlertType('info')).toBe('info');
    expect(component.getAlertType('success')).toBe('success');
    expect(component.getAlertType('unknown')).toBe('info');
  });

  it('onClose 按 id 移除对应条目，同一毫秒连续通知不冲突（DIM-P-04 已修复）', () => {
    service.info('提示一');
    service.info('提示二');
    fixture.detectChanges();
    expect(alerts().length).toBe(2);

    const target = service.notifications()[0];
    component.onClose(target.id);
    fixture.detectChanges();

    expect(alerts().length).toBe(1);
    expect(service.notifications().length).toBe(1);
    expect(service.notifications()[0].message).toBe('提示二');
  });
});
