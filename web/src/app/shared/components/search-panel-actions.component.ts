import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-search-panel-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search-panel-actions">
      <ng-content></ng-content>
    </div>
  `,
  styles: [
    `
      .search-panel-actions {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: var(--cds-global-space-4, 0.6rem);
      }
      ::ng-deep .search-panel-actions > .btn {
        margin: 0 !important;
      }
    `
  ]
})
export class SearchPanelActionsComponent {}
