import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MaintenancePageComponent } from './maintenance-page.component';
import { MaintenanceApiService, MaintenanceRow } from './maintenance-api.service';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { RowActionContext } from '../../shared/components/data-table.component';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';

function createRow(overrides: Partial<MaintenanceRow> = {}): MaintenanceRow {
  return {
    id: '9',
    regionName: '华东',
    customerName: '客户A',
    target: '服务器A',
    type: '巡检',
    status: '挂起',
    publicationTime: '2026/09/20 10:00:00',
    taskName: '任务A',
    ...overrides,
  };
}

interface RecordedMutation {
  options: { successMessage?: string; errorMessage?: string };
  failed: boolean;
}

function createFakeMutate(): {
  mutate: RowActionContext<MaintenanceRow>['mutate'];
  calls: RecordedMutation[];
} {
  const calls: RecordedMutation[] = [];
  const mutate: RowActionContext<MaintenanceRow>['mutate'] = async (mutation, options) => {
    try {
      await mutation();
      calls.push({ options: options ?? {}, failed: false });
    } catch {
      calls.push({ options: options ?? {}, failed: true });
    }
  };
  return { mutate, calls };
}

describe('MaintenancePageComponent 状态切换自动更新', () => {
  let markAsCompleted: ReturnType<typeof vi.fn>;
  let markAsPending: ReturnType<typeof vi.fn>;

  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    if (typeof globalThis.IntersectionObserver === 'undefined') {
      globalThis.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
        root = null;
        rootMargin = '';
        thresholds = [];
      } as unknown as typeof IntersectionObserver;
    }
  });

  beforeEach(async () => {
    markAsCompleted = vi.fn(() => Promise.resolve());
    markAsPending = vi.fn(() => Promise.resolve());
    await TestBed.configureTestingModule({
      imports: [MaintenancePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: MaintenanceApiService,
          useValue: {
            fetchAll: () => Promise.resolve({ data: [], total: 0 }),
            fetchById: () => Promise.resolve(createRow()),
            deleteById: () => Promise.resolve(),
            export: () => Promise.resolve(new Blob()),
            markAsCompleted,
            markAsPending,
          },
        },
        { provide: AuthService, useValue: { hasPermission: () => true } },
        {
          provide: NotificationService,
          useValue: { info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() },
        },
      ],
    })
      .overrideComponent(BaseListPageComponent, { set: { template: '' } })
      .compileComponents();
  });

  async function createComponent(): Promise<MaintenancePageComponent> {
    const fixture = TestBed.createComponent(MaintenancePageComponent);
    await fixture.whenStable();
    return fixture.componentInstance;
  }

  it('未完成行切换：调用 markAsCompleted，并向 mutate 传入「已标记为完成」与「状态切换失败」文案', async () => {
    const component = await createComponent();
    const { mutate, calls } = createFakeMutate();

    await component.toggleStatus(createRow({ status: '挂起' }), mutate);

    expect(markAsCompleted).toHaveBeenCalledTimes(1);
    expect(markAsCompleted).toHaveBeenCalledWith('9');
    expect(markAsPending).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
    expect(calls[0].failed).toBe(false);
    expect(calls[0].options.successMessage).toBe('已标记为完成');
    expect(calls[0].options.errorMessage).toBe('状态切换失败');
  });

  it('完成行切换：调用 markAsPending，并向 mutate 传入「已恢复为挂起」与「状态切换失败」文案', async () => {
    const component = await createComponent();
    const { mutate, calls } = createFakeMutate();

    await component.toggleStatus(createRow({ status: '完成' }), mutate);

    expect(markAsPending).toHaveBeenCalledTimes(1);
    expect(markAsPending).toHaveBeenCalledWith('9');
    expect(markAsCompleted).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
    expect(calls[0].failed).toBe(false);
    expect(calls[0].options.successMessage).toBe('已恢复为挂起');
    expect(calls[0].options.errorMessage).toBe('状态切换失败');
  });

  it('切换失败：mutation 抛错仍向 mutate 传入「状态切换失败」错误文案', async () => {
    const component = await createComponent();
    const { mutate, calls } = createFakeMutate();
    markAsCompleted.mockRejectedValueOnce(new Error('network error'));

    await component.toggleStatus(createRow({ status: '挂起' }), mutate);

    expect(markAsCompleted).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].failed).toBe(true);
    expect(calls[0].options.errorMessage).toBe('状态切换失败');
  });
});
