import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
  TemplateRef,
  effect,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { MaintenanceApiService, MaintenanceRow, MaintenanceSearchParams } from './maintenance-api.service';
import { MaintenanceSearchFormComponent } from './maintenance-search-form.component';
import { MaintenanceDetailContentComponent } from './maintenance-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { ClrIconModule } from '@clr/angular';
import { NotificationService } from '../../core/notify/notification.service';

@Component({
  selector: 'app-maintenance-page',
  standalone: true,
  imports: [BaseListPageComponent, ClrIconModule, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'维护任务'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [exportData]="exportFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('maintenance:create')"
      [canDelete]="auth.hasPermission('maintenance:delete')"
      [canViewDetail]="auth.hasPermission('maintenance:view_detail')"
      [canExport]="auth.hasPermission('maintenance:export')"
      [actionColumnTemplate]="rowActionsTpl()"
    />

    <ng-template #actionsTpl let-row>
      <div class="action-buttons">
        @if (auth.hasPermission('maintenance:complete')) {
          @if (row.status === '完成') {
            <button class="btn btn-icon btn-warning" title="取消完成" (click)="toggleStatus(row); $event.stopPropagation()">
              <cds-icon shape="close" size="16"></cds-icon>
            </button>
          } @else {
            <button class="btn btn-icon btn-success" title="标记为完成" (click)="toggleStatus(row); $event.stopPropagation()">
              <cds-icon shape="check-circle" size="16"></cds-icon>
            </button>
          }
        }
        @if (auth.hasPermission('maintenance:delete')) {
          <button class="btn btn-icon btn-danger" title="删除" (click)="onDelete(row); $event.stopPropagation()">
            <cds-icon shape="trash" size="16"></cds-icon>
          </button>
        }
      </div>
    </ng-template>

    <ng-template #statusTpl let-row>
      @if (row.status === '完成') {
        <span class="tag tag-success">完成</span>
      } @else if (row.status === '挂起') {
        <span class="tag tag-warning">挂起</span>
      } @else {
        <span class="tag">{{ row.status || '未知' }}</span>
      }
    </ng-template>

    <ng-template #typeTpl let-row>
      <span class="tag tag-info">{{ row.type }}</span>
    </ng-template>

    <ng-template #timeTpl let-row>
      {{ row.publicationTime | date:'yyyy/MM/dd' }}
    </ng-template>
  `,
  styles: [`
    :host { display: block; }
    .action-buttons { display: flex; gap: 4px; align-items: center; }
    .btn-success { color: var(--cds-alias-status-success-shade); }
    .btn-warning { color: var(--cds-alias-status-warning-shade); }
    .btn-danger { color: var(--cds-alias-status-danger-shade); }
    .btn-icon { background: none; border: none; cursor: pointer; padding: 2px; min-width: auto; min-height: auto; }
    .btn-icon:hover { opacity: 0.7; }
    .tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: var(--app-p2-font-size);
  line-height: 18px;
  font-weight: var(--cds-alias-typography-font-weight-medium);
}
    .tag-success {
      background-color: var(--app-color-success-50, #e3f8e5);
      color: var(--cds-alias-status-success-dark, #266900);
    }
    .tag-warning {
      background-color: var(--app-color-warning-50, #fff3cd);
      color: var(--cds-alias-status-warning-dark, #664d03);
    }
    .tag-info {
      background-color: var(--app-color-action-50, #e3eaf0);
      color: var(--app-color-action-900, #00394e);
    }
  `],
})
export class MaintenancePageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(MaintenanceApiService);
  private readonly notification = inject(NotificationService);

  readonly SearchFormType = MaintenanceSearchFormComponent;
  readonly DetailType = MaintenanceDetailContentComponent;

  readonly rowActionsTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('actionsTpl');
  readonly rowStatusTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('statusTpl');
  readonly rowTypeTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('typeTpl');
  readonly rowTimeTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('timeTpl');

  readonly initialParams: MaintenanceSearchParams = {
    target: '',
    type: '',
    status: '',
    startTime: '',
    endTime: ''
  };

  readonly columns: DataGridColumn<MaintenanceRow>[] = [
    { id: 'regionName', label: '地区', field: 'regionName', width: '180px' },
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '180px' },
    { id: 'target', label: '目标对象', field: 'target', width: '120px' },
    { id: 'type', label: '类型', width: '80px' },
    { id: 'status', label: '状态', width: '80px' },
    { id: 'publicationTime', label: '发布时间', width: '100px' },
    { id: 'taskName', label: '详情', field: 'taskName' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: MaintenanceSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);

  readonly exportFn = (params: MaintenanceSearchParams) => this.api.export(params);

  constructor() {
    effect(() => {
      const s = this.rowStatusTpl();
      const t = this.rowTypeTpl();
      const p = this.rowTimeTpl();
      if (s) {
        const col = this.columns.find(c => c.id === 'status');
        if (col) col.template = s;
      }
      if (t) {
        const col = this.columns.find(c => c.id === 'type');
        if (col) col.template = t;
      }
      if (p) {
        const col = this.columns.find(c => c.id === 'publicationTime');
        if (col) col.template = p;
      }
    });
  }

  async toggleStatus(row: MaintenanceRow): Promise<void> {
    try {
      if (row.status === '完成') {
        await this.api.markAsPending(row.id);
        this.notification.success('已取消完成');
      } else {
        await this.api.markAsCompleted(row.id);
        this.notification.success('已标记为完成');
      }
    } catch {
      this.notification.error('操作失败');
    }
  }

  async onDelete(row: MaintenanceRow): Promise<void> {
    if (confirm('确定删除此记录？')) {
      try {
        await this.api.deleteById(row.id);
        this.notification.success('删除成功');
      } catch {
        this.notification.error('删除失败');
      }
    }
  }
}
