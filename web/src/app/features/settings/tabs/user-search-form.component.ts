import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { SEARCH_FORM_STYLES } from '../../../shared/styles/search-form-styles';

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
  styles: [SEARCH_FORM_STYLES],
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
