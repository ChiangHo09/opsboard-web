import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
  AfterViewInit,
  OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClrDatagrid, ClrDatagridPagination } from '@clr/angular';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { ClrSpinnerModule } from '@clr/angular';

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
  imports: [CommonModule, ClrDatagridModule, ClrSpinnerModule],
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
        class="datagrid-compact"
        [clrDgSelectionType]="selectionType()"
        [(clrDgSelected)]="selectedItems"
        (clrDgRefresh)="onRefresh($event)"
      >
        @for (col of columns(); track col.id) {
          <clr-dg-column [style.width]="col.width ?? 'auto'">
            {{ col.label }}
          </clr-dg-column>
        }

        <clr-dg-row
          *clrDgItems="let item of data()"
          [clrDgItem]="item"
          (click)="onRowClick(item)"
          class="clickable-row"
        >
          @for (col of columns(); track col.id) {
            <clr-dg-cell>
              @if (col.template) {
                <ng-container
                  [ngTemplateOutlet]="col.template"
                  [ngTemplateOutletContext]="{ $implicit: item }"
                ></ng-container>
              } @else {
                {{ item[col.field!] }}
              }
            </clr-dg-cell>
          }
        </clr-dg-row>

        <clr-dg-footer class="custom-footer">
          <div class="footer-content">
            <div class="footer-info">
              {{ firstItem() + 1 }} - {{ lastItem() + 1 }} of {{ totalItems() }}
            </div>
            <div class="footer-controls">
              <clr-dg-pagination
                #pagination
                [clrDgPageSize]="rowsPerPage()"
                [clrDgTotalItems]="totalItems()"
                (clrDgPageChange)="onPageChange($event)"
              >
                <clr-dg-page-size [clrPageSizeOptions]="rowsPerPageOptions()">
                  每页行数
                </clr-dg-page-size>
                {{ pagination.firstItem + 1 }} - {{ pagination.lastItem + 1 }}
                of {{ pagination.totalItems }} 条
              </clr-dg-pagination>
              <div class="jump-page">
                <span>跳转到</span>
                <input
                  type="number"
                  [value]="jumpPage()"
                  (input)="onJumpPageInput($event)"
                  (keydown.enter)="onJumpPage()"
                  min="1"
                  [max]="totalPages()"
                  class="jump-input"
                />
                <span>页</span>
                <button type="button" class="btn btn-sm btn-link" (click)="onJumpPage()">
                  跳转
                </button>
              </div>
            </div>
          </div>
        </clr-dg-footer>
      </clr-datagrid>
    </div>
  `,
  styles: [
    `
      .data-table-container {
        position: relative;
        min-height: 200px;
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
        background-color: var(--clr-color-action-100, #0072a30a);
      }
      .custom-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: var(--clr-spacing-2, 0.5rem) var(--clr-spacing-4, 1rem);
        border-top: 1px solid var(--clr-color-neutral-200, #cccccc);
      }
      .footer-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
        width: 100%;
        flex-wrap: wrap;
        gap: var(--clr-spacing-2, 0.5rem);
      }
      .footer-info {
        font-size: var(--clr-p2-font-size, 0.65rem);
        color: var(--clr-color-neutral-700, #313131);
      }
      .footer-controls {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-4, 1rem);
        flex-wrap: wrap;
      }
      .jump-page {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-2, 0.5rem);
        font-size: var(--clr-p2-font-size, 0.65rem);
      }
      .jump-input {
        width: 60px;
        padding: var(--clr-spacing-1, 0.25rem);
        border: 1px solid var(--clr-color-neutral-400, #999999);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        text-align: center;
      }
    `,
  ],
})
export class DataTableComponent<T extends { id: string }> implements AfterViewInit, OnDestroy {
  readonly datagrid = viewChild.required<ClrDatagrid>('datagrid');
  readonly pagination = viewChild.required<ClrDatagridPagination>('pagination');

  readonly columns = input.required<DataGridColumn<T>[]>();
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
  readonly sortChange = output<{ field: string; direction: 'asc' | 'desc' }>();

  readonly selectedItems: T[] = [];

  readonly jumpPage = signal(1);
  readonly firstItem = signal(0);
  readonly lastItem = signal(0);
  readonly totalPages = signal(1);

  private scrollContainer?: HTMLElement;

  constructor() {
    effect(() => {
      const page = this.page();
      this.jumpPage.set(page);
      this.scrollToTop();
    });

    effect(() => {
      const items = this.multiSelected();
      this.selectedItems.splice(0, this.selectedItems.length, ...items);
    });

    effect(() => {
      const item = this.singleSelected();
      this.selectedItems.splice(0, this.selectedItems.length);
      if (item) {
        this.selectedItems.push(item);
      }
    });
  }

  ngAfterViewInit(): void {
    this.scrollContainer = this.datagrid().el.nativeElement.querySelector('.datagrid') as HTMLElement;
  }

  ngOnDestroy(): void {
    this.scrollContainer = undefined;
  }

  onRefresh(event: { page?: { current?: number; size?: number } }): void {
    if (event.page?.current) {
      this.pageChange.emit(event.page.current);
    }
    // clr-dg-page-size 选择变化经 datagrid refresh 事件回传（Page.sizeChange 无独立输出）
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

  onJumpPageInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    const value = parseInt(target.value, 10);
    if (!isNaN(value) && value >= 1) {
      this.jumpPage.set(value);
    }
  }

  onJumpPage(): void {
    const page = this.jumpPage();
    if (page >= 1 && page <= this.totalPages()) {
      this.onPageChange(page);
    }
  }

  private scrollToTop(): void {
    if (this.scrollContainer) {
      this.scrollContainer.scrollTop = 0;
    }
  }
}
