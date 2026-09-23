import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, inject } from '@angular/core';
import { DataGridColumn } from '../../../shared/components/base-list-page.component';
import { BaseListPageComponent } from '../../../shared/components/base-list-page.component';
import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';
import { TooltipCellComponent } from '../../../shared/components/tooltip-cell.component';
import { AuditLogApiService, AuditLogRow } from '../audit-log-api.service';
import { AuditLogSearchFormComponent, AuditLogSearchParams } from './audit-log-search-form.component';
import { AuditLogDetailContentComponent } from './audit-log-detail-content.component';
import { GoNullTimePipe } from '../../../shared/pipes/go-null-time.pipe';

@Component({
  selector: 'app-audit-log-tab',
  standalone: true,
  imports: [
    BaseListPageComponent,
    GoNullTimePipe,
    TooltipCellComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    <ng-template #detailsTpl let-row>
      <app-tooltip-cell [content]="truncDetails(row.details)"></app-tooltip-cell>
    </ng-template>

    <ng-template #createdAtTpl let-row>
      <span>{{ row.createdAt | goNullTime }}</span>
    </ng-template>

    <app-base-list-page
      [title]="'操作日志'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailContentType"
      [initialSearchParams]="initialParams"
      [canAdd]="false"
      [canDelete]="false"
      [canViewDetail]="hasPermission(PERMISSIONS.SETTINGS_LOGS)"
      [canExport]="false"
      [hoistActionsToPageHeader]="true"
    />
  `
})
export class AuditLogTabComponent implements AfterViewInit {
  readonly PERMISSIONS = PERMISSIONS;
  @ViewChild('detailsTpl', { static: true }) detailsTpl!: TemplateRef<{ $implicit: AuditLogRow }>;
  @ViewChild('createdAtTpl', { static: true }) createdAtTpl!: TemplateRef<{ $implicit: AuditLogRow }>;

  readonly auth = inject(AuthService);
  private readonly api = inject(AuditLogApiService);

  readonly hasPermission = (code: string) => this.auth.hasPermission(code);

  readonly SearchFormType = AuditLogSearchFormComponent;
  readonly DetailContentType = AuditLogDetailContentComponent;

  readonly initialParams: AuditLogSearchParams = {
    userId: '',
    action: '',
  };

  columns: DataGridColumn<AuditLogRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: AuditLogSearchParams) =>
    this.api.getList({ page, pageSize: rowsPerPage, userId: params.userId || undefined, action: params.action || undefined });

  truncDetails(details: string): string {
    if (!details) return '-';
    try {
      const parsed = JSON.parse(details) as Record<string, unknown>;
      const body = parsed['body'];
      if (body && typeof body === 'object') {
        const entries = Object.entries(body as Record<string, unknown>);
        if (entries.length === 0) return '-';
        return entries.map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`).join(', ');
      }
      return details.length > 80 ? details.slice(0, 80) + '...' : details;
    } catch {
      return details.length > 80 ? details.slice(0, 80) + '...' : details;
    }
  }

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'userName', label: '用户', field: 'userName' },
      { id: 'action', label: '行为', field: 'action' },
      { id: 'details', label: '详细', template: this.detailsTpl },
      { id: 'createdAt', label: '时间', width: '14%', template: this.createdAtTpl },
    ];
  }
}
