import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  TemplateRef,
  viewChild,
  AfterViewInit,
  OnDestroy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClrDatagrid, ClrDatagridPagination } from '@clr/angular';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { ClrSpinnerModule } from '@clr/angular';
import { StripHtmlPipe } from '../pipes/strip-html.pipe';

export interface DataGridColumn<T = unknown> {
  id: string;
  label: string;
  field?: keyof T;
  width?: string;
  sortable?: boolean;
  template?: TemplateRef<{ $implicit: T }>;
}

export type SelectionType = 'single' | 'multi' | 'none';

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [CommonModule, ClrDatagridModule, ClrSpinnerModule, StripHtmlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="data-table-container">
      @if (loading()) {
        <div class="loading-overlay">
          <clr-spinner clrSmall></clr-spinner>
        </div>
      }
      <clr-datagrid
        #datagrid
        class="datagrid-compact datagrid-overflow-ellipsis"
        [clrDgSelectionType]="selectionType()"
        [(clrDgSelected)]="selectedItems"
        (clrDgRefresh)="onRefresh($event)"
      >
        @for (col of columns(); track col.id) {
          <clr-dg-column
            [style.width]="col.width ?? 'auto'"
            [style.flex]="col.width ? '0 0 ' + col.width : '1 1 0'">
            <span [title]="col.label">{{ col.label }}</span>
          </clr-dg-column>
        }
        @if (actionColumnTemplate()) {
          <clr-dg-column class="action-column-header"></clr-dg-column>
        }

        <clr-dg-row
          *clrDgItems="let item of data()"
          [clrDgItem]="item"
          (click)="onRowClick(item)"
          class="clickable-row"
        >
          @for (col of columns(); track col.id) {
            <clr-dg-cell
              [style.width]="col.width ?? 'auto'"
              [style.flex]="col.width ? '0 0 ' + col.width : '1 1 0'">
              @if (col.template) {
                <ng-container
                  [ngTemplateOutlet]="col.template"
                  [ngTemplateOutletContext]="{ $implicit: item }"
                ></ng-container>
              } @else {
                <span class="cell-text-overflow" [title]="item[col.field!] | stripHtml">{{ item[col.field!] | stripHtml }}</span>
              }
            </clr-dg-cell>
          }
          @if (actionColumnTemplate()) {
            <clr-dg-cell class="action-cell">
              <ng-container
                [ngTemplateOutlet]="actionColumnTemplate()!"
                [ngTemplateOutletContext]="{
                  $implicit: item,
                  requestDelete: requestDeleteRow.bind(this)
                }"
              ></ng-container>
            </clr-dg-cell>
          }
        </clr-dg-row>

        <clr-dg-footer>
          <clr-dg-pagination
            #pagination
            [clrDgPage]="page()"
            [clrDgPageSize]="rowsPerPage()"
            [clrDgTotalItems]="totalItems()"
          >
            <clr-dg-page-size [clrPageSizeOptions]="rowsPerPageOptions()">
              每页行数
            </clr-dg-page-size>
            {{ pagination.firstItem + 1 }} - {{ pagination.lastItem + 1 }} 共 {{ totalItems() }} 条
          </clr-dg-pagination>
        </clr-dg-footer>
      </clr-datagrid>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex !important;
        flex-direction: column !important;
        flex: 1 !important;
        min-height: 0 !important;
        height: 100% !important;
      }
      .data-table-container {
        position: relative;
        flex: 1 !important;
        min-height: 0 !important;
        display: flex;
        flex-direction: column;
      }
      clr-datagrid {
        height: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        flex: 1;
      }
      :host ::ng-deep .datagrid-host {
        flex: 1;
        min-height: 0;
      }
      :host ::ng-deep .datagrid {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
      }
      .loading-overlay {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.8);
        z-index: 10;
      }
      .clickable-row {
        cursor: pointer;
      }
      .clickable-row:hover {
        background-color: var(--app-color-action-100, #0072a30a);
      }
      /* Only target data rows, NOT the header's internal row */
      :host ::ng-deep .datagrid-rows .datagrid-row {
        height: var(--app-datagrid-row-height);
      }
      :host ::ng-deep .datagrid-cell {
        display: flex !important;
        align-items: center !important;
        height: 100%;
        min-width: 0;
        flex-shrink: 0;
      }
      .cell-text-overflow {
        display: block;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        width: 100%;
      }
      :host ::ng-deep .datagrid-row-flex,
      :host ::ng-deep .datagrid-row-scrollable,
      :host ::ng-deep .datagrid-scrolling-cells {
        height: 100%;
        align-items: stretch !important;
        min-width: 0;
      }
      /* Make sure the header and its inner row/columns are all identically sized */
      :host ::ng-deep .datagrid-header,
      :host ::ng-deep .datagrid-header .datagrid-row,
      :host ::ng-deep .datagrid-header .datagrid-column {
        height: calc(var(--app-datagrid-row-height) * 0.75) !important;
        min-height: calc(var(--app-datagrid-row-height) * 0.75) !important;
      }
      :host ::ng-deep .datagrid-header .datagrid-column {
        display: flex !important;
        align-items: center !important;
        justify-content: flex-start !important;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
      }
      /* Fix the inner column flex wrapper to fill the height */
      :host ::ng-deep .datagrid-header .datagrid-column-flex {
        display: flex !important;
        align-items: center !important;
        height: 100% !important;
        width: 100%;
      }
      :host ::ng-deep .datagrid-header .datagrid-column-title {
        display: block;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        width: 100%;
        text-align: left;
      }
      :host ::ng-deep .datagrid-header .datagrid-column .datagrid-column-separator::after {
        height: calc(var(--app-datagrid-row-height) * 0.375) !important;
        top: 50% !important;
        transform: translateY(-50%) !important;
      }
      :host ::ng-deep .datagrid-footer {
        height: calc(var(--app-datagrid-row-height) * 0.75);
        min-height: calc(var(--app-datagrid-row-height) * 0.75);
        padding-top: 0;
        padding-bottom: 0;
        display: flex;
        align-items: center;
      }
      .action-column-header {
        width: 80px;
      }
      :host ::ng-deep .datagrid-row {
        position: relative;
      }
      .action-cell {
        position: absolute !important;
        /* 距行右缘与距行上下缘保持一致（垂直居中时上下边距自动相等） */
        right: var(--app-action-overlay-margin, 0.25rem);
        top: 50%;
        transform: translateY(-50%);
        /* 覆盖上方 ng-deep .datagrid-cell 的 height:100%，使背景收缩为贴合按钮组 */
        height: auto;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transition: opacity var(--app-action-overlay-transition, 0.2s ease),
                    visibility var(--app-action-overlay-transition, 0.2s ease);
        z-index: 2;
        display: flex;
        align-items: center;
        gap: var(--app-action-btn-gap, 0.375rem);
        /* 四边等距包裹按钮组 */
        padding: var(--app-action-overlay-padding, 0.375rem);
        background-color: var(--app-action-overlay-bg, #ffffff);
        border-radius: var(--app-action-btn-radius, 0.25rem);
        /* 覆盖 Clarity 单元格固定列宽，使背景宽度贴合按钮组 */
        width: max-content !important;
        min-width: auto !important;
      }
      .clickable-row:hover .action-cell {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
      }
    `
  ]
})
export class DataTableComponent<T extends { id: string }> implements AfterViewInit, OnDestroy {
  readonly datagrid = viewChild<ClrDatagrid>('datagrid');
  readonly pagination = viewChild<ClrDatagridPagination>('pagination');

  readonly columns = input.required<DataGridColumn<T>[]>();
  readonly actionColumnTemplate = input<
    TemplateRef<{ $implicit: T; requestDelete?: (row: T) => void }> | null | undefined
  >(null);
  readonly requestDelete = input<(row: T) => void>(() => undefined);
  readonly requestDeleteRow = (row: T): void => this.requestDelete()(row);
  readonly data = input.required<T[]>();
  readonly totalItems = input(0);
  readonly page = input(1);
  readonly rowsPerPage = input(15);
  readonly rowsPerPageOptions = input([15, 25, 50]);
  readonly loading = input(false);
  readonly selectionType = input<SelectionType>('none');
  readonly singleSelected = input<T | null>(null);
  readonly multiSelected = input<T[]>([]);

  readonly pageChange = output<number>();
  readonly rowsPerPageChange = output<number>();
  readonly rowClick = output<T>();

  readonly selectedItems: T[] = [];

  private scrollContainer?: HTMLElement;

  constructor() {
    effect(() => {
      this.page();
      this.scrollToTop();
    });
  }

  ngAfterViewInit(): void {
    this.scrollContainer = this.datagrid()?.el.nativeElement.querySelector(
      '.datagrid'
    ) as HTMLElement;
  }

  ngOnDestroy(): void {
    this.scrollContainer = undefined;
  }

  onRefresh(event: { page?: { current?: number; size?: number } }): void {
    if (event.page?.current && event.page.current !== this.page()) {
      this.pageChange.emit(event.page.current);
    }
    const size = event.page?.size;
    if (size && size !== this.rowsPerPage()) {
      this.rowsPerPageChange.emit(size);
    }
  }

  onPageChange(newPage: number): void {
    this.pageChange.emit(newPage);
    this.scrollToTop();
  }

  onRowClick(item: T): void {
    this.rowClick.emit(item);
  }

  private scrollToTop(): void {
    if (this.scrollContainer) {
      this.scrollContainer.scrollTop = 0;
    }
  }
}
