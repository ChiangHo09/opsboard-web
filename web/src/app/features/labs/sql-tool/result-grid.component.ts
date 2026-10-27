import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { ClrIcon, ClrModalModule, ClrSpinnerModule } from '@clr/angular';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { NotificationService } from '../../../core/notify/notification.service';
import { ApiError } from '../../../core/http/api-error';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { DataEditModalComponent } from './data-edit-modal.component';
import { TooltipCellComponent } from '../../../shared/components/tooltip-cell.component';
import { SqlToolApiService } from './sql-tool-api.service';
import {
  CELL_DISPLAY_LIMIT,
  ColumnMeta,
  OPTIMISTIC_LOCK_CONFLICT_CODE,
  QueryResponse,
  ResultSet
} from './sql-tool.models';
import * as XLSX from 'xlsx';

type CellValue = string | number | boolean | null;

/** datagrid 行模型（原始行数组 + 稳定 key） */
interface GridRow {
  key: string;
  /** 在原始 rows 中的下标 */
  index: number;
  values: CellValue[];
}

/** 正在就地编辑的单元格 */
interface EditingCell {
  rowIndex: number;
  colIndex: number;
  value: string;
}

/**
 * 查询结果网格：
 * - 多结果集下拉切换（序号 + 行数 + 耗时）
 * - NULL 灰色斜体、超长值截断 + 点击查看全文、truncated 单元格 tooltip
 * - editable 且列可编辑时双击就地编辑（Enter/失焦提交，Escape 取消）
 * - 多选行后批量更新 / 批量删除；新增行打开 data-edit-modal
 * - 导出 Excel（需 sql:edit 权限），导出后上报导出审计
 */
