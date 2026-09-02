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

  it('dismiss 按 createdAt 移除', () => {
    service.info('i1');
    const createdAt = service.notifications()[0].createdAt;
    service.dismiss(createdAt);
    expect(service.notifications().length).toBe(0);
  });
});
