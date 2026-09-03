import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrIconModule } from '@clr/angular';

/**
 * 操作按钮组件
 * 封装常见的添加、导出、搜索按钮
 */
@Component({
  selector: 'app-action-buttons',
  standalone: true,
  imports: [ClrIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="action-buttons">
      @if (showAdd()) {
        <button type="button" class="btn btn-success-outline" (click)="addClick.emit()">
          <cds-icon shape="plus" size="16"></cds-icon>
          添加
        </button>
      }
      @if (showExport()) {
        <button type="button" class="btn btn-outline" (click)="exportClick.emit()">
          <cds-icon shape="download" size="16"></cds-icon>
          导出
        </button>
      }
      @if (showSearch()) {
        <button type="button" class="btn btn-outline" (click)="searchClick.emit()">
          <cds-icon shape="search" size="16"></cds-icon>
          搜索
        </button>
      }
    </div>
  `,
  styles: [
    `
      .action-buttons {
        display: flex;
        gap: var(--clr-spacing-2, 0.5rem);
        flex-wrap: wrap;
      }
      button {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-1, 0.25rem);
      }
    `
  ]
})
export class ActionButtonsComponent {
  readonly showAdd = input(false);
  readonly showExport = input(false);
  readonly showSearch = input(false);

  readonly addClick = output<void>();
  readonly exportClick = output<void>();
  readonly searchClick = output<void>();
}