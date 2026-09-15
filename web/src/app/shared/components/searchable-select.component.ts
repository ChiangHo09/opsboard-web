import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
  computed,
  HostListener,
} from '@angular/core';
import { ClrIcon, ClrSpinnerModule } from '@clr/angular';

export interface SelectOption<T> {
  value: T;
  label: string;
}

@Component({
  selector: 'app-searchable-select',
  standalone: true,
  imports: [ClrIcon, ClrSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="searchable-select" [class.disabled]="disabled()">
      <div class="select-input" (click)="toggleDropdown()">
        <span class="select-label">{{ label() }}</span>
        <div class="select-value">
          @if (loading()) {
            <clr-spinner clrSmall></clr-spinner>
          } @else if (selectedOption()) {
            {{ selectedOption()!.label }}
          } @else {
            <span class="placeholder">{{ placeholder() }}</span>
          }
          <cds-icon shape="angle" class="select-icon" [class.open]="isOpen()"></cds-icon>
        </div>
      </div>

      @if (isOpen() && !disabled()) {
        <div class="dropdown-panel">
          <div class="search-box">
            <input
              type="text"
              autocomplete="off"
              [value]="searchTerm()"
              (input)="onSearchInput($event)"
              [placeholder]="'搜索...'"
              class="search-input"
            />
          </div>
          <div class="options-list">
            @for (option of filteredOptions(); track option.value) {
              <div
                class="option-item"
                [class.selected]="isSelected(option)"
                (click)="selectOption(option)"
              >
                {{ option.label }}
              </div>
            }
            @if (filteredOptions().length === 0) {
              <div class="no-results">无匹配结果</div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .searchable-select {
        position: relative;
        width: 100%;
      }
      .searchable-select.disabled {
        opacity: 0.6;
        pointer-events: none;
      }
      .select-input {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
        padding: var(--app-spacing-2, 0.5rem);
        border: 1px solid var(--cds-global-color-gray-400, #999999);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        cursor: pointer;
        transition: border-color 0.15s ease;
      }
      .select-input:hover {
        border-color: var(--app-color-action-700, #005983);
      }
      .select-label {
        font-size: var(--app-p4-font-size);
        color: var(--cds-global-color-gray-500, #666666);
      }
      .select-value {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: var(--app-p2-font-size);
        color: var(--cds-global-color-gray-700, #313131);
      }
      .placeholder {
        color: var(--cds-global-color-gray-400, #999999);
      }
      .select-icon {
        transition: transform 0.2s ease;
      }
      .select-icon.open {
        transform: rotate(180deg);
      }
      .dropdown-panel {
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        background: var(--cds-global-color-gray-0, #ffffff);
        border: 1px solid var(--cds-global-color-gray-400, #999999);
        border-radius: 0 0 var(--clr-basemap-border-radius, 0.25rem) var(--clr-basemap-border-radius, 0.25rem);
        z-index: 1060;
        max-height: 300px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-shadow: var(--app-level-shadow, 0 0 0 0);
      }
      .search-box {
        padding: var(--app-spacing-2, 0.5rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .search-input {
        width: 100%;
        padding: var(--app-spacing-1, 0.25rem);
        border: 1px solid var(--cds-global-color-gray-300, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        font-size: var(--app-p2-font-size);
      }
      .options-list {
        overflow-y: auto;
        flex: 1;
      }
      .option-item {
        padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-4, 1rem);
        cursor: pointer;
        transition: background-color 0.15s ease;
        font-size: var(--app-p2-font-size);
      }
      .option-item:hover {
        background-color: var(--app-color-action-100, #0072a30a);
      }
      .option-item.selected {
        background-color: var(--app-color-action-100, #0072a314);
        font-weight: var(--cds-alias-typography-font-weight-medium);
      }
      .no-results {
        padding: var(--app-spacing-4, 1rem);
        text-align: center;
        color: var(--cds-global-color-gray-400, #999999);
        font-size: var(--app-p2-font-size);
      }
    `,
  ],
})
export class SearchableSelectComponent<T> {
  readonly options = input<SelectOption<T>[]>([]);
  readonly value = input<T | null>(null);
  readonly label = input('');
  readonly placeholder = input('请选择');
  readonly loading = input(false);
  readonly disabled = input(false);
  readonly compareWith = input<(a: T, b: T) => boolean>((a, b) => a === b);

  readonly valueChange = output<T | null>();

  readonly isOpen = signal(false);
  readonly searchTerm = signal('');

  readonly selectedOption = computed(() => {
    const val = this.value();
    if (val === null) {
      return null;
    }
    return this.options().find((opt) => this.compareWith()(opt.value, val)) ?? null;
  });

  readonly filteredOptions = computed(() => {
    const term = this.searchTerm().toLowerCase();
    return this.options().filter((opt) => opt.label.toLowerCase().includes(term));
  });

  toggleDropdown(): void {
    if (!this.disabled()) {
      this.isOpen.update((v) => !v);
    }
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm.set(target.value);
  }

  selectOption(option: SelectOption<T>): void {
    this.valueChange.emit(option.value);
    this.isOpen.set(false);
    this.searchTerm.set('');
  }

  isSelected(option: SelectOption<T>): boolean {
    const val = this.value();
    return val !== null && this.compareWith()(option.value, val);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.searchable-select')) {
      this.isOpen.set(false);
    }
  }
}
