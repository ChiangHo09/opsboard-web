import { ChangeDetectionStrategy, Component, inject, input, OnInit, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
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
      .field-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.75rem; }
      .field-item { display: flex; flex-direction: column; gap: 0.25rem; }
      .field-label { font-size: 0.75rem; color: var(--clr-color-neutral-600, #565656); text-transform: uppercase; }
      .field-value { font-size: 0.875rem; }
      .full-row { grid-column: 1 / -1; }
      .readonly-editor { border: 1px solid var(--clr-color-neutral-200, #cccccc); border-radius: 4px; padding: 0.75rem; background: var(--clr-color-neutral-50, #fafafa); min-height: 120px; }
      .print-outlet { position: absolute; top: -9999px; left: -9999px; z-index: -1; opacity: 0; pointer-events: none; width: 100%; overflow: visible; }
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
          <div style="padding:40px;font-family:'Noto Sans SC',sans-serif">
            <h1>工单详情</h1>
            <p>类型: {{ printDetail()?.ticketType }}</p>
            <p>暂无专用打印模板</p>
          </div>
        }
      }
    </div>

    <div class="detail-content">
      <app-detail-header [title]="'工单详情'" (closeClick)="closeClick.emit()" />

      <div style="display:flex;justify-content:flex-end">
        <button type="button" class="btn btn-outline" (click)="handlePrint()">打印工单</button>
      </div>

      <div class="field-grid">
        <div class="field-item">
          <span class="field-label">客户名称</span>
          <span class="field-value">{{ item().customerName }}</span>
        </div>
        <div class="field-item">
          <span class="field-label">项目名称</span>
          <span class="field-value">{{ item().projectName }}</span>
        </div>
        <div class="field-item">
          <span class="field-label">工单类型</span>
          <span class="field-value">{{ item().ticketType }}</span>
        </div>
        <div class="field-item">
          <span class="field-label">状态</span>
          <span class="field-value label" [class]="item().status === '完成' ? 'label-success' : 'label-warning'">{{ item().status }}</span>
        </div>
        <div class="field-item">
          <span class="field-label">操作类别</span>
          <span class="field-value">{{ item().ticketType.trim() === '更新' ? (item().operationTypeName || item().operationType) : item().operationType }}</span>
        </div>
        <div class="field-item">
          <span class="field-label">发布时间</span>
          <span class="field-value">{{ item().publicationTime | goNullTime }}</span>
        </div>

        @if (item().ticketType.trim() === '备份') {
          <div class="field-item">
            <span class="field-label">备份起始日期</span>
            <span class="field-value">{{ item().backupStartDate | goNullTime }}</span>
          </div>
          <div class="field-item">
            <span class="field-label">备份截止日期</span>
            <span class="field-value">{{ item().backupEndDate | goNullTime }}</span>
          </div>
          <div class="field-item full-row">
            <span class="field-label">备份目录</span>
            <span class="field-value">{{ item().backupPath || '-' }}</span>
          </div>
        }

        @if (item().ticketType.trim() === '巡检') {
          <div class="field-item full-row">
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

      <div class="field-item full-row">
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
  readonly operationHtml = signal('');
  readonly printDetail = signal<TicketDetail | null>(null);

  ngOnInit(): void {
    const row = this.item();
    if (!row.operationContent) {
      this.ticketApi.fetchById(row.id).then((detail) => {
        this.operationHtml.set(detail.operationContent);
      });
      return;
    }
    this.operationHtml.set(row.operationContent);
  }

  handlePrint(): void {
    const row = this.item();
    this.ticketApi.fetchById(row.id).then((detail) => {
      this.printDetail.set(detail);
      window.print();
      this.printDetail.set(null);
    }).catch(() => {
      this.printDetail.set(null);
    });
  }
}
