import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ClrIcon, ClrModalModule, ClrSpinnerModule } from '@clr/angular';
import { ClrTreeViewModule } from '@clr/angular/data/tree-view';
import { FormsModule } from '@angular/forms';
import { ColumnMeta, MetaResponse, TableMeta, ViewMeta } from './sql-tool.models';

/**
 * 数据库对象树：表/视图分组 → 表/视图 → 字段子节点（库名由窗格标题展示，不重复占层级）。
 * - 双击表名回填 SELECT 语句（tableDblClick）
 * - 点击视图弹窗展示视图定义
 * - 顶部搜索框按表名/字段名过滤
 */
@Component({
  selector: 'app-db-object-tree',
  standalone: true,
  imports: [ClrIcon, ClrTreeViewModule, ClrModalModule, ClrSpinnerModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="obj-tree">
      <div class="tree-search">
        <cds-icon shape="search" size="16"></cds-icon>
        <input
          type="text"
          placeholder="搜索表名 / 字段名…"
          [(ngModel)]="filterText"
          [attr.aria-label]="'搜索表名 / 字段名'"
        />
      </div>

      @if (meta(); as m) {
        <div class="tree-scroll">
          <clr-tree>
            @if (filteredTables().length > 0) {
              <clr-tree-node [clrExpanded]="true">
                <span class="group-label">
                  <cds-icon shape="table" size="14"></cds-icon>
                  表（{{ filteredTables().length }}）
                </span>
                @for (t of filteredTables(); track t.name) {
                  <clr-tree-node [clrExpanded]="false">
                    <span
                      class="table-node"
                      (dblclick)="onTableDblClick(t.name)"
                      title="双击查看表数据"
                    >
                      <cds-icon shape="blocks-group" size="14" class="table-icon"></cds-icon>
                      <span class="node-name">{{ t.name }}</span>
                    </span>
                    @for (c of visibleColumns(t); track c.name) {
                      <clr-tree-node>
                        <span class="column-node">
                          <span class="col-name">{{ c.name }}</span>
                          <span class="col-type">{{ c.type }}</span>
                          @if (c.pk) {
                            <span class="col-key col-key-pk" title="主键">PRI</span>
                          } @else if (c.key) {
                            <span class="col-key" title="索引键 {{ c.key }}">{{ c.key }}</span>
                          }
                          @if (!c.nullable) {
                            <span class="col-notnull" title="NOT NULL">NOT NULL</span>
                          }
                          @if (c.default !== null) {
                            <span class="col-default" title="默认值">= {{ c.default }}</span>
                          }
                          @if (c.comment) {
                            <span class="node-comment" title="{{ c.comment }}">{{
                              c.comment
                            }}</span>
                          }
                        </span>
                      </clr-tree-node>
                    }
                  </clr-tree-node>
                }
              </clr-tree-node>
            }

            @if (filteredViews().length > 0) {
              <clr-tree-node [clrExpanded]="true">
                <span class="group-label">
                  <cds-icon shape="eye" size="14"></cds-icon>
                  视图（{{ filteredViews().length }}）
                </span>
                @for (v of filteredViews(); track v.name) {
                  <clr-tree-node>
                    <span class="view-node" (click)="onViewClick(v)">
                      <cds-icon shape="eye" size="14" class="view-icon"></cds-icon>
                      <span class="node-name">{{ v.name }}</span>
                    </span>
                  </clr-tree-node>
                }
              </clr-tree-node>
            }

            @if (filteredTables().length === 0 && filteredViews().length === 0) {
              <span class="tree-empty">没有匹配的对象</span>
            }
          </clr-tree>
        </div>
      } @else {
        <div class="tree-loading">
          <clr-spinner clrInline clrSmall></clr-spinner>
          元数据加载中…
        </div>
      }
    </div>

    @if (viewDetail(); as v) {
      <clr-modal
        [clrModalOpen]="true"
        [clrModalSize]="'lg'"
        [clrModalClosable]="true"
        (clrModalAlternateClose)="onCloseView()"
      >
        <h3 class="modal-title">
          <cds-icon shape="eye" size="18"></cds-icon>
          视图定义：{{ v.name }}
        </h3>
        <div class="modal-body">
          @if (v.comment) {
            <p class="view-comment">{{ v.comment }}</p>
          }
          <pre class="view-definition">{{ v.definition }}</pre>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" (click)="onCloseView()">关闭</button>
        </div>
      </clr-modal>
    }
  `,
  styles: [
    `
      /* 宿主默认 display: inline，不修复则内部 height: 100% 无法解析，滚动失效 */
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        overflow: hidden;
      }
      .obj-tree {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
      }
      .tree-search {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
        padding: var(--cds-global-space-3, 0.375rem);
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        margin-bottom: var(--cds-global-space-3, 0.375rem);
        color: var(--cds-global-color-gray-600, #565656);
        flex-shrink: 0;
      }
      .tree-search input {
        flex: 1;
        min-width: 0;
        border: none;
        outline: none;
        background: transparent;
        font-size: var(--app-p3-font-size, 0.8rem);
        color: var(--cds-global-color-gray-900, #1a1a1a);
      }
      .tree-scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
      }
      .group-label {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
        font-size: var(--app-p3-font-size, 0.8rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        color: var(--cds-global-color-gray-700, #555555);
      }
      .table-node {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
        cursor: pointer;
        min-width: 0;
        max-width: 100%;
      }
      .table-node:hover {
        color: var(--cds-global-color-blue-700, #004f74);
      }
      .table-icon {
        color: var(--cds-global-color-blue-600, #005678);
        flex-shrink: 0;
      }
      .node-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .view-node {
        display: inline-flex;
        align-items: center;
        gap: var(--cds-global-space-2, 0.25rem);
        cursor: pointer;
        color: var(--cds-global-color-violet-700, #54297b);
        min-width: 0;
        max-width: 100%;
      }
      .view-icon {
        color: var(--cds-global-color-violet-600, #54297b);
        flex-shrink: 0;
      }
      .column-node {
        display: flex;
        align-items: center;
        flex-wrap: nowrap;
        gap: var(--cds-global-space-2, 0.25rem);
        font-size: var(--app-p3-font-size, 0.75rem);
        min-width: 0;
        max-width: 100%;
      }
      .column-node > span {
        white-space: nowrap;
        flex-shrink: 0;
      }
      .col-name {
        font-weight: var(--cds-alias-typography-font-weight-medium, 500);
        color: var(--cds-global-color-gray-900, #1a1a1a);
      }
      .col-type {
        color: var(--cds-global-color-gray-500, #6a6a6a);
        font-size: var(--app-caption-font-size, 0.6rem);
      }
      .column-node > .col-type,
      .column-node > .node-comment {
        flex-shrink: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .col-key {
        font-size: 0.55rem;
        padding: 0 0.25rem;
        border-radius: 0.2rem;
        background: var(--cds-global-color-gray-100, #ececec);
        color: var(--cds-global-color-gray-600, #565656);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .col-key-pk {
        background: var(--cds-global-color-blue-100, #b8def2);
        color: var(--cds-global-color-blue-800, #003b5c);
      }
      .col-notnull {
        font-size: 0.55rem;
        color: var(--cds-global-color-red-600, #c92100);
      }
      .col-default {
        font-size: 0.55rem;
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .node-comment {
        font-size: var(--app-caption-font-size, 0.6rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 120px;
      }
      .tree-empty {
        color: var(--cds-global-color-gray-500, #6a6a6a);
        font-size: var(--app-p3-font-size, 0.75rem);
      }
      .tree-loading {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
        font-size: var(--app-p3-font-size, 0.75rem);
      }
      .view-comment {
        color: var(--cds-global-color-gray-600, #565656);
      }
      .view-definition {
        background: var(--cds-global-color-gray-100, #ececec);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--cds-global-space-5, 0.75rem);
        margin: 0;
        overflow: auto;
        max-height: 60vh;
        font-family: var(--app-font-mono, monospace);
        font-size: var(--app-p3-font-size, 0.75rem);
        white-space: pre-wrap;
        word-break: break-all;
      }
    `
  ]
})
export class DbObjectTreeComponent {
  readonly meta = input<MetaResponse | null>(null);

  readonly tableDblClick = output<string>();

  readonly filterText = signal('');
  readonly viewDetail = signal<ViewMeta | null>(null);

  /** 按关键词过滤表（表名匹配整表保留；字段名匹配仅保留命中字段） */
  readonly filteredTables = computed<TableMeta[]>(() => {
    const m = this.meta();
    if (!m) return [];
    const kw = this.filterText().trim().toLowerCase();
    if (!kw) return m.tables;
    return m.tables
      .map((t) => {
        const nameHit = t.name.toLowerCase().includes(kw);
        if (nameHit) return t;
        const hitCols = t.columns.filter((c) => c.name.toLowerCase().includes(kw));
        return hitCols.length > 0 ? { ...t, columns: hitCols } : null;
      })
      .filter((t): t is TableMeta => t !== null);
  });

  /** 按关键词过滤视图 */
  readonly filteredViews = computed<ViewMeta[]>(() => {
    const m = this.meta();
    if (!m) return [];
    const kw = this.filterText().trim().toLowerCase();
    if (!kw) return m.views;
    return m.views.filter((v) => v.name.toLowerCase().includes(kw));
  });

  /** 表节点展示的字段：无过滤时全部；有过滤时取命中字段 */
  visibleColumns(t: TableMeta): ColumnMeta[] {
    const kw = this.filterText().trim().toLowerCase();
    if (!kw) return t.columns;
    return t.columns.filter((c) => c.name.toLowerCase().includes(kw));
  }

  onTableDblClick(name: string): void {
    this.tableDblClick.emit(name);
  }

  onViewClick(v: ViewMeta): void {
    this.viewDetail.set(v);
  }

  onCloseView(): void {
    this.viewDetail.set(null);
  }
}
