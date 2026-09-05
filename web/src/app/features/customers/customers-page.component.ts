import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { CustomersApiService, CustomerRow, CustomerSearchParams } from './customers-api.service';
import { CustomersSearchFormComponent } from './customers-search-form.component';
import { CustomerDetailContentComponent } from './customer-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [BaseListPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'客户'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('customer:create')"
      [canDelete]="auth.hasPermission('customer:delete')"
      [canViewDetail]="auth.hasPermission('customer:view_detail')"
      [canExport]="false"
    />
  `
})
export class CustomersPageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(CustomersApiService);

  readonly SearchFormType = CustomersSearchFormComponent;
  readonly DetailType = CustomerDetailContentComponent;

  readonly initialParams: CustomerSearchParams = {
    regionName: '',
    customerName: '',
    contactPerson: ''
  };

  readonly columns: DataGridColumn<CustomerRow>[] = [
    { id: 'regionCode', label: '行政区域代码', field: 'regionCode', width: '150px' },
    { id: 'regionName', label: '地区', field: 'regionName', width: '150px' },
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '250px' },
    { id: 'contactPerson', label: '联系人', field: 'contactPerson', width: '150px' },
    { id: 'note', label: '备注', field: 'note' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: CustomerSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);
}