@Component({
  selector: 'app-result-grid',
  standalone: true,
  imports: [
    FormsModule,
    ClrDatagridModule,
    ClrIcon,
    ClrModalModule,
    ClrSpinnerModule,
    DataEditModalComponent,
    TooltipCellComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="result-grid">
      <div class="grid-toolbar">
        @if (results().length > 1) {
          <div class="result-switch">
            <label class="switch-label" for="result-select">结果集</label>
            <select
              id="result-select"
              class="clr-select clr-select-sm"
              [ngModel]="activeIndex()"
              (ngModelChange)="onActiveIndexChange($event)"
            >
              @for (rs of results(); track rs.index) {
                <option [ngValue]="$index">
                  第 {{ rs.index + 1 }} 条 · {{ rs.rowCount }} 行 · {{ rs.elapsedMs }} ms
                </option>
              }
            </select>
          </div>
        }
        @if (current(); as rs) {
          <span class="meta-chip">
            {{ rs.write ? '影响 ' + (rs.affectedRows ?? rs.rowCount) + ' 行' : rs.rowCount + ' 行' }}
          </span>
          <span class="meta-chip">{{ rs.elapsedMs }} ms</span>
          @if (rs.truncated) {
            <span class="meta-chip meta-chip-warn" title="结果超过单次返回上限，仅展示部分数据">
              <cds-icon shape="warning-standard" size="12"></cds-icon>
              结果已截断（最多 500 行）
            </span>
          }
        }
        <div class="toolbar-spacer"></div>
        @if (editable() && current()) {
          <button type="button" class="btn btn-outline btn-sm" (click)="onOpenInsert()">
            <cds-icon shape="plus" size="14"></cds-icon>
            新增行
          </button>
        }
        @if (canExport() && current()) {
          <button type="button" class="btn btn-outline btn-sm" (click)="onExportExcel()">
            <cds-icon shape="download" size="14"></cds-icon>
            导出 Excel
          </button>
        }
      </div>

      @if (selectedRows().length > 0 && editable()) {
        <div class="batch-toolbar">
          <span class="batch-count">已选 {{ selectedRows().length }} 行</span>
          <button type="button" class="btn btn-sm btn-outline" (click)="onOpenBulkUpdate()">
            <cds-icon shape="edit" size="14"></cds-icon>
            批量更新
          </button>
          <button type="button" class="btn btn-sm btn-danger-outline" (click)="onOpenBulkDelete()">
            <cds-icon shape="trash" size="14"></cds-icon>
            批量删除
          </button>
          <button type="button" class="btn btn-sm btn-link" (click)="onClearSelection()">
            取消选择
          </button>
        </div>
      }

      @if (loading()) {
        <div class="grid-loading">
          <clr-spinner clrSmall></clr-spinner>
          <span>查询执行中…</span>
        </div>
      } @else if (cancelled()) {
        <div class="grid-empty">
          <cds-icon shape="ban" size="24"></cds-icon>
          <p>查询已取消</p>
        </div>
      } @else if (!current()) {
        <clr-datagrid class="datagrid-compact sql-result-grid placeholder-grid">
          @for (col of placeholderColumns; track col) {
            <clr-dg-column>
              <span class="col-head">
                <span class="placeholder-head"></span>
              </span>
            </clr-dg-column>
          }
          @for (row of placeholderRows; track row) {
            <clr-dg-row>
              @for (col of placeholderColumns; track col) {
                <clr-dg-cell>
                  <span class="placeholder-bar" [style.width.%]="placeholderWidth(col, row)"></span>
                </clr-dg-cell>
              }
            </clr-dg-row>
          }
          <clr-dg-footer>
            <span class="placeholder-hint">
              <cds-icon shape="search" size="12"></cds-icon>
              输入 SQL 并执行，结果将显示在这里
            </span>
          </clr-dg-footer>
        </clr-datagrid>
      } @else if (current()!.write) {
        <div class="grid-empty">
          <cds-icon shape="success-standard" size="24"></cds-icon>
          <p>执行成功，影响 {{ current()!.affectedRows ?? current()!.rowCount }} 行</p>
        </div>
      } @else if (current()!.rows.length === 0) {
        <div class="grid-empty">
          <cds-icon shape="info-standard" size="24"></cds-icon>
          <p>查询成功，但没有返回任何数据</p>
        </div>
      } @else {
        <clr-datagrid
          class="datagrid-compact sql-result-grid"
          [clrDgSelectionType]="editable() ? 'multi' : 'none'"
          [clrDgSelected]="selectedRows()"
          (clrDgSelectedChange)="onSelectionChange($event)"
        >
          @for (col of current()!.columns; track col.name) {
            <clr-dg-column class="result-col">
              <span class="col-head">
                <span class="col-head-name">{{ col.name }}</span>
                @if (col.pk) {
                  <cds-icon shape="key" size="12" solid class="col-head-pk" title="主键"></cds-icon>
                } @else if (col.key) {
                  <span class="col-head-key" title="索引键 {{ col.key }}">{{ col.key }}</span>
                }
                @if (col.autoIncrement) {
                  <span class="col-head-key" title="自增">AI</span>
                }
              </span>
            </clr-dg-column>
          }

          <clr-dg-row *clrDgItems="let row of gridRows(); trackBy: trackByRow" [clrDgItem]="row">
            @for (col of current()!.columns; track col.name; let ci = $index) {
              <clr-dg-cell class="result-col">
                @if (isEditing(row.index, ci)) {
                  <input
                    class="cell-editor"
                    type="text"
                    [ngModel]="editingCell()!.value"
                    (ngModelChange)="onEditingValueChange($event)"
                    (keydown.enter)="commitEdit($event)"
                    (keydown.escape)="cancelEdit($event)"
                    (blur)="commitEdit($event)"
                  />
                } @else if (row.values[ci] === null) {
                  <span class="cell-null">&lt;null&gt;</span>
                } @else if (isLongValue(row.values[ci])) {
                  <span
                    class="cell-long"
                    title="超长内容已截断"
                    (click)="onShowFullValue(row.values[ci], $event)"
                  >
                    {{ shortValue(row.values[ci]) }}
                  </span>
                } @else {
                  <app-tooltip-cell
                    [class.cell-editable]="isCellEditable(col)"
                    [attr.title]="isCellEditable(col) ? '双击编辑' : ''"
                    (dblclick)="onCellDblClick(row, ci)"
                  >
                    <span class="cell-text">{{ row.values[ci] }}</span>
                  </app-tooltip-cell>
                }
              </clr-dg-cell>
            }
          </clr-dg-row>

          <clr-dg-footer>
            @if (current()!.truncated) {
              <span class="footer-hint">结果已截断，仅展示前 500 行</span>
            }
            {{ current()!.rowCount }} 行 · {{ current()!.elapsedMs }} ms
          </clr-dg-footer>
        </clr-datagrid>
      }
    </div>

    <!-- 单元格全文 -->
    @if (fullValue() !== null) {
      <clr-modal
        [clrModalOpen]="true"
        [clrModalSize]="'lg'"
        [clrModalClosable]="true"
        (clrModalAlternateClose)="fullValue.set(null)"
      >
        <h3 class="modal-title">单元格内容</h3>
        <div class="modal-body">
          <pre class="full-value">{{ fullValue() }}</pre>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" (click)="fullValue.set(null)">关闭</button>
        </div>
      </clr-modal>
    }

    <!-- 批量更新 -->
    @if (bulkUpdateOpen()) {
      <clr-modal
        [clrModalOpen]="true"
        [clrModalSize]="'md'"
        [clrModalClosable]="true"
        (clrModalAlternateClose)="bulkUpdateOpen.set(false)"
      >
        <h3 class="modal-title">批量更新（{{ selectedRows().length }} 行）</h3>
        <div class="modal-body">
          <p class="modal-hint">将选中行的指定列统一设置为同一个值。</p>
          <div class="form-row">
            <label class="form-label" for="bulk-col">目标列</label>
            <select
              id="bulk-col"
              class="clr-select"
              [ngModel]="bulkUpdateColumn()"
              (ngModelChange)="onBulkColumnChange($event)"
            >
              <option value="">请选择列</option>
              @for (col of editableColumns(); track col.name) {
                <option [value]="col.name">{{ col.name }}（{{ col.type }}）</option>
              }
            </select>
          </div>
          <div class="form-row">
            <label class="form-label" for="bulk-val">新值</label>
            <input
              id="bulk-val"
              class="clr-input"
              type="text"
              [ngModel]="bulkUpdateValue()"
              (ngModelChange)="bulkUpdateValue.set($event)"
              [disabled]="bulkUpdateNull()"
              placeholder="输入新值"
            />
          </div>
          <label class="null-toggle">
            <input
              type="checkbox"
              [ngModel]="bulkUpdateNull()"
              (ngModelChange)="bulkUpdateNull.set($event)"
            />
            置为 NULL
          </label>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" (click)="bulkUpdateOpen.set(false)">
            取消
          </button>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="busy()"
            (click)="onSubmitBulkUpdate()"
          >
            {{ busy() ? '提交中…' : '提交' }}
          </button>
        </div>
      </clr-modal>
    }

    <!-- 批量删除确认 -->
    @if (bulkDeleteOpen()) {
      <clr-modal
        [clrModalOpen]="true"
        [clrModalSize]="'sm'"
        [clrModalClosable]="true"
        (clrModalAlternateClose)="bulkDeleteOpen.set(false)"
      >
        <h3 class="modal-title">确认删除</h3>
        <div class="modal-body">
          <p class="modal-hint">
            即将删除 {{ selectedRows().length }} 行数据，该操作不可撤销，是否继续？
          </p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" (click)="bulkDeleteOpen.set(false)">
            取消
          </button>
          <button
            type="button"
            class="btn btn-danger"
            [disabled]="busy()"
            (click)="onSubmitBulkDelete()"
          >
            {{ busy() ? '删除中…' : '确认删除' }}
          </button>
        </div>
      </clr-modal>
    }

    <app-data-edit-modal
      [open]="insertOpen()"
      mode="insert"
      [table]="tableName()"
      [columns]="current()?.columns ?? []"
      [pkColumns]="pkColumns()"
      (closed)="insertOpen.set(false)"
      (submitted)="onWriteSuccess()"
    />
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
      }
      .result-grid {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        gap: var(--cds-global-space-3, 0.375rem);
      }
      .grid-toolbar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--cds-global-space-3, 0.375rem);
      }
      .grid-toolbar .btn {
        margin: 0;
      }
      .toolbar-spacer {
        flex: 1;
      }
      .result-switch {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
      }
      .switch-label {
        font-size: var(--app-p3-font-size, 0.75rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .result-switch .clr-select {
        min-width: 200px;
      }
      .meta-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.2rem;
        font-size: var(--app-caption-font-size, 0.65rem);
        padding: 0.05rem 0.4rem;
        border-radius: 0.2rem;
        background: var(--cds-global-color-gray-100, #ececec);
        color: var(--cds-global-color-gray-700, #555555);
      }
      .meta-chip-warn {
        background: var(--cds-global-color-yellow-100, #fbf3d1);
        color: var(--cds-global-color-yellow-800, #7a5b00);
      }
      .batch-toolbar {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
        padding: var(--cds-global-space-2, 0.25rem) var(--cds-global-space-3, 0.375rem);
        background: var(--cds-global-color-blue-50, #e8f4fa);
        border: 1px solid var(--cds-global-color-blue-200, #90c6dd);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
      }
      .batch-toolbar .btn {
        margin: 0;
      }
      .batch-count {
        font-size: var(--app-p3-font-size, 0.75rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        color: var(--cds-global-color-blue-800, #003b5c);
      }
      .grid-loading,
      .grid-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--cds-global-space-3, 0.375rem);
        flex: 1;
        min-height: 160px;
        color: var(--cds-global-color-gray-600, #565656);
        font-size: var(--app-p3-font-size, 0.8rem);
      }
      .grid-loading {
        flex-direction: row;
      }
      .grid-empty p {
        margin: 0;
      }
      clr-datagrid {
        flex: 1;
        min-height: 0;
      }
      .col-head {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        white-space: nowrap;
      }
      /* 未查询时的占位网格：灰条模拟列头与数据行，避免结果区空白 */
      .placeholder-head {
        display: inline-block;
        width: 3.5rem;
        height: 0.55rem;
        border-radius: 0.15rem;
        background: var(--cds-global-color-gray-300, #b3b3b3);
      }
      .placeholder-bar {
        display: inline-block;
        height: 0.5rem;
        border-radius: 0.15rem;
        background: var(--cds-global-color-gray-100, #ececec);
      }
      .placeholder-grid .placeholder-hint {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .col-head-name {
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .col-head-pk {
        color: var(--cds-global-color-yellow-700, #b98b00);
      }
      .col-head-key {
        font-size: 0.55rem;
        padding: 0 0.2rem;
        border-radius: 0.2rem;
        background: var(--cds-global-color-gray-100, #ececec);
        color: var(--cds-global-color-gray-600, #565656);
      }
      :host ::ng-deep .sql-result-grid .datagrid-cell {
        min-width: 0;
        overflow: hidden;
      }
      /* 列宽：以 Clarity 计算出的内容宽度为准（flex-grow: 0），超长列用 max-width 封顶，配合 TooltipCell 溢出省略 + tooltip */
      :host ::ng-deep .sql-result-grid .result-col {
        flex: 0 1 auto;
        max-width: 320px;
      }
      :host ::ng-deep .sql-result-grid .result-col .tooltip-cell,
      :host ::ng-deep .sql-result-grid .result-col .cell-text {
        display: flex;
        align-items: center;
        height: 100%;
        min-width: 0;
      }
      .cell-null {
        color: var(--cds-global-color-gray-500, #6a6a6a);
        font-style: italic;
      }
      .cell-long {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        cursor: pointer;
        text-decoration: underline dotted;
        color: var(--cds-global-color-blue-700, #004f74);
      }
      .cell-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cell-editable {
        cursor: cell;
      }
      .cell-editor {
        width: 100%;
        border: 1px solid var(--cds-global-color-blue-500, #0072a3);
        border-radius: 0.15rem;
        padding: 0 0.2rem;
        font-size: inherit;
        outline: none;
      }
      .footer-hint {
        margin-right: var(--cds-global-space-3, 0.375rem);
        color: var(--cds-global-color-yellow-800, #7a5b00);
      }
      .full-value {
        margin: 0;
        max-height: 60vh;
        overflow: auto;
        white-space: pre-wrap;
        word-break: break-all;
        font-family: var(--app-font-mono, monospace);
        font-size: var(--app-p3-font-size, 0.75rem);
        background: var(--cds-global-color-gray-100, #ececec);
        padding: var(--cds-global-space-4, 0.6rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
      }
      .modal-hint {
        color: var(--cds-global-color-gray-600, #565656);
        font-size: var(--app-p3-font-size, 0.8rem);
      }
      .form-row {
        display: grid;
        grid-template-columns: 100px 1fr;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
        margin-bottom: var(--cds-global-space-3, 0.375rem);
      }
      .form-label {
        font-size: var(--app-p3-font-size, 0.8rem);
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
      }
      .null-toggle {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
        font-size: var(--app-caption-font-size, 0.65rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
    `
  ]
})
export class ResultGridComponent {
  readonly response = input<QueryResponse | null>(null);
  readonly loading = input(false);
  readonly cancelled = input(false);
  readonly editable = input(false);

  /** 写操作成功后通知父组件重新执行当前 SQL */
  readonly reload = output<void>();

  private readonly api = inject(SqlToolApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  readonly activeIndex = signal(0);
  readonly fullValue = signal<string | null>(null);
  readonly editingCell = signal<EditingCell | null>(null);
  readonly insertOpen = signal(false);
  readonly bulkUpdateOpen = signal(false);
  readonly bulkDeleteOpen = signal(false);
  readonly bulkUpdateColumn = signal('');
  readonly bulkUpdateValue = signal('');
  readonly bulkUpdateNull = signal(false);
  readonly busy = signal(false);

  /** 当前结果集的选中行（与 datagrid 双向同步） */
  readonly selectedRows = signal<GridRow[]>([]);

  readonly results = computed<ResultSet[]>(() => this.response()?.results ?? []);

  readonly current = computed<ResultSet | null>(() => {
    const list = this.results();
    if (list.length === 0) return null;
    return list[Math.min(this.activeIndex(), list.length - 1)] ?? null;
  });

  readonly gridRows = computed<GridRow[]>(() => {
    const rs = this.current();
    if (!rs) return [];
    return rs.rows.map((values, index) => ({
      key: `${rs.index}-${index}`,
      index,
      values
    }));
  });

  readonly tableName = computed(() => this.response()?.table ?? '');

  readonly pkColumns = computed(() => this.response()?.pkColumns ?? []);

  /** 可编辑列 */
  readonly editableColumns = computed<ColumnMeta[]>(() => {
    const cols = this.current()?.columns ?? [];
    return cols.filter((c) => c.editable);
  });

  readonly canExport = computed(() => this.auth.hasPermission(PERMISSIONS.SQL_EDIT));

  readonly trackByRow = (_index: number, row: GridRow): string => row.key;

  /** 未查询时占位网格的列数（仅用于骨架展示） */
  readonly placeholderColumns = [0, 1, 2, 3, 4];
  /** 未查询时占位网格的行数（仅用于骨架展示） */
  readonly placeholderRows = [0, 1, 2, 3, 4];

  /** 占位灰条宽度：按行列错开，模拟真实数据行的长短不齐 */
  placeholderWidth(col: number, row: number): number {
    const widths = [45, 70, 55, 80, 60];
    return widths[(col + row) % widths.length];
  }

  isCellEditable(col: ColumnMeta): boolean {
    return this.editable() && col.editable;
  }

  isLongValue(value: CellValue): boolean {
    return typeof value === 'string' && value.length > CELL_DISPLAY_LIMIT;
  }

  shortValue(value: CellValue): string {
    const text = String(value);
    return text.length > CELL_DISPLAY_LIMIT ? `${text.slice(0, CELL_DISPLAY_LIMIT)}…` : text;
  }

  onShowFullValue(value: CellValue, event: Event): void {
    event.stopPropagation();
    this.fullValue.set(String(value));
  }

  onActiveIndexChange(index: number): void {
    this.activeIndex.set(index);
    this.onClearSelection();
    this.editingCell.set(null);
  }

  onClearSelection(): void {
    this.selectedRows.set([]);
  }

  /** datagrid 选择变化（单击行/表头 checkbox）时同步 selectedRows */
  onSelectionChange(rows: GridRow[]): void {
    this.selectedRows.set(rows ?? []);
  }

  // ───────────── 就地编辑 ─────────────

  isEditing(rowIndex: number, colIndex: number): boolean {
    const cell = this.editingCell();
    return !!cell && cell.rowIndex === rowIndex && cell.colIndex === colIndex;
  }

  onCellDblClick(row: GridRow, colIndex: number): void {
    const cols = this.current()?.columns ?? [];
    const col = cols[colIndex];
    if (!col || !this.isCellEditable(col)) return;
    const raw = row.values[colIndex];
    this.editingCell.set({
      rowIndex: row.index,
      colIndex,
      value: raw === null ? '' : String(raw)
    });
  }

  onEditingValueChange(value: string): void {
    const cell = this.editingCell();
    if (!cell) return;
    this.editingCell.set({ ...cell, value });
  }

  cancelEdit(event?: Event): void {
    event?.stopPropagation();
    this.editingCell.set(null);
  }

  async commitEdit(event?: Event): Promise<void> {
    event?.stopPropagation();
    const cell = this.editingCell();
    const rs = this.current();
    if (!cell || !rs) return;
    this.editingCell.set(null);

    const col = rs.columns[cell.colIndex];
    const row = rs.rows[cell.rowIndex];
    if (!col || !row) return;

    const originalValue = row[cell.colIndex] ?? null;
    const nextValue: CellValue = cell.value.trim() === '' ? null : coerceCellValue(col, cell.value);

    if (String(originalValue ?? '') === String(nextValue ?? '')) return;
    if (nextValue === null && !col.nullable) {
      this.notification.warning(`字段 ${col.name} 不允许为空`);
      return;
    }

    await this.persistUpdate(row, { [col.name]: nextValue }, { [col.name]: originalValue });
  }

  // ───────────── 写操作 ─────────────

  private buildPk(row: CellValue[]): Record<string, CellValue> {
    const cols = this.current()?.columns ?? [];
    const pk: Record<string, CellValue> = {};
    for (const name of this.pkColumns()) {
      const idx = cols.findIndex((c) => c.name === name);
      if (idx >= 0) pk[name] = row[idx] ?? null;
    }
    return pk;
  }

  /** 单行更新：pk 定位，original 供后端乐观锁校验 */
  private async persistUpdate(
    row: CellValue[],
    changes: Record<string, CellValue>,
    originals: Record<string, CellValue>
  ): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.update({
        table: this.tableName(),
        pk: this.buildPk(row),
        original: { ...originals, ...this.versionOriginal(row) },
        changes
      });
      this.notification.success('更新成功');
      this.onWriteSuccess();
    } catch (error) {
      this.handleWriteError(error);
    } finally {
      this.busy.set(false);
    }
  }

  /** 有 version 列时把原 version 一并放入 original，供后端乐观锁校验 */
  private versionOriginal(row: CellValue[]): Record<string, CellValue> {
    if (!this.response()?.hasVersion) return {};
    const cols = this.current()?.columns ?? [];
    const idx = cols.findIndex((c) => c.name === 'version');
    return idx >= 0 ? { version: row[idx] ?? null } : {};
  }

  onOpenInsert(): void {
    this.insertOpen.set(true);
  }

  onOpenBulkUpdate(): void {
    this.bulkUpdateColumn.set('');
    this.bulkUpdateValue.set('');
    this.bulkUpdateNull.set(false);
    this.bulkUpdateOpen.set(true);
  }

  onBulkColumnChange(name: string): void {
    this.bulkUpdateColumn.set(name);
  }

  onOpenBulkDelete(): void {
    this.bulkDeleteOpen.set(true);
  }

  async onSubmitBulkUpdate(): Promise<void> {
    const column = this.bulkUpdateColumn();
    if (!column) {
      this.notification.warning('请选择要更新的列');
      return;
    }
    const rs = this.current();
    if (!rs) return;
    const colIdx = rs.columns.findIndex((c) => c.name === column);
    const col = rs.columns[colIdx];
    if (!col) return;

    const value: CellValue = this.bulkUpdateNull()
      ? null
      : coerceCellValue(col, this.bulkUpdateValue());
    if (value === null && !col.nullable) {
      this.notification.warning(`字段 ${column} 不允许为空`);
      return;
    }

    this.busy.set(true);
    try {
      const pks = this.selectedRows().map((r) => this.buildPk(r.values));
      const res = await this.api.bulkUpdate({
        table: this.tableName(),
        pks,
        changes: { [column]: value }
      });
      this.notification.success(`已更新 ${res.affectedRows} 行`);
      this.bulkUpdateOpen.set(false);
      this.onWriteSuccess();
    } catch (error) {
      this.handleWriteError(error);
    } finally {
      this.busy.set(false);
    }
  }

  async onSubmitBulkDelete(): Promise<void> {
    this.busy.set(true);
    try {
      const pks = this.selectedRows().map((r) => this.buildPk(r.values));
      const res = await this.api.delete({ table: this.tableName(), pks });
      this.notification.success(`已删除 ${res.affectedRows} 行`);
      this.bulkDeleteOpen.set(false);
      this.onWriteSuccess();
    } catch (error) {
      this.handleWriteError(error);
    } finally {
      this.busy.set(false);
    }
  }

  onWriteSuccess(): void {
    this.onClearSelection();
    this.reload.emit();
  }

  private handleWriteError(error: unknown): void {
    if (error instanceof ApiError && error.code === OPTIMISTIC_LOCK_CONFLICT_CODE) {
      this.notification.warning('数据已被其他用户修改，请刷新后重试');
      return;
    }
    handleAsyncError(error, this.notification, '操作失败');
  }

  // ───────────── 导出 Excel ─────────────

  async onExportExcel(): Promise<void> {
    const rs = this.current();
    if (!rs) return;
    const header = rs.columns.map((c) => c.name);
    const body = rs.rows.map((row) => row.map((v) => (v === null ? '' : v)));
    const sheet = XLSX.utils.aoa_to_sheet([header, ...body]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Result');
    const table = this.tableName() || 'query';
    XLSX.writeFile(book, `${table}_${timestamp()}.xlsx`);

    try {
      await this.api.exportAudit({
        table: this.tableName(),
        rowCount: rs.rowCount,
        resultIndex: rs.index
      });
    } catch {
      // 审计上报失败不阻塞导出流程
    }
    this.notification.success('已导出 Excel');
  }
}

/** 导出文件名时间戳：YYYYMMDD-HHmmss */
function timestamp(): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/** 依列类型把输入字符串转换为提交值 */
function coerceCellValue(column: ColumnMeta, value: string): CellValue {
  const t = column.type.toLowerCase();
  const numeric =
    /^(tiny|small|medium|big)?int\b|^decimal|^numeric|^float|^double|^real|^bit\b/.test(t);
  const trimmed = value.trim();
  if (numeric && trimmed !== '' && !Number.isNaN(Number(trimmed))) {
    return Number(trimmed);
  }
  return value;
}
