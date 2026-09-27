import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, inject } from '@angular/core';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { CustomersApiService, CustomerRow, CustomerSearchParams } from './customers-api.service';
import { CustomersSearchFormComponent } from './customers-search-form.component';
import { CustomerDetailContentComponent } from './customer-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { TooltipCellComponent } from '../../shared/components/tooltip-cell.component';
import { RowActionsComponent } from '../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../shared/components/row-action-button.component';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [BaseListPageComponent, TooltipCellComponent, RowActionsComponent, RowActionButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #actionsTpl let-row let-requestDelete="requestDelete">
      <app-row-actions>
        @if (auth.hasPermission('customer:delete')) {
          <app-row-action-btn
            icon="trash"
            title="删除"
            ariaLabel="删除客户"
            colorClass="row-action-btn--danger"
            (btnClick)="requestDelete?.(row)"
          ></app-row-action-btn>
        }
      </app-row-actions>
    </ng-template>

    <ng-template #noteTpl let-row>
      <app-tooltip-cell [content]="row.note || '-'" [isHtml]="true" />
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
    contactPerson: '',
    keyword: ''
  };

  columns: DataGridColumn<CustomerRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: CustomerSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);
  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'regionCode', label: '行政区域代码', field: 'regionCode', width: '15%' },
      { id: 'regionName', label: '地区', field: 'regionName', width: '15%' },
      { id: 'customerName', label: '客户名称', field: 'customerName', width: '25%' },
      { id: 'contactPerson', label: '联系人', field: 'contactPerson', width: '15%' },
      { id: 'note', label: '备注', template: this.noteTpl }
    ];
  }
}
