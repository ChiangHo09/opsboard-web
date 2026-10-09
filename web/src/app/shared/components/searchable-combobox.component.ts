import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrIconModule } from '@clr/angular/icon';

/**
 * 可搜索下拉组合框，支持单选和多选模式。
 * 集成 Clarity 表单布局，可直接放入 clrForm 中使用。
 *
 * 单选模式：选中后关闭下拉，显示选中项标签。
 * 多选模式：点击切换选中状态，保持下拉开启，关闭后显示逗号分隔的标签。
 */
@Component({
  selector: 'app-searchable-combobox',
  standalone: true,
  imports: [CommonModule, ClrInputModule, ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="combobox-wrapper">
      <clr-input-container>
        <label>{{ label() }}</label>
        <input
          clrInput
          type="text"
          autocomplete="off"
          [value]="displayText()"
          [disabled]="disabled()"
          [placeholder]="disabled() ? '' : placeholder()"
          (input)="onInput($event)"
          (focus)="onFocus()"
          (blur)="onBlur()"
        />
      </clr-input-container>

      @if (!disabled() && hasSelection()) {
        <button
          type="button"
          class="combobox-clear"
          (mousedown)="onClear($event)"
          title="清除"
        >
          <cds-icon shape="times" size="16"></cds-icon>
        </button>
      }

      @if (dropdownOpen() && !disabled()) {
        @if (filteredItems().length > 0) {
          <ul class="app-dropdown-menu">
            @for (item of filteredItems(); track getItemValue(item)) {
              <li
                class="app-dropdown-item combobox-option"
                [class.selected]="isSelected(item)"
                (mousedown)="onSelectItem(item, $event)"
              >
                @if (iconShape()) {
                  <cds-icon [shape]="iconShape()!" size="14"></cds-icon>
                }
                <span class="option-content">{{ getItemLabel(item) }}</span>
                @if (secondaryKey() && getItemSecondary(item)) {
                  <span class="option-secondary">{{ getItemSecondary(item) }}</span>
                }
                @if (multiSelect() && isSelected(item)) {
                  <cds-icon
                    shape="check-circle"
                    size="14"
                    class="option-check"
                  ></cds-icon>
                }
              </li>
            }
          </ul>
        } @else {
          <div class="app-dropdown-menu">
            <div class="app-dropdown-item combobox-empty">
              <cds-icon shape="exclamation-circle" size="14"></cds-icon>
              {{ emptyText() }}
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }

      .combobox-wrapper {
        position: relative;
        width: 100%;
      }

      ::ng-deep .combobox-wrapper .clr-input {
        padding-right: 28px !important;
      }

      .combobox-clear {
        position: absolute;
        right: 6px;
        bottom: 2px;
        background: none;
        border: none;
        cursor: pointer;
        padding: 2px;
        color: var(--cds-global-color-gray-600, #6a6a6a);
        display: flex;
        line-height: 1;
      }

      .combobox-clear:hover {
        color: var(--cds-alias-status-danger, #e62700);
      }

      .combobox-option {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 8px;
        margin: 0;
      }

      .combobox-empty {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .option-content {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .option-secondary {
        color: var(--cds-global-color-gray-600, #6a6a6a);
        font-size: var(--app-p2-font-size, 0.6rem);
        white-space: nowrap;
        margin-left: auto;
        flex-shrink: 0;
      }

      .option-check {
        color: var(--cds-alias-status-success, #266900);
        flex-shrink: 0;
      }

      .required {
        color: var(--cds-alias-status-danger, #e62700);
        margin-left: 2px;
      }
    `,
  ],
})
export class SearchableComboboxComponent {
  /** 候选项列表（动态键值对象，字段名由 labelKey/valueKey 运行时传入） */
  readonly items = input<unknown[]>([]);
  /** 单选值（ID） */
  readonly value = input<string | null>(null);
  /** 多选值（ID 数组） */
  readonly values = input<string[]>([]);
  /** 显示文本的属性名 */
  readonly labelKey = input<string>('name');
  /** 值（ID）的属性名 */
  readonly valueKey = input<string>('id');
  /** 辅助文本的属性名（如 IP 地址） */
  readonly secondaryKey = input<string | null>(null);
  /** CDS 图标 shape */
  readonly iconShape = input<string | null>(null);
  /** 表单标签 */
  readonly label = input<string>('');
  /** 占位文本 */
  readonly placeholder = input<string>('搜索...');
  /** 禁用 */
  readonly disabled = input<boolean>(false);
  /** 必填 */
  readonly required = input<boolean>(false);
  /** 多选模式 */
  readonly multiSelect = input<boolean>(false);
  /** 无匹配结果文本 */
  readonly emptyText = input<string>('无匹配结果');

  readonly valueChange = output<string | null>();
  readonly valuesChange = output<string[]>();

  /** 候选项为动态键值对象，经类型守卫收窄后读取字段（缺失键返回 undefined，与原 any 读取语义一致） */
  private field(item: unknown, key: string): unknown {
    if (typeof item === 'object' && item !== null && key in item) {
      return (item as Record<string, unknown>)[key];
    }
    return undefined;
  }

  readonly searchText = signal('');
  readonly displayText = signal('');
  readonly dropdownOpen = signal(false);

  readonly hasSelection = computed(() => {
    if (this.multiSelect()) return this.values().length > 0;
    const v = this.value();
    return !!v && v !== '';
  });

  readonly filteredItems = computed(() => {
    const q = this.searchText().toLowerCase().trim();
    const list = this.items();
    if (!q) return list;
    const lk = this.labelKey();
    const sk = this.secondaryKey();
    return list.filter((item) => {
      const label = String(this.field(item, lk) || '').toLowerCase();
      if (label.includes(q)) return true;
      if (sk) {
        const secondary = String(this.field(item, sk) || '').toLowerCase();
        if (secondary.includes(q)) return true;
      }
      return false;
    });
  });

  constructor() {
    // 同步 displayText：当 value/values 从外部变化时更新显示
    effect(() => {
      if (this.dropdownOpen()) return;

      if (this.multiSelect()) {
        const vals = this.values();
        if (vals.length === 0) {
          this.displayText.set('');
        } else {
          const lk = this.labelKey();
          const vk = this.valueKey();
          const labels = this.items()
            .filter((item) => vals.includes(String(this.field(item, vk))))
            .map((item) => String(this.field(item, lk)));
          this.displayText.set(labels.join(', '));
        }
      } else {
        const val = this.value();
        if (val) {
          const lk = this.labelKey();
          const vk = this.valueKey();
          const item = this.items().find(
            (i) => String(this.field(i, vk)) === String(val)
          );
          this.displayText.set(item ? String(this.field(item, lk)) : '');
        } else {
          this.displayText.set('');
        }
      }
    });
  }

  onInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchText.set(val);
    this.displayText.set(val);
    this.dropdownOpen.set(true);
  }

  onFocus(): void {
    this.dropdownOpen.set(true);
    if (this.multiSelect()) {
      this.searchText.set('');
      this.displayText.set('');
    }
  }

  onBlur(): void {
    setTimeout(() => {
      this.dropdownOpen.set(false);
      this.searchText.set('');
      // 恢复显示文本
      if (this.multiSelect()) {
        const vals = this.values();
        if (vals.length === 0) {
          this.displayText.set('');
        } else {
          const lk = this.labelKey();
          const vk = this.valueKey();
          const labels = this.items()
            .filter((item) => vals.includes(String(this.field(item, vk))))
            .map((item) => String(this.field(item, lk)));
          this.displayText.set(labels.join(', '));
        }
      } else {
        const val = this.value();
        if (val) {
          const lk = this.labelKey();
          const vk = this.valueKey();
          const item = this.items().find(
            (i) => String(this.field(i, vk)) === String(val)
          );
          this.displayText.set(item ? String(this.field(item, lk)) : '');
        } else {
          this.displayText.set('');
        }
      }
    }, 150);
  }

  onSelectItem(item: unknown, event: MouseEvent): void {
    event.preventDefault();
    if (this.multiSelect()) {
      const val = String(this.field(item, this.valueKey()));
      const current = this.values();
      const next = current.includes(val)
        ? current.filter((v) => v !== val)
        : [...current, val];
      this.valuesChange.emit(next);
    } else {
      const val = String(this.field(item, this.valueKey()));
      const label = String(this.field(item, this.labelKey()));
      this.searchText.set('');
      this.displayText.set(label);
      this.dropdownOpen.set(false);
      this.valueChange.emit(val);
    }
  }

  onClear(event: MouseEvent): void {
    event.preventDefault();
    this.searchText.set('');
    this.displayText.set('');
    this.dropdownOpen.set(false);
    if (this.multiSelect()) {
      this.valuesChange.emit([]);
    } else {
      this.valueChange.emit(null);
    }
  }

  isSelected(item: unknown): boolean {
    const val = String(this.field(item, this.valueKey()));
    if (this.multiSelect()) {
      return this.values().includes(val);
    }
    return this.value() === val;
  }

  getItemLabel(item: unknown): string {
    return String(this.field(item, this.labelKey()) || '');
  }

  getItemValue(item: unknown): string {
    return String(this.field(item, this.valueKey()) || '');
  }

  getItemSecondary(item: unknown): string {
    const key = this.secondaryKey();
    if (!key) return '';
    return String(this.field(item, key) || '');
  }
}
