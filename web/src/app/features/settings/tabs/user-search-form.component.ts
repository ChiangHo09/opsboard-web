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
      .search-form { padding: 0.75rem; }
      .form-row { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
      .form-group { display: flex; flex-direction: column; min-width: 140px; flex: 1; }
      .form-group label { font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem; text-transform: uppercase; }
      .form-group input {
        padding: 0.375rem 0.5rem; font-size: 0.8125rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 3px;
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-row">
        <div class="form-group">
          <label>UUID</label>
          <input [ngModel]="values().uuid" (ngModelChange)="updateField('uuid', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>登录账号</label>
          <input [ngModel]="values().username" (ngModelChange)="updateField('username', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>显示名称</label>
          <input [ngModel]="values().nickname" (ngModelChange)="updateField('nickname', $event)" (keydown.enter)="onSearch()" />
        </div>
      </div>
    </div>
  `
})
export class UserSearchFormComponent {
  readonly values = input.required<UserSearchParams>();
  readonly onChange = input.required<(v: UserSearchParams) => void>();
  readonly onSearch = input.required<() => void>();

  updateField(field: keyof UserSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
