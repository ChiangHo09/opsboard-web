import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataTableComponent, DataGridColumn } from './data-table.component';
import { NotificationService } from '../../core/notify/notification.service';

interface TestRow {
  id: string;
  name: string;
  value: number;
}

describe('DataTableComponent', () => {
  let component: DataTableComponent<TestRow>;
  let fixture: ComponentFixture<DataTableComponent<TestRow>>;
  let successMock: ReturnType<typeof vi.fn>;
  let errorMock: ReturnType<typeof vi.fn>;

  const columns: DataGridColumn<TestRow>[] = [
    { id: 'name', label: 'Name', field: 'name' },
    { id: 'value', label: 'Value', field: 'value' },
  ];

  const testData: TestRow[] = [
    { id: '1', name: 'Item 1', value: 100 },
    { id: '2', name: 'Item 2', value: 200 },
  ];

  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(async () => {
    successMock = vi.fn();
    errorMock = vi.fn();
    await TestBed.configureTestingModule({
      imports: [DataTableComponent],
      providers: [
        { provide: NotificationService, useValue: { success: successMock, error: errorMock } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DataTableComponent<TestRow>);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('columns', columns);
    fixture.componentRef.setInput('data', testData);
    fixture.componentRef.setInput('totalItems', 2);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should emit pageChange when page changes', () => {
    const spy = vi.spyOn(component.pageChange, 'emit');
    component.onPageChange(2);
    expect(spy).toHaveBeenCalledWith(2);
  });

  it('should emit rowClick when row is clicked', () => {
    const spy = vi.spyOn(component.rowClick, 'emit');
    const item = testData[0];
    component.onRowClick(item);
    expect(spy).toHaveBeenCalledWith(item);
  });

  it('trackByRowId should return row id', () => {
    const item = testData[0];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((component as any).trackByRowId(0, item)).toBe('1');
  });

  describe('mutate 契约', () => {
    it('成功：执行 mutation，toast 一次并静默刷新一次', async () => {
      const reload = vi.fn();
      fixture.componentRef.setInput('reloadDataFn', reload);
      const mutation = vi.fn(() => Promise.resolve());
      const ctx = component.createRowActionContext(testData[0]);

      await ctx.mutate(mutation, { successMessage: '已更新' });

      expect(mutation).toHaveBeenCalledTimes(1);
      expect(successMock).toHaveBeenCalledTimes(1);
      expect(successMock).toHaveBeenCalledWith('已更新');
      expect(errorMock).not.toHaveBeenCalled();
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('失败：显示错误提示，不触发刷新', async () => {
      const reload = vi.fn();
      fixture.componentRef.setInput('reloadDataFn', reload);
      const mutation = vi.fn(() => Promise.reject(new Error('network error')));
      const ctx = component.createRowActionContext(testData[0]);

      await ctx.mutate(mutation);

      expect(mutation).toHaveBeenCalledTimes(1);
      expect(errorMock).toHaveBeenCalledTimes(1);
      expect(errorMock).toHaveBeenCalledWith('操作失败');
      expect(successMock).not.toHaveBeenCalled();
      expect(reload).not.toHaveBeenCalled();
    });
  });
});
