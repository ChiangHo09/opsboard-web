import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';

export interface UserSearchParams {
  uuid: string;
  username: string;
  nickname: string;
}

@Component({
  selector: 'app-user-search-form',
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
        <label>UUID</label>
        <input clrInput type="text" [ngModel]="values().uuid" (ngModelChange)="updateField('uuid', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>登录账号</label>
        <input clrInput type="text" [ngModel]="values().username" (ngModelChange)="updateField('username', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>显示名称</label>
        <input clrInput type="text" [ngModel]="values().nickname" (ngModelChange)="updateField('nickname', $event)" />
      </clr-input-container>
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
