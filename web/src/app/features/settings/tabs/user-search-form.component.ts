import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface UserSearchParams {
  uuid: string;
  username: string;
  nickname: string;
}

@Component({
  selector: 'app-user-search-form',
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
        font-size: 0.75rem; font-weight: 600;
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
        <label>UUID</label>
        <input [ngModel]="values().uuid" (ngModelChange)="updateField('uuid', $event)" />
      </div>
      <div class="form-group">
        <label>登录账号</label>
        <input [ngModel]="values().username" (ngModelChange)="updateField('username', $event)" />
      </div>
      <div class="form-group">
        <label>显示名称</label>
        <input [ngModel]="values().nickname" (ngModelChange)="updateField('nickname', $event)" />
      </div>
    </div>
  `
})
export class UserSearchFormComponent {
  readonly values = input.required<UserSearchParams>();
  readonly onChange = input.required<(v: UserSearchParams) => void>();

  updateField(field: keyof UserSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
