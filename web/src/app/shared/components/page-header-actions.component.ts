import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-page-header-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-header-actions">
      <ng-content></ng-content>
    </div>
  `,
  styles: [
    `
      .page-header-actions {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-4, 0.6rem);
        flex-wrap: wrap;
      }
      ::ng-deep .page-header-actions > .btn {
        margin: 0 !important;
      }
    `
  ]
})
export class PageHeaderActionsComponent {}
