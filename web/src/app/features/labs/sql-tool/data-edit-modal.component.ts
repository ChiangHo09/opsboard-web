import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrIcon, ClrModalModule } from '@clr/angular';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { SqlToolApiService } from './sql-tool-api.service';
import { ColumnMeta } from './sql-tool.models';

export type DataEditMode = 'insert' | 'update';

type CellValue = string | number | boolean | null;

/** 表单控件类型（由列类型引导） */
type ControlKind = 'number' | 'date' | 'datetime' | 'textarea' | 'select' | 'text';

interface EnumOption {
  value: string;
  label: string;
}

interface FormField {
  column: ColumnMeta;
  /** 当前值（字符串形式，null 由 isNull 表示） */
  value: string;
  isNull: boolean;
  /** 控件类型 */
  kind: ControlKind;
  /** 枚举选项 */
  options: EnumOption[];
  /** 是否禁用（insert 时的自增列 / update 时不可编辑列） */
  disabled: boolean;
  error: string;
}

const NUMERIC_TYPE_RE =
  /^(tiny|small|medium|big)?int\b|^decimal|^numeric|^float|^double|^real|^bit\b/i;

/** 按列类型推断表单控件 */
function resolveControlKind(type: string): ControlKind {
  const t = type.toLowerCase();
  if (t.startsWith('enum') || t.startsWith('set')) return 'select';
  if (NUMERIC_TYPE_RE.test(t)) return 'number';
  if (t.startsWith('datetime') || t.startsWith('timestamp')) return 'datetime';
  if (t.startsWith('date')) return 'date';
  if (t.startsWith('time')) return 'datetime';
  if (t.includes('text') || t.startsWith('json') || t.startsWith('blob')) return 'textarea';
  return 'text';
}

/** 解析 enum('a','b') / set('a','b') 的取值 */
function parseEnumOptions(type: string): string[] {
  const match = /^(?:enum|set)\((.*)\)$/i.exec(type.trim());
  if (!match) return [];
  return match[1]
    .split(',')
    .map((s) =>
      s
        .trim()
        .replace(/^'(.*)'$/, '$1')
        .replace(/''/g, "'")
    )
    .filter((s) => s.length > 0);
}

/**
 * 数据编辑弹窗（新增 / 编辑单行）：
 * - 依列类型生成控件（数值 → number、日期时间 → 对应 input、长文本 → textarea、枚举 → select）
 * - nullable 列支持「置为 NULL」；insert 模式自动跳过自增列，update 模式主键列只读
 * - 提交调用 insert/update，成功后 emit submitted 供父组件刷新
 */
