import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrIcon } from '@clr/angular';

@Component({
  selector: 'app-row-actions',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row-actions">
      @if (showCustom()) {
        <button
          type="button"
          class="row-action-btn"
          [class]="customColorClass()"
          [title]="customTitle()"
          (click)="customClick.emit(); $event.stopPropagation()"
        >
          <cds-icon [shape]="customIcon()" [size]="iconSize()"></cds-icon>
        </button>
      }
      @if (showToggle()) {
        <button
          type="button"
          class="row-action-btn"
          [class]="toggleColorClass()"
          [title]="toggleTitle()"
          (click)="toggleClick.emit(); $event.stopPropagation()"
        >
          <cds-icon [shape]="toggleIcon()" [size]="iconSize()"></cds-icon>
        </button>
      }
      @if (showDelete()) {
        <button
          type="button"
          class="row-action-btn row-action-btn--danger"
          [title]="deleteTitle()"
          [attr.aria-label]="deleteAriaLabel()"
          (click)="deleteClick.emit(); $event.stopPropagation()"
        >
          <cds-icon shape="trash" [size]="iconSize()"></cds-icon>
        </button>
      }
    </div>
  `,
  styles: [`
    :host { display: contents; }
    .row-actions { display: flex; gap: var(--app-action-btn-gap, 0.375rem); align-items: center; }
    .row-action-btn {
      background: none;
      border: none;
      cursor: pointer;
      width: var(--app-action-btn-size, 1.5rem);
      height: var(--app-action-btn-size, 1.5rem);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--app-action-btn-radius, 0.25rem);
      line-height: 1;
      transition: background-color 0.15s ease;
    }
    .row-action-btn:hover {
      background-color: var(--app-action-btn-bg-hover, var(--cds-global-color-gray-50, #fafafa));
    }
    .row-action-btn:active {
      background-color: var(--app-action-btn-bg-active, var(--cds-global-color-gray-100, #f0f0f0));
    }
    .row-action-btn--success { color: var(--cds-alias-status-success-shade); }
    .row-action-btn--success:hover { background-color: var(--cds-alias-status-success-tint, #e3f8e5); }
    .row-action-btn--success:active { background-color: var(--cds-alias-status-success-shade); color: #fff; }
    .row-action-btn--warning { color: var(--cds-alias-status-warning-shade); }
    .row-action-btn--warning:hover { background-color: var(--app-color-warning-50, #fff3cd); }
    .row-action-btn--warning:active { background-color: var(--cds-alias-status-warning-shade); color: #fff; }
    .row-action-btn--danger  { color: var(--cds-alias-status-danger-shade); }
    .row-action-btn--danger:hover { background-color: var(--cds-alias-status-danger-tint, #e627000d); }
    .row-action-btn--danger:active { background-color: var(--cds-alias-status-danger-shade); color: #fff; }
    .row-action-btn--action  { color: var(--app-color-action-600); }
    .row-action-btn--action:hover { background-color: var(--app-color-action-50, #e1f1f6); }
    .row-action-btn--action:active { background-color: var(--app-color-action-600); color: #fff; }
  `],
})
export class RowActionsComponent {
  readonly showCustom = input(false);
  readonly customIcon = input('');
  readonly customTitle = input('');
  readonly customColorClass = input('row-action-btn--action');

  readonly showToggle = input(false);
  readonly toggleTitle = input('');
  readonly toggleIcon = input('check');
  readonly toggleColorClass = input('row-action-btn--success');

  readonly showDelete = input(false);
  readonly deleteTitle = input('删除');
  readonly deleteAriaLabel = input('删除');

  readonly iconSize = input('16');

  readonly customClick = output<void>();
  readonly toggleClick = output<void>();
  readonly deleteClick = output<void>();
}
