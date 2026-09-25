import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrIcon } from '@clr/angular';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';

export interface DiskPartition {
  mountPoint: string;
  totalBytes: number;
  usedBytes: number;
  fsType: string;
}

@Component({
  selector: 'app-disk-capacity-field',
  standalone: true,
  imports: [ClrIcon, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="disk-capacity-field">
      <div class="field-header">
        <span class="field-label">磁盘容量</span>
      </div>

      @for (partition of partitions(); track $index; let i = $index) {
        <div class="partition-item">
          @if (isEditing()) {
            <div class="partition-edit-row">
              <clr-input-container class="partition-field">
                <label>挂载点</label>
                <input clrInput [value]="partition.mountPoint" (input)="onFieldChange(i, 'mountPoint', $event)" placeholder="/data" />
              </clr-input-container>
              <clr-input-container class="partition-field">
                <label>文件系统</label>
                <input clrInput [value]="partition.fsType" (input)="onFieldChange(i, 'fsType', $event)" placeholder="ext4" />
              </clr-input-container>
              <clr-input-container class="partition-field">
                <label>总容量（GB）</label>
                <input clrInput type="number" [value]="partition.totalBytes / 1073741824" (input)="onBytesChange(i, 'totalBytes', $event)" placeholder="0" />
              </clr-input-container>
              <clr-input-container class="partition-field">
                <label>已用（GB）</label>
                <input clrInput type="number" [value]="partition.usedBytes / 1073741824" (input)="onBytesChange(i, 'usedBytes', $event)" placeholder="0" />
              </clr-input-container>
            </div>
          } @else {
            <div class="partition-info">
              <span class="partition-mount">{{ partition.mountPoint }}</span>
              <span class="partition-fs">{{ partition.fsType }}</span>
              <span class="partition-usage">
                {{ formatBytes(partition.usedBytes) }} / {{ formatBytes(partition.totalBytes) }}
                ({{ usagePercent(partition) }}%)
              </span>
            </div>
          }
          <div class="partition-bar">
            <div
              class="partition-bar-fill"
              [style.width.%]="usagePercent(partition)"
              [class.warning]="usagePercent(partition) > 80"
              [class.danger]="usagePercent(partition) > 90"
            ></div>
          </div>
          @if (isEditing()) {
            <button
              type="button"
              class="btn btn-sm btn-icon remove-btn"
              (click)="removePartition.emit(i)"
              title="移除分区"
            >
              <cds-icon shape="trash" size="14"></cds-icon>
            </button>
          }
        </div>
      }

      @if (partitions().length === 0) {
        <div class="no-partitions">暂无分区信息</div>
      }

      @if (isEditing()) {
        <div class="add-partition-row">
          <button type="button" class="btn btn-sm btn-outline add-partition-btn" (click)="addPartition.emit()">
            + 添加分区
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .disk-capacity-field {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-3, 0.75rem);
      }
      .field-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .field-label {
        font-weight: var(--cds-alias-typography-font-weight-medium, 600);
        font-size: var(--app-p2-font-size);
      }
      .partition-item {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
        padding: var(--app-spacing-2, 0.5rem);
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        position: relative;
      }
      .partition-info {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-3, 0.75rem);
        font-size: var(--app-p3-font-size);
      }
      .partition-mount {
        font-weight: var(--cds-alias-typography-font-weight-medium);
        color: var(--clr-forms-text-disabled-color, #6a7a81);
      }
      .partition-fs {
        color: var(--clr-forms-text-disabled-color, #6a7a81);
      }
      .partition-usage {
        margin-left: auto;
        color: var(--clr-forms-text-disabled-color, #6a7a81);
      }
      .partition-bar {
        height: 6px;
        background: var(--cds-global-color-gray-200, #cccccc);
        border-radius: 3px;
        overflow: hidden;
      }
      .partition-bar-fill {
        height: 100%;
        background: var(--app-color-action-600, #005983);
        border-radius: 3px;
        transition: width 0.3s ease;
      }
      .partition-bar-fill.warning {
        background: var(--cds-alias-status-danger-shade, #c21d00);
      }
      .partition-bar-fill.danger {
        background: var(--cds-alias-status-danger, #e62700);
      }
      .remove-btn {
        position: absolute;
        top: var(--app-spacing-2, 0.5rem);
        right: var(--app-spacing-2, 0.5rem);
      }
      .partition-edit-row {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
        flex-wrap: wrap;
      }
      .partition-field {
        flex: 1;
        min-width: 120px;
      }
      .no-partitions {
        padding: var(--app-spacing-4, 1rem);
        text-align: center;
        color: var(--cds-global-color-gray-400, #999999);
        font-size: var(--app-p3-font-size);
      }
      .add-partition-row {
        display: flex;
        justify-content: flex-start;
        margin-top: var(--app-spacing-1, 0.25rem);
      }
      .add-partition-btn {
        width: calc(100% * 2 / 3);
        margin: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    `,
  ],
})
export class DiskCapacityFieldComponent {
  readonly partitions = input.required<DiskPartition[]>();
  readonly isEditing = input(false);

  readonly addPartition = output<void>();
  readonly removePartition = output<number>();
  readonly updatePartition = output<{ index: number; partition: DiskPartition }>();

  usagePercent(partition: DiskPartition): number {
    if (partition.totalBytes === 0) return 0;
    return Math.round((partition.usedBytes / partition.totalBytes) * 100);
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const k = 1024;
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const value = bytes / Math.pow(k, i);
    return `${value.toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
  }

  onFieldChange(index: number, field: 'mountPoint' | 'fsType', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    const updated = { ...this.partitions()[index], [field]: value };
    this.updatePartition.emit({ index, partition: updated });
  }

  onBytesChange(index: number, field: 'totalBytes' | 'usedBytes', event: Event): void {
    const gbValue = Number((event.target as HTMLInputElement).value) || 0;
    const bytes = gbValue * 1073741824;
    const updated = { ...this.partitions()[index], [field]: bytes };
    this.updatePartition.emit({ index, partition: updated });
  }
}
