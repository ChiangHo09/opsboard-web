import { Component, input, output, signal, HostListener, computed, ElementRef, ViewChild, AfterViewChecked, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClrIconModule } from '@clr/angular';

@Component({
  selector: 'app-custom-select',
  standalone: true,
  imports: [CommonModule, ClrIconModule],
  template: `
    <div class="clr-select-wrapper" [class.disabled]="disabled()" (click)="toggle($event)" #trigger>
      <select class="clr-select" [disabled]="disabled()" readonly style="pointer-events: none; -webkit-appearance: none; appearance: none; padding-right: 24px; text-overflow: ellipsis; white-space: nowrap;">
        <option>{{ selectedLabel() || placeholder() }}</option>
      </select>
      <cds-icon shape="angle" direction="down" style="position: absolute; right: 6px; top: 50%; transform: translateY(-50%); pointer-events: none; width: 12px; height: 12px;"></cds-icon>
    </div>

    @if (isOpen() && !disabled()) {
      <div class="app-dropdown-menu"
        style="position: fixed; margin-top: 0; z-index: 1100;"
        [style.top.px]="dropdownTop()"
        [style.left.px]="dropdownLeft()"
        [style.width.px]="dropdownWidth()">
        @for (opt of options(); track $index) {
          <div class="app-dropdown-item" [class.selected]="$any(opt)[valueKey()] === value()" [class.disabled]="$any(opt).disabled" (mousedown)="selectOption(opt, $event)">
            {{ $any(opt)[labelKey()] }}
          </div>
        }
        @empty {
          <div class="app-dropdown-item disabled">无可选项</div>
        }
      </div>
    }
  `,
  styles: [`
    :host {
      display: inline-block;
      width: 100%;
    }
    .clr-select-wrapper {
      position: relative;
      cursor: pointer;
      width: 100%;
    }
    .clr-select-wrapper select {
      cursor: pointer;
      width: 100% !important;
      background-image: none !important;
    }
    .clr-select-wrapper select:disabled {
      opacity: 1 !important;
      color: var(--clr-forms-text-disabled-color) !important;
      -webkit-text-fill-color: var(--clr-forms-text-disabled-color) !important;
      border-bottom-color: var(--clr-forms-text-disabled-color) !important;
      cursor: not-allowed !important;
    }
    .clr-select-wrapper.disabled {
      cursor: not-allowed;
    }
    .clr-select-wrapper.disabled cds-icon {
      opacity: 1 !important;
      --color: var(--clr-forms-text-disabled-color) !important;
    }
    .app-dropdown-item.disabled {
      color: var(--cds-global-color-gray-500, #999);
      background: transparent !important;
      cursor: default;
    }
  `]
})
export class CustomSelectComponent<T> {
  readonly options = input<T[]>([]);
  readonly valueKey = input('value');
  readonly labelKey = input('label');
  readonly value = input<any>('');
  readonly placeholder = input('请选择');
  readonly disabled = input(false);

  readonly valueChange = output<any>();

  readonly isOpen = signal(false);
  readonly dropdownTop = signal(0);
  readonly dropdownLeft = signal(0);
  readonly dropdownWidth = signal(0);

  @ViewChild('trigger', { static: false }) triggerRef!: ElementRef<HTMLElement>;

  private readonly cdr = inject(ChangeDetectorRef);

  readonly selectedLabel = computed(() => {
    const val = this.value();
    const opt = this.options().find(o => (o as any)[this.valueKey()] === val || (o as any)[this.valueKey()] == val);
    return opt ? (opt as any)[this.labelKey()] : '';
  });

  toggle(event: MouseEvent) {
    if (this.disabled()) return;
    event.stopPropagation();
    const willOpen = !this.isOpen();
    if (willOpen) {
      this.updateDropdownPosition();
    }
    this.isOpen.set(willOpen);
  }

  selectOption(opt: any, event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (opt.disabled) return;
    this.valueChange.emit(opt[this.valueKey()]);
    this.isOpen.set(false);
  }

  @HostListener('document:click')
  onDocClick() {
    this.isOpen.set(false);
  }

  private updateDropdownPosition(): void {
    if (!this.triggerRef) return;
    const rect = this.triggerRef.nativeElement.getBoundingClientRect();
    this.dropdownTop.set(rect.bottom + 2);
    this.dropdownLeft.set(rect.left);
    this.dropdownWidth.set(rect.width);
  }
}
