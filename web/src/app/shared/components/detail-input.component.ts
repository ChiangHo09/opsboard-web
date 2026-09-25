import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';

@Component({
  selector: 'app-detail-input',
  standalone: true,
  imports: [ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <clr-input-container>
      <label>
        {{ label() }}
        @if (required()) {
          <span class="required">*</span>
        }
      </label>
      <input
        clrInput
        [type]="type()"
        [placeholder]="placeholder()"
        [disabled]="disabled() || !isEditing()"
        [value]="value()"
        (input)="onInput($event)"
      />
    </clr-input-container>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }
      clr-input-container {
        width: 100%;
        margin-top: 0 !important;
      }
      ::ng-deep clr-input-container .clr-form-control,
      ::ng-deep clr-input-container .clr-control-container,
      ::ng-deep clr-input-container .clr-input-wrapper {
        width: 100% !important;
        max-width: 100% !important;
        margin-top: 0 !important;
      }
      ::ng-deep clr-input-container .clr-input {
        width: 100% !important;
        max-width: 100% !important;
      }
      .required {
        color: var(--cds-alias-status-danger, #e62700);
        margin-left: 2px;
      }
    `,
  ],
})
export class DetailInputComponent {
  readonly label = input<string>('');
  readonly value = input<string | number>('');
  readonly placeholder = input<string>('');
  readonly required = input<boolean>(false);
  readonly isEditing = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly type = input<string>('text');

  readonly valueChange = output<string>();

  onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.valueChange.emit(target.value);
  }
}
