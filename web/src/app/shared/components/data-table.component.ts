import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EmbeddedViewRef,
  NgZone,
  OnDestroy,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
  AfterViewInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClrCommonStringsService, ClrDatagrid, ClrDatagridPagination, ClrIcon } from '@clr/angular';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { ClrSpinnerModule } from '@clr/angular';
import { StripHtmlPipe } from '../pipes/strip-html.pipe';
import { TooltipCellComponent } from './tooltip-cell.component';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../utils/error-handler';

export interface DataGridColumn<T = unknown> {
  id: string;
  label: string;
  field?: keyof T;
  width?: string;
  sortable?: boolean;
  template?: TemplateRef<{ $implicit: T }>;
}

export interface RowActionMutateOptions {
  successMessage?: string;
  errorMessage?: string;
}

export interface RowActionContext<T> {
  $implicit: T;
  requestDelete?: (row: T) => void;
  openDetail?: (row: T) => void;
  reloadData?: () => void;
  mutate: (mutation: () => Promise<unknown>, options?: RowActionMutateOptions) => Promise<void>;
}

export type SelectionType = 'single' | 'multi' | 'none';

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [CommonModule, ClrDatagridModule, ClrIcon, ClrSpinnerModule, StripHtmlPipe, TooltipCellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="data-table-container" #container>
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
          <clr-dg-column [style.width]="col.width ?? 'auto'" [style.flex]="colFlex(col)">
            <app-tooltip-cell>{{ col.label }}</app-tooltip-cell>
          </clr-dg-column>
        }

        <clr-dg-placeholder>{{ placeholder() }}</clr-dg-placeholder>

        <clr-dg-row
          *clrDgItems="let item of data(); trackBy: trackByRowId"
          [clrDgItem]="item"
          (click)="onRowClick(item)"
          class="clickable-row"
        >
          @for (col of columns(); track col.id) {
            <clr-dg-cell [style.width]="col.width ?? 'auto'" [style.flex]="colFlex(col)">
              <app-tooltip-cell>
                @if (col.template) {
                  <ng-container
                    [ngTemplateOutlet]="col.template"
                    [ngTemplateOutletContext]="{ $implicit: item }"
                  ></ng-container>
                } @else {
                  {{ item[col.field!] | stripHtml }}
                }
              </app-tooltip-cell>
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
            <div class="pagination-list pagination-list-persistent">
              <button
                type="button"
                class="pagination-first"
                [disabled]="page() <= 1"
                (click)="goToPage(1)"
                [attr.aria-label]="commonStrings.keys.firstPage"
              >
                <span class="clr-sr-only">{{ commonStrings.keys.firstPage }}</span>
                <cds-icon shape="step-forward-2" direction="down"></cds-icon>
              </button>
              <button
                type="button"
                class="pagination-previous"
                [disabled]="page() <= 1"
                (click)="goToPage(page() - 1)"
                [attr.aria-label]="commonStrings.keys.previousPage"
              >
                <span class="clr-sr-only">{{ commonStrings.keys.previousPage }}</span>
                <cds-icon shape="angle" direction="left"></cds-icon>
              </button>
              <div class="pagination-current-page">
                <span>{{ page() }}</span> / <span>{{ lastPage() }}</span>
              </div>
              <button
                type="button"
                class="pagination-next"
                [disabled]="page() >= lastPage()"
                (click)="goToPage(page() + 1)"
                [attr.aria-label]="commonStrings.keys.nextPage"
              >
                <span class="clr-sr-only">{{ commonStrings.keys.nextPage }}</span>
                <cds-icon shape="angle" direction="right"></cds-icon>
              </button>
              <button
                type="button"
                class="pagination-last"
                [disabled]="page() >= lastPage()"
                (click)="goToPage(lastPage())"
                [attr.aria-label]="commonStrings.keys.lastPage"
              >
                <span class="clr-sr-only">{{ commonStrings.keys.lastPage }}</span>
                <cds-icon shape="step-forward-2" direction="up"></cds-icon>
              </button>
            </div>
          </clr-dg-pagination>
        </clr-dg-footer>
      </clr-datagrid>

      <div
        #actionOverlay
        class="row-action-overlay"
        [class.row-action-overlay--visible]="overlayVisible"
        (mouseenter)="onOverlayEnter()"
        (mouseleave)="onOverlayLeave()"
        (click)="$event.stopPropagation()"
      >
        <ng-container #overlayOutlet></ng-container>
      </div>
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
        overflow-x: hidden;
      }
      /* Clarity 内部行/表头容器的宽度必须由外层约束决定：否则列的百分比 flex-basis 会与内容宽度互相撑开，导致列宽超出容器、末列溢出 */
      :host ::ng-deep .datagrid-table,
      :host ::ng-deep .datagrid-header,
      :host ::ng-deep .datagrid-rows,
      :host ::ng-deep .datagrid-row-master,
      :host ::ng-deep .datagrid-row-scrollable {
        min-width: 0 !important;
      }
      :host ::ng-deep .datagrid-table,
      :host ::ng-deep .datagrid-header,
      :host ::ng-deep .datagrid-rows {
        width: 100% !important;
      }
      :host ::ng-deep .datagrid-row-master,
      :host ::ng-deep .datagrid-row-scrollable {
        flex: 1 1 0 !important;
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
      :host ::ng-deep .clickable-row:hover {
        background-color: var(--app-color-action-100, #0072a30a);
      }
      :host ::ng-deep .datagrid-rows .datagrid-row {
        height: var(--app-datagrid-row-height);
      }
      :host ::ng-deep .datagrid-cell {
        display: flex !important;
        align-items: center !important;
        height: 100%;
        min-width: 0 !important;
        flex-shrink: 0;
      }
      :host ::ng-deep .datagrid-row-flex,
      :host ::ng-deep .datagrid-row-scrollable,
      :host ::ng-deep .datagrid-scrolling-cells {
        height: 100%;
        align-items: stretch !important;
        min-width: 0;
      }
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
        min-width: 0 !important;
      }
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
      /* 表头行与分页 footer 默认被 Clarity 用 --clr-thead-bgcolor 填充，这里统一置为透明；
         footer 渲染在 .datagrid 之外（clr-datagrid 的直接子节点），选择器不能带 .datagrid 前缀 */
      :host ::ng-deep .datagrid .datagrid-header .datagrid-row,
      :host ::ng-deep .datagrid .datagrid-header .datagrid-row:hover,
      :host ::ng-deep .datagrid .datagrid-header .datagrid-column,
      :host ::ng-deep .datagrid .datagrid-header .datagrid-row .datagrid-row-sticky,
      :host ::ng-deep .datagrid .datagrid-header .datagrid-row .datagrid-pinned-cells,
      :host ::ng-deep .datagrid-footer {
        background-color: transparent;
      }
      :host ::ng-deep clr-dg-pagination > .pagination-list {
        display: none;
      }
      .pagination-list-persistent {
        display: inline-flex;
        align-items: center;
        vertical-align: middle;
        margin-left: var(--clr-base-gap-s);
      }
      .pagination-current-page {
        margin: 0 var(--clr-base-gap-xs, 0.25rem);
        font-size: var(--clr-base-typography-font-size-default, 0.65rem);
        color: var(--cds-global-color-gray-700, #555555);
        display: inline-flex;
        align-items: center;
        gap: 0.15rem;
      }
    `
  ]
})
export class DataTableComponent<T extends { id: string }> implements AfterViewInit, OnDestroy {
  readonly datagrid = viewChild<ClrDatagrid>('datagrid');
  readonly pagination = viewChild<ClrDatagridPagination>('pagination');
  private readonly container = viewChild<ElementRef<HTMLElement>>('container');
  private readonly actionOverlay = viewChild<ElementRef<HTMLElement>>('actionOverlay');
  private readonly overlayOutlet = viewChild('overlayOutlet', { read: ViewContainerRef });

  readonly columns = input.required<DataGridColumn<T>[]>();
  readonly actionColumnTemplate = input<
    TemplateRef<RowActionContext<T>> | TemplateRef<Omit<RowActionContext<T>, 'mutate'>> | null | undefined
  >(null);
  readonly requestDelete = input<(row: T) => void>(() => undefined);
  readonly requestDeleteRow = (row: T): void => this.requestDelete()(row);
  readonly openDetailRow = input<(row: T) => void>(() => undefined);
  readonly openDetailRowFn = (row: T): void => this.openDetailRow()(row);
  readonly reloadDataFn = input<() => void>(() => undefined);
  readonly data = input.required<T[]>();
  readonly totalItems = input(0);
  readonly page = input(1);
  readonly rowsPerPage = input(15);
  readonly rowsPerPageOptions = input([15, 25, 50]);
  readonly loading = input(false);
  readonly placeholder = input('暂无数据');
  readonly selectionType = input<SelectionType>('none');
  readonly singleSelected = input<T | null>(null);
  readonly multiSelected = input<T[]>([]);

  readonly lastPage = computed(() => Math.max(1, Math.ceil(this.totalItems() / this.rowsPerPage())));

  protected readonly trackByRowId = (_index: number, item: T): string => item.id;

  /**
   * 百分比列宽以 flex-basis 百分比占位并允许收缩（flex-shrink: 1），避免内边距叠加后总宽超出容器导致末列溢出；
   * 非百分比宽度（如 px）保持固定 basis 不可伸缩。
   */
  colFlex(col: DataGridColumn<T>): string {
    if (!col.width) {
      return '1 1 0';
    }
    const w = col.width.trim();
    if (w.endsWith('%')) {
      const pct = parseFloat(w);
      return Number.isFinite(pct) && pct > 0 ? `0 1 ${w}` : '1 1 0';
    }
    return `0 0 ${w}`;
  }

  readonly pageChange = output<number>();
  readonly rowsPerPageChange = output<number>();
  readonly rowClick = output<T>();

  readonly selectedItems: T[] = [];

  overlayVisible = false;

  readonly commonStrings = inject(ClrCommonStringsService);

  private readonly notification = inject(NotificationService);
  private readonly ngZone = inject(NgZone);
  private readonly cdr = inject(ChangeDetectorRef);
  private scrollContainer?: HTMLElement;
  private datagridEl?: HTMLElement;
  private currentEmbeddedView?: EmbeddedViewRef<unknown>;
  private currentItem?: T;
  private hideTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      this.page();
      this.scrollToTop();
    });

    effect(() => {
      const items = this.data();
      this.cdr.markForCheck();
      // overlay 当前指向的行对象已不在新数据中时，销毁陈旧 embedded view 并隐藏
      if (this.currentItem !== undefined && !items.includes(this.currentItem)) {
        this.invalidateOverlay();
      }
    });
  }

  ngAfterViewInit(): void {
    this.scrollContainer = this.datagrid()?.el.nativeElement.querySelector(
      '.datagrid'
    ) as HTMLElement;
    this.datagridEl = this.datagrid()?.el.nativeElement as HTMLElement;

    this.setupRowHoverListeners();
  }

  ngOnDestroy(): void {
    this.scrollContainer = undefined;
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }
    if (this.currentEmbeddedView) {
      this.currentEmbeddedView.destroy();
      this.currentEmbeddedView = undefined;
    }
    if (this.datagridEl) {
      this.datagridEl.removeEventListener('mouseover', this.handleMouseOver);
      this.datagridEl.removeEventListener('mouseout', this.handleMouseOut);
    }
  }

  onRefresh(event: { page?: { current?: number; size?: number } }): void {
    const size = event.page?.size;
    if (size && size !== this.rowsPerPage()) {
      this.rowsPerPageChange.emit(size);
    }
  }

  goToPage(target: number): void {
    const clamped = Math.min(Math.max(target, 1), this.lastPage());
    const pg = this.pagination();
    if (pg && pg.page) {
      pg.page.current = clamped;
    }
    if (clamped !== this.page()) {
      this.onPageChange(clamped);
    }
  }

  onPageChange(newPage: number): void {
    this.pageChange.emit(newPage);
    this.scrollToTop();
  }

  onRowClick(item: T): void {
    this.rowClick.emit(item);
  }

  createRowActionContext(item: T): RowActionContext<T> {
    return {
      $implicit: item,
      requestDelete: this.requestDeleteRow.bind(this),
      openDetail: this.openDetailRowFn.bind(this),
      reloadData: this.reloadDataFn().bind(this),
      mutate: (mutation, options) => this.runMutation(mutation, options),
    };
  }

  private async runMutation(
    mutation: () => Promise<unknown>,
    options?: RowActionMutateOptions
  ): Promise<void> {
    try {
      await mutation();
      if (options?.successMessage) {
        this.notification.success(options.successMessage);
      }
      this.reloadDataFn()();
    } catch (error: unknown) {
      handleAsyncError(error, this.notification, options?.errorMessage ?? '操作失败');
    }
  }

  onOverlayEnter(): void {
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }
  }

  onOverlayLeave(): void {
    this.scheduleHide();
  }

  private scheduleHide(): void {
    this.hideTimer = setTimeout(() => {
      this.ngZone.run(() => {
        this.invalidateOverlay();
      });
    }, 80);
  }

  /** 隐藏 overlay 并销毁陈旧 embedded view，避免数据更新后残留指向旧行对象的视图 */
  private invalidateOverlay(): void {
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }
    this.overlayVisible = false;
    this.currentItem = undefined;
    if (this.currentEmbeddedView) {
      this.currentEmbeddedView.destroy();
      this.currentEmbeddedView = undefined;
    }
    this.cdr.markForCheck();
  }

  private setupRowHoverListeners(): void {
    if (!this.datagridEl) return;

    this.ngZone.runOutsideAngular(() => {
      this.datagridEl!.addEventListener('mouseover', this.handleMouseOver, { passive: true });
      this.datagridEl!.addEventListener('mouseout', this.handleMouseOut, { passive: true });
    });
  }

  private readonly handleMouseOver = (event: MouseEvent): void => {
    const tpl = this.actionColumnTemplate();
    if (!tpl) return;

    const target = event.target as HTMLElement;
    const rowEl = target.closest('clr-dg-row.clickable-row') as HTMLElement | null;
    if (!rowEl) return;

    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }

    const allRows = Array.from(this.datagridEl!.querySelectorAll('clr-dg-row.clickable-row'));
    const rowIndex = allRows.indexOf(rowEl);
    if (rowIndex < 0 || rowIndex >= this.data().length) return;

    const item = this.data()[rowIndex];
    if (item === this.currentItem && this.overlayVisible) {
      this.positionOverlay(rowEl);
      return;
    }

    this.currentItem = item;

    this.ngZone.run(() => {
      const outlet = this.overlayOutlet();
      if (!outlet) return;

      outlet.clear();
      this.currentEmbeddedView?.destroy();
      this.currentEmbeddedView = outlet.createEmbeddedView(tpl, this.createRowActionContext(item));
      this.currentEmbeddedView.detectChanges();

      this.overlayVisible = true;
      this.cdr.markForCheck();

      requestAnimationFrame(() => this.positionOverlay(rowEl));
    });
  };

  private readonly handleMouseOut = (event: MouseEvent): void => {
    const tpl = this.actionColumnTemplate();
    if (!tpl) return;

    const relatedTarget = event.relatedTarget as HTMLElement | null;
    const overlayEl = this.actionOverlay()?.nativeElement;
    if (relatedTarget && overlayEl && (overlayEl === relatedTarget || overlayEl.contains(relatedTarget))) {
      return;
    }
    const fromRow = (event.target as HTMLElement).closest('clr-dg-row.clickable-row');
    const toRow = relatedTarget?.closest('clr-dg-row.clickable-row');
    if (fromRow && fromRow === toRow) return;

    this.scheduleHide();
  };

  private positionOverlay(rowEl: HTMLElement): void {
    const overlayEl = this.actionOverlay()?.nativeElement;
    const containerEl = this.container()?.nativeElement;
    if (!overlayEl || !containerEl) return;

    const rowRect = rowEl.getBoundingClientRect();
    const containerRect = containerEl.getBoundingClientRect();
    const overlayRect = overlayEl.getBoundingClientRect();

    const datagrid = this.datagrid()?.el.nativeElement.querySelector('.datagrid') as HTMLElement;
    const scrollWidth = datagrid ? datagrid.offsetWidth - datagrid.clientWidth : 0;
    const availableWidth = containerRect.width - scrollWidth;

    const left = availableWidth - overlayRect.width - 20;
    const top = rowRect.top - containerRect.top + (rowRect.height - overlayRect.height) / 2;

    overlayEl.style.left = `${Math.max(0, left)}px`;
    overlayEl.style.top = `${top}px`;
  }

  private scrollToTop(): void {
    if (this.scrollContainer) {
      this.scrollContainer.scrollTop = 0;
    }
  }
}
