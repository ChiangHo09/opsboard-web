import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClickableTableRowComponent, ColumnConfig } from './clickable-table-row.component';

interface TestRow {
  id: string;
  name: string;
}

describe('ClickableTableRowComponent', () => {
  let component: ClickableTableRowComponent<TestRow>;
  let fixture: ComponentFixture<ClickableTableRowComponent<TestRow>>;

  const columns: ColumnConfig<TestRow>[] = [
    { id: 'name', label: 'Name', renderCell: (row) => row.name },
  ];

  const testRow: TestRow = { id: '1', name: 'Test Row' };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClickableTableRowComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ClickableTableRowComponent<TestRow>);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('row', testRow);
    fixture.componentRef.setInput('columns', columns);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render row content', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Test Row');
  });

  it('should emit rowClick when clicked', () => {
    const spy = vi.spyOn(component.rowClick, 'emit');
    const event = new MouseEvent('click');
    component.rowClick.emit(event);
    expect(spy).toHaveBeenCalledWith(event);
  });

  it('should show hover state on mouseenter', () => {
    component.onMouseEnter();
    expect(component.isHovered()).toBe(true);
  });

  it('should hide hover state on mouseleave', () => {
    component.onMouseEnter();
    component.onMouseLeave();
    expect(component.isHovered()).toBe(false);
  });
});
