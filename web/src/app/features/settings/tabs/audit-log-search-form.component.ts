import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { SEARCH_FORM_STYLES } from '../../../shared/styles/search-form-styles';

export interface AuditLogSearchParams {
  userId: string;
  action: string;
}

@Component({
  selector: 'app-audit-log-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SEARCH_FORM_STYLES],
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
