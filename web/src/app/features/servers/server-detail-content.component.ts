import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClrFormsModule } from '@clr/angular/forms';
import { DetailHeaderComponent } from '../../shared/components/detail-header.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ServersApiService, ServerDetail, UnitValue } from './servers-api.service';

@Component({
  selector: 'app-server-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrTextareaModule, ClrFormsModule, DetailHeaderComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .detail-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    @media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
    .full-width { grid-column: 1 / -1; }
    .section-title { font-size: 0.875rem; font-weight: 600; color: var(--clr-color-action-700, #005f8b); margin: 0.5rem 0 0; grid-column: 1 / -1; }
    .half-col { grid-column: span 1; }
    .error-text { color: var(--clr-color-danger-600, #e62700); font-size: 0.75rem; margin-top: 0.25rem; }
    .button-row { display: flex; justify-content: flex-end; gap: 0.5rem; padding-top: 1rem; border-top: 1px solid var(--clr-color-neutral-200, #cccccc); }
    .unit-group { display: flex; gap: 0.5rem; }
    .unit-group clr-input-container { flex: 1; }
    .unit-group clr-select-container { flex: 0 0 80px; }
  `],
  template: `
    <div class="detail-content">
      <app-detail-header
        [title]="headerTitle()"
        [isSaving]="saving()"
        (closeClick)="onCancel()"
        (saveClick)="onSave()"
      ></app-detail-header>

      <div class="form-grid">
        <h4 class="section-title">基础信息</h4>

        <clr-input-container>
          <label>服务器名称 *</label>
          <input clrInput type="text" [value]="serverName()" (input)="serverName.set(toVal($event))" placeholder="请输入服务器名称" />
        </clr-input-container>

        <clr-input-container>
          <label>IP 地址 *</label>
          <input clrInput type="text" [value]="ipAddress()" (input)="ipAddress.set(toVal($event))" placeholder="请输入 IP 地址" />
        </clr-input-container>

        <clr-select-container>
          <label>状态</label>
          <select clrSelect [value]="status()" (change)="status.set(toSelectVal($event))">
            <option value="">请选择</option>
            <option value="运行中">运行中</option>
            <option value="已停用">已停用</option>
            <option value="维护中">维护中</option>
          </select>
        </clr-select-container>

        <h4 class="section-title">所属客户</h4>

        <clr-input-container>
          <label>客户名称 *</label>
          <input clrInput type="text" [value]="customerName()" (input)="customerName.set(toVal($event))" placeholder="请输入客户名称" />
        </clr-input-container>

        <clr-input-container>
          <label>客户 ID</label>
          <input clrInput type="text" [value]="customerIds()" (input)="customerIds.set(toVal($event))" placeholder="多个 ID 用逗号分隔" />
        </clr-input-container>

        <h4 class="section-title">配置与备注</h4>

        <clr-input-container>
          <label>服务器角色 *</label>
          <input clrInput type="text" [value]="role()" (input)="role.set(toVal($event))" placeholder="请输入服务器角色" />
        </clr-input-container>

        <clr-textarea-container class="full-width">
          <label>使用备注</label>
          <textarea clrTextarea [value]="usageNote()" (input)="usageNote.set(toVal($event))" placeholder="请输入使用备注" rows="3"></textarea>
        </clr-textarea-container>

        <h4 class="section-title">硬件信息</h4>

        <clr-input-container>
          <label>处理器型号</label>
          <input clrInput type="text" [value]="processorModel()" (input)="processorModel.set(toVal($event))" placeholder="请输入处理器型号" />
        </clr-input-container>

        <div class="unit-group">
          <clr-input-container>
            <label>内存</label>
            <input clrInput type="text" [value]="memoryValue()" (input)="memoryValue.set(toVal($event))" placeholder="数值" />
          </clr-input-container>
          <clr-select-container>
            <label>&nbsp;</label>
            <select clrSelect [value]="memoryUnit()" (change)="onMemoryUnitChange($event)">
              <option value="GB">GB</option>
              <option value="TB">TB</option>
            </select>
          </clr-select-container>
        </div>

        <div class="unit-group">
          <clr-input-container>
            <label>磁盘总容量</label>
            <input clrInput type="text" [value]="diskTotalValue()" (input)="diskTotalValue.set(toVal($event))" placeholder="数值" />
          </clr-input-container>
          <clr-select-container>
            <label>&nbsp;</label>
            <select clrSelect [value]="diskTotalUnit()" (change)="onDiskTotalUnitChange($event)">
              <option value="GB">GB</option>
              <option value="TB">TB</option>
            </select>
          </clr-select-container>
        </div>
      </div>

      @if (validationError()) {
        <div class="error-text">{{ validationError() }}</div>
      }

      <div class="button-row">
        <button type="button" class="btn btn-outline" (click)="onCancel()">取消</button>
        <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="onSave()">
          {{ saving() ? '保存中...' : (isNew() ? '创建' : '保存') }}
        </button>
      </div>
    </div>

    @if (showUnsavedConfirm()) {
      <app-confirm-dialog
        [open]="true"
        [title]="'未保存的更改'"
        [content]="'当前有未保存的更改，确定要放弃吗？'"
        [severity]="'warning'"
        [confirmText]="'放弃'"
        [cancelText]="'继续编辑'"
        (confirmed)="confirmDiscard()"
        (cancelled)="showUnsavedConfirm.set(false)"
      ></app-confirm-dialog>
    }
  `,
})
export class ServerDetailContentComponent {
  readonly item = input.required<ServerDetail | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(ServersApiService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');
  readonly serverName = signal('');
  readonly ipAddress = signal('');
  readonly status = signal('');
  readonly customerName = signal('');
  readonly customerId = signal(0);
  readonly customerIds = signal('');
  readonly role = signal('');
  readonly usageNote = signal('');
  readonly processorModel = signal('');
  readonly memoryValue = signal('');
  readonly memoryUnit = signal<'GB' | 'TB'>('GB');
  readonly diskTotalValue = signal('');
  readonly diskTotalUnit = signal<'GB' | 'TB'>('GB');

  private readonly original = signal<Record<string, string>>({});
  readonly isNew = computed(() => !this.item());
  readonly headerTitle = computed(() => this.isNew() ? '新建服务器' : '编辑服务器');

  readonly memoryDisplay = computed(() => this.memoryValue() ? `${this.memoryValue()}${this.memoryUnit()}` : '');
  readonly diskTotalDisplay = computed(() => this.diskTotalValue() ? `${this.diskTotalValue()}${this.diskTotalUnit()}` : '');

  private hasChanges = computed(() => {
    const o = this.original();
    return this.serverName() !== (o['serverName'] ?? '') ||
      this.ipAddress() !== (o['ipAddress'] ?? '') ||
      this.status() !== (o['status'] ?? '') ||
      this.customerName() !== (o['customerName'] ?? '') ||
      this.role() !== (o['role'] ?? '') ||
      this.usageNote() !== (o['usageNote'] ?? '') ||
      this.processorModel() !== (o['processorModel'] ?? '') ||
      this.memoryDisplay() !== (o['memory'] ?? '') ||
      this.diskTotalDisplay() !== (o['diskTotal'] ?? '');
  });

  constructor() {
    effect(() => {
      const row = this.item();
      if (row) {
        this.serverName.set(row.serverName);
        this.ipAddress.set(row.ipAddress);
        this.status.set(row.status);
        this.customerName.set(row.customerName);
        this.customerId.set(row.customerId);
        this.customerIds.set(row.customerIds?.join(',') ?? '');
        this.role.set(row.role);
        this.usageNote.set(row.usageNote);
        this.processorModel.set(row.processorModel ?? '');
        if (row.memory) { this.memoryValue.set(String(row.memory.value)); this.memoryUnit.set(row.memory.unit); }
        if (row.diskCapacity?.total) { this.diskTotalValue.set(String(row.diskCapacity.total.value)); this.diskTotalUnit.set(row.diskCapacity.total.unit); }
        this.original.set({
          serverName: row.serverName, ipAddress: row.ipAddress, status: row.status,
          customerName: row.customerName, role: row.role, usageNote: row.usageNote,
          processorModel: row.processorModel ?? '', memory: this.memoryDisplay(), diskTotal: this.diskTotalDisplay()
        });
      } else {
        this.serverName.set('');
        this.ipAddress.set('');
        this.status.set('');
        this.customerName.set('');
        this.customerId.set(0);
        this.customerIds.set('');
        this.role.set('');
        this.usageNote.set('');
        this.processorModel.set('');
        this.memoryValue.set('');
        this.memoryUnit.set('GB');
        this.diskTotalValue.set('');
        this.diskTotalUnit.set('GB');
        this.original.set({});
      }
      this.validationError.set('');
    });
  }

  toVal(e: Event): string { return (e.target as HTMLInputElement).value; }
  toSelectVal(e: Event): string { return (e.target as HTMLSelectElement).value; }

  onCancel(): void { if (this.hasChanges()) { this.showUnsavedConfirm.set(true); } else { this.closed.emit(); } }
  confirmDiscard(): void { this.showUnsavedConfirm.set(false); this.closed.emit(); }

  onMemoryUnitChange(e: Event): void { this.memoryUnit.set((e.target as HTMLSelectElement).value as 'GB' | 'TB'); }
  onDiskTotalUnitChange(e: Event): void { this.diskTotalUnit.set((e.target as HTMLSelectElement).value as 'GB' | 'TB'); }

  onSave(): void {
    this.validationError.set('');
    if (!this.serverName().trim()) { this.validationError.set('服务器名称不能为空'); return; }
    if (!this.ipAddress().trim()) { this.validationError.set('IP 地址不能为空'); return; }
    if (!this.customerName().trim()) { this.validationError.set('所属客户不能为空'); return; }
    if (!this.role().trim()) { this.validationError.set('服务器角色不能为空'); return; }

    this.saving.set(true);
    const parsedIds = this.customerIds().split(',').map(s => Number(s.trim())).filter(n => n > 0);
    const data: Partial<ServerDetail> = {
      serverName: this.serverName().trim(),
      ipAddress: this.ipAddress().trim(),
      status: this.status(),
      customerName: this.customerName().trim(),
      customerId: this.customerId(),
      customerIds: parsedIds.length > 0 ? parsedIds : (this.customerId() ? [this.customerId()] : []),
      role: this.role().trim(),
      usageNote: this.usageNote().trim(),
      processorModel: this.processorModel().trim() || undefined,
      memory: this.memoryValue() ? { value: this.memoryValue(), unit: this.memoryUnit() } as UnitValue : undefined,
      diskCapacity: this.diskTotalValue() ? { total: { value: this.diskTotalValue(), unit: this.diskTotalUnit() } as UnitValue, partitions: [] } : undefined,
    };

    const row = this.item();
    const promise = this.isNew() ? this.api.create(data) : this.api.update(String(row!.id), { ...data, id: row!.id });
    promise
      .then(() => { this.notification.success(this.isNew() ? '服务器创建成功' : '服务器信息已更新'); this.saving.set(false); this.saved.emit(); })
      .catch((e: unknown) => { handleAsyncError(e, this.notification); this.saving.set(false); });
  }
}
