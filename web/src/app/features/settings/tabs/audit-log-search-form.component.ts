import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface AuditLogSearchParams {
  userId: string;
  action: string;
}

@Component({
  selector: 'app-audit-log-search-form',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .search-form { padding: 0; }
      .form-group {
        display: flex; flex-direction: column;
        margin-bottom: 1rem;
      }
      .form-group label {
        font-size: 0.75rem; font-weight: var(--cds-alias-typography-font-weight-semibold);
        margin-bottom: 0.375rem;
        color: var(--cds-global-color-gray-700, #565656);
      }
      .form-group input {
        padding: 0.5rem 0.75rem; font-size: 0.875rem;
        border: 1px solid var(--cds-global-color-gray-400, #9a9a9a); border-radius: 4px;
        background: white;
      }
      .form-group input:focus {
        outline: none;
        border-color: var(--app-color-action-600, #0072a3);
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-group">
        <label>用户ID</label>
        <input [ngModel]="values().userId" (ngModelChange)="updateField('userId', $event)" />
      </div>
      <div class="form-group">
        <label>行为(Action)</label>
        <input [ngModel]="values().action" (ngModelChange)="updateField('action', $event)" />
      </div>
    </div>
  `
})
export class AuditLogSearchFormComponent {
  readonly values = input.required<AuditLogSearchParams>();
  readonly onChange = input.required<(v: AuditLogSearchParams) => void>();

  updateField(field: keyof AuditLogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
