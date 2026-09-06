import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, inject } from '@angular/core';
import { ClrIcon } from '@clr/angular';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { CustomersApiService, CustomerRow, CustomerSearchParams } from './customers-api.service';
import { CustomersSearchFormComponent } from './customers-search-form.component';
import { CustomerDetailContentComponent } from './customer-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { TooltipCellComponent } from '../../shared/components/tooltip-cell.component';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [BaseListPageComponent, ClrIcon, TooltipCellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #actionsTpl let-row let-requestDelete="requestDelete">
      @if (auth.hasPermission('customer:delete')) {
        <button
          type="button"
          class="btn btn-sm btn-link"
          title="删除"
          aria-label="删除客户"
          (click)="$event.stopPropagation(); requestDelete?.(row)"
        >
          <cds-icon shape="trash" size="16"></cds-icon>
        </button>
      }
    </ng-template>

    <ng-template #noteTpl let-row>
      <app-tooltip-cell [content]="row.note || '-'" />
    </ng-template>

    <app-base-list-page
      [title]="'客户'"
      [columns]="columns"
      [actionColumnTemplate]="actionsTpl"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [fetchDetail]="fetchDetailFn"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('customer:create')"
      [canDelete]="auth.hasPermission('customer:delete')"
      [canViewDetail]="auth.hasPermission('customer:view_detail')"
      [canExport]="false"
    />
  `
})
export class CustomersPageComponent implements AfterViewInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(CustomersApiService);

  @ViewChild('noteTpl', { static: true }) noteTpl!: TemplateRef<{ $implicit: CustomerRow }>;

  readonly SearchFormType = CustomersSearchFormComponent;
  readonly DetailType = CustomerDetailContentComponent;

  readonly initialParams: CustomerSearchParams = {
    regionName: '',
    customerName: '',
    contactPerson: ''
  };

  columns: DataGridColumn<CustomerRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: CustomerSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);
  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'regionCode', label: '行政区域代码', field: 'regionCode', width: '150px' },
      { id: 'regionName', label: '地区', field: 'regionName', width: '150px' },
      { id: 'customerName', label: '客户名称', field: 'customerName', width: '250px' },
      { id: 'contactPerson', label: '联系人', field: 'contactPerson', width: '150px' },
      { id: 'note', label: '备注', template: this.noteTpl }
    ];
  }
}
