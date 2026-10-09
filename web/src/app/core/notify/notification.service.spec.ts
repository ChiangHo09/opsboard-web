import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(NotificationService);
  });

  it('notify 追加通知并按 severity 分类', () => {
    service.warning('w1');
    service.error('e1');
    expect(service.notifications().length).toBe(2);
    expect(service.notifications()[0].severity).toBe('warning');
    expect(service.notifications()[1].severity).toBe('error');
  });

  it('dismiss 按 id 移除，同一毫秒连续通知不冲突', () => {
    service.info('i1');
    service.info('i2');
    expect(service.notifications().length).toBe(2);
    const firstId = service.notifications()[0].id;
    service.dismiss(firstId);
    expect(service.notifications().length).toBe(1);
    expect(service.notifications()[0].message).toBe('i2');
  });
});
