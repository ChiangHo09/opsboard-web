import { Pipe, PipeTransform } from '@angular/core';
import { GoNullString } from '../models/common';
import { formatDate, formatDateTime } from '../utils/formatters';

@Pipe({ name: 'goNullTime', standalone: true })
export class GoNullTimePipe implements PipeTransform {
  transform(
    value: string | GoNullString | null | undefined,
    placeholder = '-',
    withTime = false
  ): string {
    return withTime ? formatDateTime(value, placeholder) : formatDate(value, placeholder);
  }
}
