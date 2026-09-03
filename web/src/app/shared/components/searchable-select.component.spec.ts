import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchableSelectComponent, SelectOption } from './searchable-select.component';

interface TestOption {
  value: string;
  label: string;
}

describe('SearchableSelectComponent', () => {
  let component: SearchableSelectComponent<TestOption>;
  let fixture: ComponentFixture<SearchableSelectComponent<TestOption>>;

  const options: SelectOption<TestOption>[] = [
    { value: { value: 'opt1', label: 'Option 1' }, label: 'Option 1' },
    { value: { value: 'opt2', label: 'Option 2' }, label: 'Option 2' },
    { value: { value: 'opt3', label: 'Option 3' }, label: 'Option 3' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchableSelectComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SearchableSelectComponent<TestOption>);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('options', options);
    fixture.componentRef.setInput('label', 'Select');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle dropdown on click', () => {
    expect(component.isOpen()).toBe(false);
    component.toggleDropdown();
    expect(component.isOpen()).toBe(true);
  });

  it('should filter options based on search term', () => {
    component.searchTerm.set('Option 1');
    expect(component.filteredOptions().length).toBe(1);
    expect(component.filteredOptions()[0].label).toBe('Option 1');
  });

  it('should emit valueChange when option is selected', () => {
    const spy = vi.spyOn(component.valueChange, 'emit');
    const option = options[0];
    component.selectOption(option);
    expect(spy).toHaveBeenCalledWith(option.value);
  });

  it('should close dropdown after selection', () => {
    component.selectOption(options[0]);
    expect(component.isOpen()).toBe(false);
  });
});
