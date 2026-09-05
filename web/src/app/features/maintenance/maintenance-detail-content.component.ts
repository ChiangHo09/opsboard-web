import {
  Component,
  inject,
  input,
  output,
  signal,
  computed,
  effect,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClarityModule } from '@clr/angular';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import {
  MaintenanceApiService,
  MaintenanceRow,
} from './maintenance-api.service';

@Component({
  selector: 'app-maintenance-detail-content',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ClrInputModule,
    ClrSelectModule,
    ClrTextareaModule,
    ClarityModule,
    ConfirmDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './maintenance-detail-content.component.html',
  styleUrl: './maintenance-detail-content.component.scss',
})
export class MaintenanceDetailContentComponent {
  item = input.required<MaintenanceRow>();
  saved = output<void>();
  closed = output<void>();

  taskName = signal('');
  type = signal<'巡检' | '备份'>('巡检');
  status = signal<'完成' | '挂起'>('完成');
  publicationTime = signal('');

  regionName = signal('');
  customerName = signal('');
  serverIds = signal('');
  projectIds = signal('');

  backupStartDate = signal('');
  backupEndDate = signal('');
  backupPath = signal('');

  taskDetail = signal('');

  showBackup = computed(() => this.type() === '备份');

  saving = signal(false);
  errorMessage = signal('');
  showConfirm = signal(false);

  private initialized = false;

  private api = inject(MaintenanceApiService);

  constructor() {
    effect(() => {
      const row = this.item();
      if (row && !this.initialized) {
        this.initialized = true;
        this.taskName.set(row.taskName || '');
        this.type.set((row.type as '巡检' | '备份') || '巡检');
        this.status.set((row.status as '完成' | '挂起') || '完成');
        this.publicationTime.set(row.publicationTime || '');
        this.regionName.set(row.regionName || '');
        this.customerName.set(row.customerName || '');
      }
    });
  }

  toVal(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  onTypeChange(e: Event): void { this.type.set(this.toVal(e) as '巡检' | '备份'); }
  onStatusChange(e: Event): void { this.status.set(this.toVal(e) as '完成' | '挂起'); }

  private buildPayload() {
    const payload: Partial<MaintenanceRow> = {
      taskName: this.taskName(),
      type: this.type(),
      status: this.status(),
      publicationTime: this.publicationTime(),
      regionName: this.regionName(),
      customerName: this.customerName(),
      taskDetail: this.taskDetail(),
    };
    if (this.showBackup()) {
      payload.backupStartDate = this.backupStartDate();
      payload.backupEndDate = this.backupEndDate();
      payload.backupPath = this.backupPath();
    }
    return payload;
  }

  onSave() {
    if (!this.taskName() || !this.type() || !this.publicationTime() || !this.customerName()) {
      this.errorMessage.set('请填写所有必填项');
      return;
    }
    if (this.showBackup() && !this.backupPath()) {
      this.errorMessage.set('备份类型下请填写备份路径');
      return;
    }
    this.errorMessage.set('');
    this.showConfirm.set(true);
  }

  onConfirmSave() {
    this.showConfirm.set(false);
    this.saving.set(true);
    this.errorMessage.set('');

    const payload = this.buildPayload();
    const row = this.item();
    const promise = row?.id
      ? this.api.update(row.id, payload)
      : this.api.create(payload);

    promise
      .then(() => {
        this.saving.set(false);
        this.saved.emit();
      })
      .catch((err: unknown) => {
        this.saving.set(false);
        this.errorMessage.set((err as Error)?.message || '保存失败');
      });
  }

  onCancelConfirm() {
    this.showConfirm.set(false);
  }

  onClose() {
    this.closed.emit();
  }
}
