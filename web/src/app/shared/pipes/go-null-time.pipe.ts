import { Pipe, PipeTransform } from '@angular/core';
import { GoNullString } from '../models/common';
import { formatDate } from '../utils/formatters';

@Pipe({ name: 'goNullTime', standalone: true })
export class GoNullTimePipe implements PipeTransform {
  transform(value: string | GoNullString | null | undefined, placeholder = '-'): string {
    return formatDate(value, placeholder);
  }
}
