import { Pipe, PipeTransform } from '@angular/core';
import { stripHtml } from '../utils/strip-html';

@Pipe({ name: 'stripHtml', standalone: true })
export class StripHtmlPipe implements PipeTransform {
  transform(value: unknown): string {
    return stripHtml(value);
  }
}
