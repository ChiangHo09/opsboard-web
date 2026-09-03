import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ClrIconModule } from '@clr/angular';

export interface DiskPartition {
  mountPoint: string;
  totalBytes: number;
  usedBytes: number;
  fsType: string;
}

@Component({
  selector: 'app-disk-capacity-field',
  standalone: true,
  imports: [ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="disk-capacity-field">
      <div class="field-header">
        <span class="field-label">磁盘容量</span>
        @if (isEditing()) {
          <button type="button" class="btn btn-sm btn-success-outline" (click)="addPartition.emit()">
            <cds-icon shape="plus" size="14"></cds-icon>
            添加分区
          </button>
        }
      </div>

      @for (partition of partitions(); track partition.mountPoint; let i = $index) {
        <div class="partition-item">
          <div class="partition-info">
            <span class="partition-mount">{{ partition.mountPoint }}</span>
            <span class="partition-fs">{{ partition.fsType }}</span>
            <span class="partition-usage">
              {{ formatBytes(partition.usedBytes) }} / {{ formatBytes(partition.totalBytes) }}
              ({{ usagePercent(partition) }}%)
            </span>
          </div>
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
    </div>
  `,
  styles: [
    `
      .disk-capacity-field {
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-3, 0.75rem);
      }
      .field-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .field-label {
        font-weight: var(--clr-h5-font-weight, 600);
        font-size: var(--clr-p2-font-size, 0.65rem);
      }
      .partition-item {
        display: flex;
        flex-direction: column;
        gap: var(--clr-spacing-1, 0.25rem);
        padding: var(--clr-spacing-2, 0.5rem);
        border: 1px solid var(--clr-color-neutral-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        position: relative;
      }
      .partition-info {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-3, 0.75rem);
        font-size: var(--clr-p3-font-size, 0.6rem);
      }
      .partition-mount {
        font-weight: 500;
        color: var(--clr-color-neutral-800, #1a1a1a);
      }
      .partition-fs {
        color: var(--clr-color-neutral-600, #666666);
      }
      .partition-usage {
        margin-left: auto;
        color: var(--clr-color-neutral-700, #313131);
      }
      .partition-bar {
        height: 6px;
        background: var(--clr-color-neutral-200, #cccccc);
        border-radius: 3px;
        overflow: hidden;
      }
      .partition-bar-fill {
        height: 100%;
        background: var(--clr-color-action-600, #005983);
        border-radius: 3px;
        transition: width 0.3s ease;
      }
      .partition-bar-fill.warning {
        background: var(--clr-color-warning-700, #c21d00);
      }
      .partition-bar-fill.danger {
        background: var(--clr-color-danger-600, #e62700);
      }
      .remove-btn {
        position: absolute;
        top: var(--clr-spacing-2, 0.5rem);
        right: var(--clr-spacing-2, 0.5rem);
      }
      .no-partitions {
        padding: var(--clr-spacing-4, 1rem);
        text-align: center;
        color: var(--clr-color-neutral-500, #999999);
        font-size: var(--clr-p3-font-size, 0.6rem);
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
}
