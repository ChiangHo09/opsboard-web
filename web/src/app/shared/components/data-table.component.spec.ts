import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataTableComponent, DataGridColumn } from './data-table.component';

interface TestRow {
  id: string;
  name: string;
  value: number;
}

describe('DataTableComponent', () => {
  let component: DataTableComponent<TestRow>;
  let fixture: ComponentFixture<DataTableComponent<TestRow>>;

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
    await TestBed.configureTestingModule({
      imports: [DataTableComponent],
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
});
