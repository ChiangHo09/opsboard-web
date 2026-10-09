import { Component, input, output, signal, HostListener, computed, ElementRef, ViewChild, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClrIconModule } from '@clr/angular';

@Component({
  selector: 'app-custom-select',
  standalone: true,
  imports: [CommonModule, ClrIconModule],
  template: `
    <div class="clr-select-wrapper" [class.disabled]="disabled()" (click)="toggle($event)" #trigger>
      <select class="clr-select" [disabled]="disabled()" readonly [attr.aria-label]="selectedLabel() || placeholder()">
        <option>{{ selectedLabel() || placeholder() }}</option>
      </select>
      <cds-icon shape="angle" direction="down" class="select-arrow"></cds-icon>
    </div>

    @if (isOpen() && !disabled()) {
      <div class="app-dropdown-menu dropdown-fixed"
        [style.top.px]="dropdownTop()"
        [style.left.px]="dropdownLeft()"
        [style.width.px]="dropdownWidth()">
        @for (opt of options(); track $index) {
          <div class="app-dropdown-item" [class.selected]="isSelected(opt)" [class.disabled]="isDisabled(opt)" (mousedown)="selectOption(opt, $event)">
            {{ optLabel(opt) }}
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
      pointer-events: none;
      -webkit-appearance: none;
      appearance: none;
      padding-right: var(--app-spacing-6, 1.5rem);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .clr-select-wrapper .select-arrow {
      position: absolute;
      right: 6px;
      top: 50%;
      transform: translateY(-50%);
      pointer-events: none;
      width: var(--app-spacing-3, 0.75rem);
      height: var(--app-spacing-3, 0.75rem);
    }
    .dropdown-fixed {
      position: fixed;
      margin-top: 0;
      z-index: 1100;
    }
    .clr-select-wrapper select:disabled {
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
  readonly value = input<string | null>('');
  readonly placeholder = input('请选择');
  readonly disabled = input(false);

  readonly valueChange = output<string>();

  readonly isOpen = signal(false);
  readonly dropdownTop = signal(0);
  readonly dropdownLeft = signal(0);
  readonly dropdownWidth = signal(0);

  @ViewChild('trigger', { static: false }) triggerRef!: ElementRef<HTMLElement>;

  private readonly cdr = inject(ChangeDetectorRef);

  /** 选项为动态键值对象（valueKey/labelKey 运行时传入），经类型守卫收窄后读取字段 */
  private readField(opt: T, key: string): unknown {
    if (typeof opt === 'object' && opt !== null && key in opt) {
      return (opt as Record<string, unknown>)[key];
    }
    return undefined;
  }

  protected isSelected(opt: T): boolean {
    const raw = this.readField(opt, this.valueKey()) as string | number | null | undefined;
    const val = this.value();
    return raw === val || raw == val;
  }

  protected isDisabled(opt: T): boolean {
    return this.readField(opt, 'disabled') === true;
  }

  protected optLabel(opt: T): string {
    const raw = this.readField(opt, this.labelKey());
    return raw == null ? '' : String(raw);
  }

  readonly selectedLabel = computed(() => {
    const opt = this.options().find((o) => this.isSelected(o));
    return opt ? this.optLabel(opt) : '';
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

  selectOption(opt: T, event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (this.isDisabled(opt)) return;
    const raw = this.readField(opt, this.valueKey());
    this.valueChange.emit(typeof raw === 'string' ? raw : String(raw ?? ''));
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
