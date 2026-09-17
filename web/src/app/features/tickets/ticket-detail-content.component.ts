import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ClarityModule } from '@clr/angular';

import { DetailLoadingComponent } from '../../shared/components/detail-loading.component';
import { ChangelogDetailContentComponent } from '../changelog/changelog-detail-content.component';
import { MaintenanceDetailContentComponent } from '../maintenance/maintenance-detail-content.component';
import { ChangelogApiService, ChangelogRow } from '../changelog/changelog-api.service';
import { MaintenanceApiService, MaintenanceRow } from '../maintenance/maintenance-api.service';
import { TicketApiService, TicketDetail } from './ticket-api.service';
import { BackupTicketPrintComponent } from './print/backup-ticket-print.component';
import { UpdateTicketPrintComponent } from './print/update-ticket-print.component';
import { InspectionTicketPrintComponent } from './print/inspection-ticket-print.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';
import { PrintService } from '../../shared/services/print.service';

@Component({
  selector: 'app-ticket-detail-content',
  standalone: true,
  imports: [
    CommonModule,
    ClarityModule,
    DetailLoadingComponent,
    ChangelogDetailContentComponent,
    MaintenanceDetailContentComponent,
    BackupTicketPrintComponent,
    UpdateTicketPrintComponent,
    InspectionTicketPrintComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    DETAIL_FORM_STYLES,
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
      }
      .ticket-detail-wrapper {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
      }
      .ticket-title-wrapper {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
      }
      .ticket-body-container {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      .header-chip {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 10px;
        font-size: var(--app-p2-font-size);
        font-weight: var(--cds-alias-typography-font-weight-medium);
        line-height: 1.2;
      }
      .header-chip-primary {
        border: 1px solid var(--app-color-action-600, #0072a3);
        color: var(--app-color-action-600, #0072a3);
        background: transparent;
      }
      .header-chip-success {
        background: var(--cds-alias-status-success-tint, #e5f5e0);
        color: var(--cds-alias-status-success-dark, #266900);
      }
      .header-chip-warning {
        background: var(--cds-alias-status-warning-tint, #fef3cd);
        color: var(--cds-alias-status-warning-dark, #856404);
      }
      .print-outlet {
        position: absolute;
        top: -9999px;
        left: -9999px;
        z-index: -1;
        opacity: 0;
        pointer-events: none;
        width: 100%;
        overflow: visible;
      }
    `,
  ],
  template: `
    <!-- 弹窗标题插槽：工单详情 + 紧随其后的任务类型和状态标签 -->
    <ng-template #titleTpl>
      <div class="ticket-title-wrapper">
        <span>工单详情</span>
        <span class="header-chip header-chip-primary">{{ item().ticketType }}</span>
        <span
          class="header-chip"
          [class]="item().status === '完成' ? 'header-chip-success' : 'header-chip-warning'"
        >
          {{ item().status }}
        </span>
      </div>
    </ng-template>

    <!-- 弹窗底部插槽：跳转到源（次要按钮） + 打印（主要按钮） -->
    <ng-template #footerTpl>
      @if (canJumpToSource()) {
        <button type="button" class="btn btn-outline" (click)="handleJumpToSource()">跳转到源</button>
      }
      <button type="button" class="btn btn-primary" (click)="handlePrint()">打印</button>
    </ng-template>

    <!-- 隐式打印出口 -->
    <div class="print-outlet" #printOutlet>
      @if (printDetail()) {
        @if (printDetail()?.ticketType?.trim() === '更新') {
          <app-update-ticket-print [data]="printDetail()!" />
        } @else if (printDetail()?.ticketType?.trim() === '备份') {
          <app-backup-ticket-print [data]="printDetail()!" />
        } @else if (printDetail()?.ticketType?.trim() === '巡检') {
          <app-inspection-ticket-print [data]="printDetail()!" />
        } @else {
          <div style="padding:60px;text-align:center;background:#f9f9f9;border:1px solid #ddd">
            <h2 style="color:#555">工单详情 (未匹配模板)</h2>
            <p style="color:#777">工单ID: {{ printDetail()?.id }}</p>
            <p style="color:#777">任务类型: {{ printDetail()?.ticketType }}</p>
            <div style="margin-top:20px;color:#999;font-size:13px">
              请确认工单类型是否属于：“更新”、“备份”或“巡检”
            </div>
          </div>
        }
      }
    </div>

    <div class="ticket-detail-wrapper">
      <!-- 嵌入源详情内容（已去除原先多余的内部横条） -->
      <div class="ticket-body-container">
        @if (loading()) {
          <app-detail-loading />
        } @else if (isChangelog() && changelogItem()) {
          <app-changelog-detail-content [item]="changelogItem()" />
        } @else if (isMaintenance() && maintenanceItem()) {
          <app-maintenance-detail-content [item]="maintenanceItem()" />
        } @else {
          <div class="empty-state">
            <cds-icon shape="info-circle" size="36"></cds-icon>
            <span>未找到对应源数据</span>
          </div>
        }
      </div>
    </div>
  `,
})
export class TicketDetailContentComponent {
  readonly item = input.required<TicketDetail>();
  readonly closeClick = output<void>();

  readonly titleTplRef = viewChild<TemplateRef<unknown>>('titleTpl');
  readonly footerTplRef = viewChild<TemplateRef<unknown>>('footerTpl');

  private readonly ticketApi = inject(TicketApiService);
  private readonly changelogApi = inject(ChangelogApiService);
  private readonly maintenanceApi = inject(MaintenanceApiService);
  private readonly router = inject(Router);
  private readonly printService = inject(PrintService);

  readonly printOutlet = viewChild<ElementRef<HTMLElement>>('printOutlet');
  readonly loading = signal(false);
  readonly printDetail = signal<TicketDetail | null>(null);

  readonly changelogItem = signal<ChangelogRow | null>(null);
  readonly maintenanceItem = signal<MaintenanceRow | null>(null);

  readonly id = computed(() => this.item()?.id || '');
  readonly isChangelog = computed(() => this.id().startsWith('C'));
  readonly isMaintenance = computed(() => this.id().startsWith('M'));
  readonly originalId = computed(() => (this.id().length > 1 ? this.id().substring(1) : ''));
  readonly canJumpToSource = computed(() => this.isChangelog() || this.isMaintenance());

  // 供 BaseListPage 弹窗机制消费
  readonly titleTemplate = () => this.titleTplRef();
  readonly footerTemplate = () => this.footerTplRef();
  readonly headerTitle = computed(() => `工单详情 - ${this.item()?.ticketType || ''}`);
  readonly isEditing = signal(false);
  readonly canEdit = signal(false);
  readonly isNew = signal(false);

  constructor() {
    effect(() => {
      const ticket = this.item();
      if (!ticket?.id) return;
      this.loadSourceDetail(ticket.id);
    });
  }

  private async loadSourceDetail(ticketId: string): Promise<void> {
    const rawId = ticketId.length > 1 ? ticketId.substring(1) : '';
    if (!rawId) return;

    this.loading.set(true);
    try {
      if (ticketId.startsWith('C')) {
        const data = await this.changelogApi.fetchById(rawId);
        this.changelogItem.set(data);
        this.maintenanceItem.set(null);
      } else if (ticketId.startsWith('M')) {
        const data = await this.maintenanceApi.fetchById(rawId);
        this.maintenanceItem.set(data);
        this.changelogItem.set(null);
      }
    } catch {
      this.changelogItem.set(null);
      this.maintenanceItem.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  handleJumpToSource(): void {
    const rawId = this.originalId();
    if (!rawId) return;

    if (this.isChangelog()) {
      this.router.navigate(['/app/changelog'], { queryParams: { jumpId: rawId } });
    } else if (this.isMaintenance()) {
      this.router.navigate(['/app/maintenance'], { queryParams: { jumpId: rawId } });
    }
  }

  handlePrint(): void {
    const row = this.item();
    const triggerPrint = (detail: TicketDetail) => {
      this.printDetail.set(detail);
      setTimeout(() => {
        const el = this.printOutlet()?.nativeElement;
        if (el) {
          void this.printService.printElement(el, `工单_${detail.id}`).finally(() => {
            this.printDetail.set(null);
          });
        }
      }, 100);
    };

    this.ticketApi
      .fetchById(row.id)
      .then((detail) => {
        triggerPrint(detail);
      })
      .catch(() => {
        triggerPrint(row);
      });
  }
}
