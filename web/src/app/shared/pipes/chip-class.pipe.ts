import { Pipe, PipeTransform } from '@angular/core';

const STATUS_CLASS_MAP: Record<string, string> = {
  success: 'label-success',
  danger: 'label-danger',
  warning: 'label-warning',
  info: 'label-info',
  primary: 'label-purple',
  default: 'label-default'
};

@Pipe({ name: 'chipClass', standalone: true })
export class ChipClassPipe implements PipeTransform {
  transform(listClass: string | null | undefined): string {
    if (!listClass) return 'label-default';
    return STATUS_CLASS_MAP[listClass] || 'label-default';
  }
}