@Component({
  selector: 'app-data-edit-modal',
  standalone: true,
  imports: [FormsModule, ClrIcon, ClrModalModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <clr-modal
      [clrModalOpen]="open()"
      [clrModalSize]="'lg'"
      [clrModalClosable]="true"
      (clrModalAlternateClose)="onCancel()"
    >
      <h3 class="modal-title">
        <cds-icon [attr.shape]="mode() === 'insert' ? 'plus' : 'pencil'" size="18"></cds-icon>
        {{ mode() === 'insert' ? '新增行' : '编辑行' }}：{{ table() }}
      </h3>
      <div class="modal-body">
        <form class="edit-form" (ngSubmit)="onSubmit()">
          @for (field of fields(); track field.column.name) {
            <div class="form-row" [class.form-row-error]="field.error">
              <label class="form-label" [attr.for]="'fld-' + field.column.name">
                <span class="fld-name">{{ field.column.name }}</span>
                <span class="fld-type">{{ field.column.type }}</span>
                @if (field.column.pk) {
                  <span class="fld-badge fld-badge-pk">主键</span>
                }
                @if (field.column.autoIncrement) {
                  <span class="fld-badge">自增</span>
                }
                @if (!field.column.nullable) {
                  <span class="fld-badge fld-badge-required">必填</span>
                }
              </label>
              <div class="form-control-wrap">
                @if (field.column.nullable && !field.disabled) {
                  <label class="null-toggle">
                    <input
                      type="checkbox"
                      [name]="'null-' + field.column.name"
                      [(ngModel)]="field.isNull"
                      (ngModelChange)="onNullToggle(field, $event)"
                    />
                    置为 NULL
                  </label>
                }
                @if (field.kind === 'textarea') {
                  <textarea
                    [id]="'fld-' + field.column.name"
                    [name]="field.column.name"
                    class="clr-textarea"
                    rows="3"
                    [(ngModel)]="field.value"
                    [disabled]="field.disabled || field.isNull"
                  ></textarea>
                } @else if (field.kind === 'select') {
                  <select
                    [id]="'fld-' + field.column.name"
                    [name]="field.column.name"
                    class="clr-select"
                    [(ngModel)]="field.value"
                    [disabled]="field.disabled || field.isNull"
                  >
                    <option value="">（未设置）</option>
                    @for (opt of field.options; track opt.value) {
                      <option [value]="opt.value">{{ opt.label }}</option>
                    }
                  </select>
                } @else {
                  <input
                    [id]="'fld-' + field.column.name"
                    [name]="field.column.name"
                    class="clr-input"
                    [type]="inputType(field)"
                    [(ngModel)]="field.value"
                    [disabled]="field.disabled || field.isNull"
                    [placeholder]="field.disabled ? '不可编辑' : ''"
                  />
                }
                @if (field.column.comment) {
                  <span class="fld-comment">{{ field.column.comment }}</span>
                }
                @if (field.error) {
                  <span class="fld-error">{{ field.error }}</span>
                }
              </div>
            </div>
          }
        </form>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" (click)="onCancel()" [disabled]="saving()">
          取消
        </button>
        <button type="button" class="btn btn-primary" (click)="onSubmit()" [disabled]="saving()">
          {{ saving() ? '提交中…' : '提交' }}
        </button>
      </div>
    </clr-modal>
  `,
  styles: [
    `
      .edit-form {
        display: flex;
        flex-direction: column;
        gap: var(--cds-global-space-4, 0.6rem);
        max-height: 60vh;
        overflow-y: auto;
        padding-right: var(--cds-global-space-2, 0.25rem);
      }
      .form-row {
        display: grid;
        grid-template-columns: 200px 1fr;
        gap: var(--cds-global-space-4, 0.6rem);
        align-items: start;
      }
      .form-label {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--cds-global-space-2, 0.25rem);
        padding-top: 0.25rem;
      }
      .fld-name {
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        font-size: var(--app-p3-font-size, 0.8rem);
      }
      .fld-type {
        font-size: var(--app-caption-font-size, 0.6rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .fld-badge {
        font-size: 0.55rem;
        padding: 0 0.25rem;
        border-radius: 0.2rem;
        background: var(--cds-global-color-gray-100, #ececec);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .fld-badge-pk {
        background: var(--cds-global-color-blue-100, #b8def2);
        color: var(--cds-global-color-blue-800, #003b5c);
      }
      .fld-badge-required {
        background: var(--cds-global-color-red-100, #f5dbd9);
        color: var(--cds-global-color-red-700, #a32100);
      }
      .form-control-wrap {
        display: flex;
        flex-direction: column;
        gap: var(--cds-global-space-2, 0.25rem);
        min-width: 0;
      }
      .form-control-wrap .clr-input,
      .form-control-wrap .clr-select,
      .form-control-wrap .clr-textarea {
        width: 100%;
        max-width: 100%;
      }
      .null-toggle {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
        font-size: var(--app-caption-font-size, 0.65rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .fld-comment {
        font-size: var(--app-caption-font-size, 0.6rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .fld-error {
        font-size: var(--app-caption-font-size, 0.6rem);
        color: var(--cds-global-color-red-600, #c92100);
      }
    `
  ]
})
export class DataEditModalComponent {
  readonly open = input(false);
  readonly mode = input<DataEditMode>('insert');
  readonly table = input('');
  readonly columns = input<ColumnMeta[]>([]);
  readonly pkColumns = input<string[]>([]);
  /** update 模式下的原始行值（与 columns 顺序一致） */
  readonly row = input<CellValue[]>([]);

  readonly closed = output<void>();
  readonly submitted = output<number>();

  private readonly api = inject(SqlToolApiService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly fields = signal<FormField[]>([]);

  private lastSignature = '';

  constructor() {
    // 弹窗打开或输入变化时重建表单（按签名判断，避免每次变更检测重置用户输入）
    effect(() => {
      if (!this.open()) return;
      this.initForm();
    });
  }

  /** 依当前 mode/columns/row 初始化表单字段 */
  private initForm(): void {
    const signature = JSON.stringify([
      this.mode(),
      this.table(),
      this.columns().map((c) => c.name),
      this.row()
    ]);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;

    const isInsert = this.mode() === 'insert';
    const row = this.row();
    const next: FormField[] = this.columns().map((column, index) => {
      const raw = row[index] ?? null;
      const enumOptions = parseEnumOptions(column.type);
      const kind = resolveControlKind(column.type);
      // insert：自增列由数据库生成，禁用；update：主键与不可编辑列只读
      const disabled = isInsert ? column.autoIncrement : !column.editable || column.pk;
      return {
        column,
        value: raw === null ? '' : String(raw),
        isNull: raw === null,
        kind,
        options: enumOptions.map((v) => ({ value: v, label: v })),
        disabled,
        error: ''
      };
    });
    this.fields.set(next);
  }

  inputType(field: FormField): string {
    if (field.kind === 'number') return 'number';
    if (field.kind === 'date') return 'date';
    if (field.kind === 'datetime') return 'datetime-local';
    return 'text';
  }

  onNullToggle(field: FormField, checked: boolean): void {
    field.isNull = checked;
    if (checked) field.value = '';
    this.fields.update((list) => [...list]);
  }

  onCancel(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  async onSubmit(): Promise<void> {
    if (this.saving()) return;
    if (!this.validate()) return;

    const isInsert = this.mode() === 'insert';
    this.saving.set(true);
    let affected = 0;
    try {
      if (isInsert) {
        const values: Record<string, CellValue> = {};
        for (const f of this.fields()) {
          if (f.disabled) continue;
          if (f.isNull) {
            values[f.column.name] = null;
          } else if (f.value.trim() === '') {
            // 未填写的可空列交给后端默认值处理
            continue;
          } else {
            values[f.column.name] = coerceValue(f.column, f.value);
          }
        }
        const res = await this.api.insert({ table: this.table(), values });
        affected = res.affectedRows;
        this.notification.success(`新增成功，影响 ${res.affectedRows} 行`);
      } else {
        const row = this.row();
        const pk: Record<string, CellValue> = {};
        const original: Record<string, CellValue> = {};
        const changes: Record<string, CellValue> = {};
        this.pkColumns().forEach((name) => {
          const idx = this.columns().findIndex((c) => c.name === name);
          if (idx >= 0) pk[name] = row[idx] ?? null;
        });
        for (const f of this.fields()) {
          if (f.disabled) continue;
          const idx = this.columns().findIndex((c) => c.name === f.column.name);
          const originalValue = row[idx] ?? null;
          const nextValue: CellValue = f.isNull ? null : coerceValue(f.column, f.value);
          if (String(originalValue ?? '') !== String(nextValue ?? '')) {
            original[f.column.name] = originalValue;
            changes[f.column.name] = nextValue;
          }
        }
        if (Object.keys(changes).length === 0) {
          this.notification.info('没有需要提交的修改');
          this.saving.set(false);
          return;
        }
        const res = await this.api.update({
          table: this.table(),
          pk,
          original,
          changes
        });
        affected = res.affectedRows;
        this.notification.success(`更新成功，影响 ${res.affectedRows} 行`);
      }
      this.submitted.emit(affected);
      this.closed.emit();
    } catch (error) {
      handleAsyncError(error, this.notification, '提交失败');
    } finally {
      this.saving.set(false);
    }
  }

  /** 校验必填与数字合法性 */
  private validate(): boolean {
    let valid = true;
    const list = this.fields();
    for (const f of list) {
      f.error = '';
      if (f.disabled) continue;
      if (f.isNull) {
        if (!f.column.nullable) {
          f.error = '该列不允许为空';
          valid = false;
        }
        continue;
      }
      const trimmed = f.value.trim();
      if (trimmed === '') {
        // insert 模式非空列必须填写；update 模式留空视为非法（避免误置空串）
        if (!f.column.nullable) {
          f.error = '必填项';
          valid = false;
        }
        continue;
      }
      if (f.kind === 'number' && Number.isNaN(Number(trimmed))) {
        f.error = '请输入合法数字';
        valid = false;
      }
    }
    this.fields.set([...list]);
    return valid;
  }
}

/** 按列类型转换输入字符串为提交值 */
function coerceValue(column: ColumnMeta, value: string): CellValue {
  const kind = resolveControlKind(column.type);
  const trimmed = value.trim();
  if (kind === 'number' && trimmed !== '' && !Number.isNaN(Number(trimmed))) {
    return Number(trimmed);
  }
  return value;
}
