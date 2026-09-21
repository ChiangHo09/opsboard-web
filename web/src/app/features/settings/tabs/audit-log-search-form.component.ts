import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';

export interface AuditLogSearchParams {
  userId: string;
  action: string;
}

@Component({
  selector: 'app-audit-log-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .search-form { padding: 0; display: flex; flex-direction: column; gap: .5rem; }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container {
        display: flex;
        flex-direction: column;
        width: 100%;
        max-width: 100%;
      }
      ::ng-deep .search-form .clr-form-control {
        margin-top: 0 !important;
        width: 100%;
        max-width: 100%;
      }
      ::ng-deep .search-form .clr-control-container,
      ::ng-deep .search-form .clr-input-wrapper,
      ::ng-deep .search-form .clr-input-group,
      ::ng-deep .search-form .clr-select-wrapper {
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form .clr-input,
      ::ng-deep .search-form .clr-select,
      ::ng-deep .search-form input[type="date"] {
        display: flex;
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form input[type="date"] {
        position: relative;
      }
      ::ng-deep .search-form input[type="date"]::-webkit-calendar-picker-indicator {
        position: absolute;
        right: 0;
        cursor: pointer;
      }
    `
  ],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>用户ID</label>
        <input clrInput type="text" [ngModel]="values().userId" (ngModelChange)="updateField('userId', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>行为(Action)</label>
        <input clrInput type="text" [ngModel]="values().action" (ngModelChange)="updateField('action', $event)" />
      </clr-input-container>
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
