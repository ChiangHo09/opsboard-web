import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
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
        @if (actionColumnTemplate()) {
          <clr-dg-column [style.width]="'100px'">操作</clr-dg-column>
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
          @if (actionColumnTemplate()) {
            <clr-dg-cell>
              <ng-container
                [ngTemplateOutlet]="actionColumnTemplate()!"
                [ngTemplateOutletContext]="{ $implicit: item, requestDelete: requestDeleteRow.bind(this) }"
              ></ng-container>
            </clr-dg-cell>
          }
        </clr-dg-row>

        <clr-dg-footer>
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
            of {{ totalItems() }} 条
          </clr-dg-pagination>
        </clr-dg-footer>
      </clr-datagrid>
    </div>
  `,
  styles: [
    `
      .data-table-container {
        position: relative;
        height: 100%;
        display: flex;
        flex-direction: column;
      }
      :host ::ng-deep .datagrid-host {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      :host ::ng-deep .datagrid {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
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
      :host ::ng-deep .datagrid-row {
        height: var(--clr-datagrid-row-height);
      }
      :host ::ng-deep .datagrid-cell {
        white-space: nowrap;
        display: flex;
        align-items: center;
        height: var(--clr-datagrid-row-height);
        padding-top: 0;
        padding-bottom: 0;
      }
      :host ::ng-deep .datagrid-header .datagrid-column {
        display: flex;
        align-items: center;
        justify-content: center;
        height: var(--clr-datagrid-row-height);
        padding-top: 0;
        padding-bottom: 0;
      }
      :host ::ng-deep .datagrid-header .datagrid-column .datagrid-column-separator::after {
        height: calc(var(--clr-datagrid-row-height) / 2);
        top: 50%;
        transform: translateY(-50%);
      }
    `,
  ],
})
export class DataTableComponent<T extends { id: string }> implements AfterViewInit, OnDestroy {
  readonly datagrid = viewChild<ClrDatagrid>('datagrid');
  readonly pagination = viewChild<ClrDatagridPagination>('pagination');

  readonly columns = input.required<DataGridColumn<T>[]>();
  readonly actionColumnTemplate = input<TemplateRef<{ $implicit: T; requestDelete?: (row: T) => void }> | null | undefined>(null);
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
  readonly sortChange = output<{ field: string; direction: 'asc' | 'desc' }>();

  readonly selectedItems: T[] = [];

  private scrollContainer?: HTMLElement;

  constructor() {
    effect(() => {
      this.page();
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
    this.scrollContainer = this.datagrid()?.el.nativeElement.querySelector('.datagrid') as HTMLElement;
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
