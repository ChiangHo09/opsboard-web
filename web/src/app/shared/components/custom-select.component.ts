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
      <div class="custom-dropdown-menu"
        [style.top.px]="dropdownTop()"
        [style.left.px]="dropdownLeft()"
        [style.width.px]="dropdownWidth()">
        @for (opt of options(); track $index) {
          <div class="custom-option" [class.selected]="$any(opt)[valueKey()] === value()" (mousedown)="selectOption(opt, $event)">
            {{ $any(opt)[labelKey()] }}
          </div>
        }
        @empty {
          <div class="custom-option disabled">无可选项</div>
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
    .clr-select-wrapper.disabled {
      pointer-events: none;
      opacity: 0.6;
    }
    .custom-dropdown-menu {
      position: fixed;
      background: var(--cds-alias-object-container-background-color, #fff);
      border: 1px solid var(--cds-global-color-gray-400, #9a9a9a);
      border-radius: 4px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.15);
      z-index: 10000;
      max-height: 250px;
      overflow-y: auto;
      padding: 4px 0;
    }
    .custom-option {
      padding: 6px 12px;
      cursor: pointer;
      font-size: var(--app-p2-font-size, 13px);
      color: var(--cds-alias-typography-color-800, #313131);
    }
    .custom-option:hover:not(.disabled) {
      background-color: var(--cds-alias-object-interaction-background-hover, #eee);
    }
    .custom-option.selected {
      background-color: var(--cds-alias-object-interaction-background-selected, #e8f5fb);
      font-weight: 500;
    }
    .custom-option.disabled {
      color: var(--cds-global-color-gray-500, #999);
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
