import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-row-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row-actions">
      <ng-content></ng-content>
    </div>
  `,
  styles: [`
    :host { display: contents; }
    .row-actions { display: flex; gap: var(--app-action-btn-gap, 0.375rem); align-items: center; }
  `],
})
export class RowActionsComponent {}
