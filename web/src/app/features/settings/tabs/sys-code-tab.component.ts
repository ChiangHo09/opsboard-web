import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, inject } from '@angular/core';
import { DataGridColumn } from '../../../shared/components/base-list-page.component';
import { BaseListPageComponent } from '../../../shared/components/base-list-page.component';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { SysCodeApiService, SysCodeRow } from '../sys-code-api.service';
import { SysCodeSearchFormComponent, SysCodeSearchParams } from './sys-code-search-form.component';
import { SysCodeDetailContentComponent } from './sys-code-detail-content.component';
import { GoNullTimePipe } from '../../../shared/pipes/go-null-time.pipe';

type SysCodeRowView = Omit<SysCodeRow, 'id'> & { id: string };

@Component({
  selector: 'app-sys-code-tab',
  standalone: true,
  imports: [
    BaseListPageComponent,
    GoNullTimePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    <ng-template #statusTpl let-row>
      @if (row.status === '1') {
        <span class="label label-success">启用</span>
      } @else {
        <span class="label label-danger">停用</span>
      }
    </ng-template>

    <ng-template #createdAtTpl let-row>
      <span>{{ row.createdAt | goNullTime }}</span>
    </ng-template>

    <app-base-list-page
      [title]="'代码表维护'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [fetchDetail]="fetchDetailFn"
      [deleteItem]="deleteFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailContentType"
      [initialSearchParams]="initialParams"
      [canAdd]="hasPermission(PERMISSIONS.SETTINGS_SYSCODE)"
      [detailForNew]="true"
      [canDelete]="hasPermission(PERMISSIONS.SETTINGS_SYSCODE)"
      [canViewDetail]="hasPermission(PERMISSIONS.SETTINGS_SYSCODE)"
      [canExport]="false"
      [hoistActionsToPageHeader]="true"
    />
  `
})
export class SysCodeTabComponent implements AfterViewInit {
  readonly PERMISSIONS = PERMISSIONS;

  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<{ $implicit: SysCodeRowView }>;
  @ViewChild('createdAtTpl', { static: true }) createdAtTpl!: TemplateRef<{ $implicit: SysCodeRowView }>;

  readonly auth = inject(AuthService);
  private readonly api = inject(SysCodeApiService);

  readonly hasPermission = (code: string) => this.auth.hasPermission(code);

  readonly SearchFormType = SysCodeSearchFormComponent;
  readonly DetailContentType = SysCodeDetailContentComponent;

  readonly initialParams: SysCodeSearchParams = {
    type: '',
    name: '',
    label: '',
    value: '',
  };

  columns: DataGridColumn<SysCodeRowView>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: SysCodeSearchParams) =>
    this.api.getList({ page, size: rowsPerPage, type: params.type || undefined, name: params.name || undefined, label: params.label || undefined, value: params.value || undefined })
      .then((result) => ({ total: result.total, data: result.data.map((r) => ({ ...r, id: String(r.id) }) as SysCodeRowView) }));

  readonly deleteFn = (id: string) => this.api.delete(Number(id));

  readonly fetchDetailFn = (id: string) => this.api.getById(Number(id));

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'id', label: 'ID', field: 'id', width: '6%' },
      { id: 'codeType', label: '代码类别', field: 'codeType' },
      { id: 'codeTypeName', label: '类别名称', field: 'codeTypeName' },
      { id: 'codeLabel', label: '显示标签', field: 'codeLabel' },
      { id: 'codeValue', label: '存储键值', field: 'codeValue' },
      { id: 'sort', label: '排序', field: 'sort', width: '8%' },
      { id: 'status', label: '状态', width: '10%', template: this.statusTpl },
      { id: 'createdAt', label: '创建时间', width: '14%', template: this.createdAtTpl },
    ];
  }
}
