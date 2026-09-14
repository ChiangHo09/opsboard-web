import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EmbeddedViewRef,
  NgZone,
  OnDestroy,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
  output,
  viewChild,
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

      <!-- Floating action overlay: rendered outside clr-dg-cell to escape overflow:hidden -->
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

      /* Floating action overlay */
      .row-action-overlay {
        position: fixed;
        /* position set dynamically via JS */
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        z-index: 100;
        transition: opacity var(--app-action-overlay-transition, 0.15s ease),
                    visibility var(--app-action-overlay-transition, 0.15s ease);
        display: flex;
        align-items: center;
        gap: var(--app-action-btn-gap, 0.375rem);
        padding: var(--app-action-overlay-padding, 0.25rem 0.375rem);
        background-color: var(--app-action-overlay-bg, #ffffff);
        border-radius: var(--app-action-btn-radius, 0.25rem);
        box-shadow: 0 1px 4px rgba(0,0,0,0.1);
      }
      .row-action-overlay--visible {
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
  private readonly actionOverlay = viewChild<ElementRef<HTMLElement>>('actionOverlay');
  private readonly overlayOutlet = viewChild('overlayOutlet', { read: ViewContainerRef });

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

  overlayVisible = false;

  private readonly el = inject(ElementRef) as ElementRef<HTMLElement>;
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
        this.overlayVisible = false;
        this.cdr.markForCheck();
      });
    }, 80);
  }

  private setupRowHoverListeners(): void {
    if (!this.datagridEl) return;

    // Use event delegation on the datagrid element
    this.ngZone.runOutsideAngular(() => {
      this.datagridEl!.addEventListener('mouseover', this.handleMouseOver, { passive: true });
      this.datagridEl!.addEventListener('mouseout', this.handleMouseOut, { passive: true });
    });
  }

  private readonly handleMouseOver = (event: MouseEvent): void => {
    const tpl = this.actionColumnTemplate();
    if (!tpl) return;

    // Find the closest clr-dg-row (the host element for the row)
    const target = event.target as HTMLElement;
    const rowEl = target.closest('clr-dg-row.clickable-row') as HTMLElement | null;
    if (!rowEl) return;

    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }

    // Find item by row index in the data array
    const allRows = Array.from(this.datagridEl!.querySelectorAll('clr-dg-row.clickable-row'));
    const rowIndex = allRows.indexOf(rowEl);
    if (rowIndex < 0 || rowIndex >= this.data().length) return;

    const item = this.data()[rowIndex];
    if (item === this.currentItem && this.overlayVisible) {
      // Already showing for this row, just reposition
      this.positionOverlay(rowEl);
      return;
    }

    this.currentItem = item;

    // Recreate embedded view for this item
    this.ngZone.run(() => {
      const outlet = this.overlayOutlet();
      if (!outlet) return;

      outlet.clear();
      this.currentEmbeddedView?.destroy();
      this.currentEmbeddedView = outlet.createEmbeddedView(tpl, {
        $implicit: item,
        requestDelete: this.requestDeleteRow.bind(this),
      });
      this.currentEmbeddedView.detectChanges();

      this.overlayVisible = true;
      this.cdr.markForCheck();

      // Use rAF so the overlay is visible (rendered) before measuring its size
      requestAnimationFrame(() => this.positionOverlay(rowEl));
    });
  };

  private readonly handleMouseOut = (event: MouseEvent): void => {
    const tpl = this.actionColumnTemplate();
    if (!tpl) return;

    const relatedTarget = event.relatedTarget as HTMLElement | null;
    // Don't hide if moving to the overlay itself
    const overlayEl = this.actionOverlay()?.nativeElement;
    if (relatedTarget && overlayEl && (overlayEl === relatedTarget || overlayEl.contains(relatedTarget))) {
      return;
    }
    // Don't hide if still within the same row
    const fromRow = (event.target as HTMLElement).closest('clr-dg-row.clickable-row');
    const toRow = relatedTarget?.closest('clr-dg-row.clickable-row');
    if (fromRow && fromRow === toRow) return;

    this.scheduleHide();
  };

  private positionOverlay(rowEl: HTMLElement): void {
    const overlayEl = this.actionOverlay()?.nativeElement;
    if (!overlayEl) return;

    const rowRect = rowEl.getBoundingClientRect();
    const overlayRect = overlayEl.getBoundingClientRect();

    // Position at visual right edge of the table viewport
    const datagridRect = this.datagridEl!.getBoundingClientRect();
    const rightEdge = datagridRect.right;

    const top = rowRect.top + (rowRect.height - overlayRect.height) / 2;
    const right = window.innerWidth - rightEdge + 8; // 8px from table edge

    overlayEl.style.top = `${top}px`;
    overlayEl.style.right = `${right}px`;
  }

  private scrollToTop(): void {
    if (this.scrollContainer) {
      this.scrollContainer.scrollTop = 0;
    }
  }
}
