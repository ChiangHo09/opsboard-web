import { ChangeDetectionStrategy, Component, inject, input, OnInit, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { DetailHeaderComponent } from '../../shared/components/detail-header.component';
import { SanitizeHtmlPipe } from '../../shared/pipes/sanitize-html.pipe';
import { GoNullTimePipe } from '../../shared/pipes/go-null-time.pipe';
import { TicketApiService, TicketDetail } from './ticket-api.service';
import { BackupTicketPrintComponent } from './print/backup-ticket-print.component';
import { UpdateTicketPrintComponent } from './print/update-ticket-print.component';
import { InspectionTicketPrintComponent } from './print/inspection-ticket-print.component';

@Component({
  selector: 'app-ticket-detail-content',
  standalone: true,
  imports: [
    CommonModule,
    DetailHeaderComponent,
    SanitizeHtmlPipe,
    GoNullTimePipe,
    BackupTicketPrintComponent,
    UpdateTicketPrintComponent,
    InspectionTicketPrintComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .detail-content { display: flex; flex-direction: column; gap: 1rem; }
      .header-row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
      .header-chip { display: inline-block; padding: 2px 10px; border-radius: 10px; font-size: var(--app-p2-font-size); font-weight: var(--cds-alias-typography-font-weight-medium); }
      .header-chip-primary { border: 1px solid var(--app-color-action-600, #0072a3); color: var(--app-color-action-600, #0072a3); background: transparent; }
      .header-chip-success { background: var(--cds-alias-status-success-tint, #e5f5e0); color: var(--cds-alias-status-success-dark, #266900); }
      .header-chip-warning { background: var(--cds-alias-status-warning-tint, #fef3cd); color: var(--cds-alias-status-warning-dark, #856404); }
      .field-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.75rem; }
      .field-readonly { display: flex; flex-direction: column; gap: 0.25rem; padding: 0.5rem 0; }
      .field-label { font-size: var(--app-p2-font-size); font-weight: var(--cds-alias-typography-font-weight-semibold); color: var(--cds-global-color-gray-600, #565656); }
      .field-value { font-size: var(--app-p0-font-size); }
      .full-row { grid-column: 1 / -1; }
      .readonly-editor { border: 1px solid var(--cds-global-color-gray-200, #cccccc); border-radius: 4px; padding: 0.75rem; background: var(--cds-global-color-gray-50, #fafafa); min-height: 120px; }
      .print-outlet { position: absolute; top: -9999px; left: -9999px; z-index: -1; opacity: 0; pointer-events: none; width: 100%; overflow: visible; }
      .button-row { display: flex; gap: 8px; justify-content: flex-end; }
    `
  ],
  template: `
    <div class="print-outlet">
      @if (printDetail()) {
        @if (printDetail()?.ticketType?.trim() === '更新') {
          <app-update-ticket-print [data]="printDetail()!" />
        } @else if (printDetail()?.ticketType?.trim() === '备份') {
          <app-backup-ticket-print [data]="printDetail()!" />
        } @else if (printDetail()?.ticketType?.trim() === '巡检') {
          <app-inspection-ticket-print [data]="printDetail()!" />
        } @else {
          <div style="padding:40px;font-family:var(--app-font-sans)">
            <h1>工单详情</h1>
            <p>类型: {{ printDetail()?.ticketType }}</p>
            <p>暂无专用打印模板</p>
          </div>
        }
      }
    </div>

    <div class="detail-content">
      <div class="header-row">
        <app-detail-header [title]="'工单详情'" (closeClick)="closeClick.emit()" />
        <span class="header-chip header-chip-primary">{{ item().ticketType }}</span>
        <span class="header-chip" [class]="item().status === '完成' ? 'header-chip-success' : 'header-chip-warning'">{{ item().status }}</span>
      </div>

      <div class="button-row">
        @if (canJumpToSource()) {
          <button type="button" class="btn btn-outline btn-sm" (click)="handleJumpToSource()">跳转到源</button>
        }
        <button type="button" class="btn btn-outline btn-sm" (click)="handlePrint()">打印工单</button>
      </div>

      <div class="field-grid">
        <div class="field-readonly">
          <span class="field-label">客户名称</span>
          <span class="field-value">{{ item().customerName }}</span>
        </div>
        <div class="field-readonly">
          <span class="field-label">项目名称</span>
          <span class="field-value">{{ item().projectName }}</span>
        </div>
        <div class="field-readonly">
          <span class="field-label">工单类型</span>
          <span class="field-value">{{ item().ticketType }}</span>
        </div>
        <div class="field-readonly">
          <span class="field-label">状态</span>
          <span class="field-value">{{ item().status }}</span>
        </div>
        <div class="field-readonly">
          <span class="field-label">操作类别</span>
          <span class="field-value">{{ item().ticketType.trim() === '更新' ? (item().operationTypeName || item().operationType) : item().operationType }}</span>
        </div>
        <div class="field-readonly">
          <span class="field-label">发布时间</span>
          <span class="field-value">{{ item().publicationTime | goNullTime }}</span>
        </div>

        @if (item().ticketType.trim() === '备份') {
          <div class="field-readonly">
            <span class="field-label">备份起始日期</span>
            <span class="field-value">{{ item().backupStartDate | goNullTime }}</span>
          </div>
          <div class="field-readonly">
            <span class="field-label">备份截止日期</span>
            <span class="field-value">{{ item().backupEndDate | goNullTime }}</span>
          </div>
          <div class="field-readonly full-row">
            <span class="field-label">备份目录</span>
            <span class="field-value">{{ item().backupPath || '-' }}</span>
          </div>
        }

        @if (item().ticketType.trim() === '巡检') {
          <div class="field-readonly full-row">
            <span class="field-label">巡检目标</span>
            <span class="field-value">
              @for (target of item().maintenanceTargets; track target.targetName) {
                <span style="display:inline-block;margin-right:0.75rem;">{{ target.targetName }}（{{ target.targetIp }}）</span>
              } @empty {
                <span>-</span>
              }
            </span>
          </div>
        }
      </div>

      <div class="field-readonly full-row">
        <span class="field-label">操作内容</span>
        @if (operationHtml()) {
          <div class="readonly-editor" [innerHTML]="operationHtml() | sanitizeHtml"></div>
        } @else {
          <div class="readonly-editor">{{ item().operationContent }}</div>
        }
      </div>
    </div>
  `
})
export class TicketDetailContentComponent implements OnInit {
  readonly item = input.required<TicketDetail>();
  readonly closeClick = output<void>();

  private readonly ticketApi = inject(TicketApiService);
  private readonly router = inject(Router);
  readonly operationHtml = signal('');
  readonly printDetail = signal<TicketDetail | null>(null);

  readonly canJumpToSource = signal(false);

  ngOnInit(): void {
    const row = this.item();
    const id = row.id;

    if (id.startsWith('C') || id.startsWith('M')) {
      this.canJumpToSource.set(true);
    }

    if (!row.operationContent) {
      this.ticketApi.fetchById(row.id).then((detail) => {
        this.operationHtml.set(detail.operationContent);
      });
      return;
    }
    this.operationHtml.set(row.operationContent);
  }

  handleJumpToSource(): void {
    const id = this.item().id;
    if (id.startsWith('C')) {
      const originalId = id.substring(1);
      this.router.navigate(['/changelog'], { queryParams: { jumpId: originalId } });
    } else if (id.startsWith('M')) {
      const originalId = id.substring(1);
      this.router.navigate(['/maintenance'], { queryParams: { jumpId: originalId } });
    }
  }

  handlePrint(): void {
    const row = this.item();
    this.ticketApi.fetchById(row.id).then((detail) => {
      this.printDetail.set(detail);
      setTimeout(() => {
        window.print();
        this.printDetail.set(null);
      }, 100);
    }).catch(() => {
      this.printDetail.set(null);
    });
  }
}
