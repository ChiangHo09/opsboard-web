import { Pipe, PipeTransform } from '@angular/core';
import DOMPurify from 'dompurify';

@Pipe({ name: 'stripHtml', standalone: true })
export class StripHtmlPipe implements PipeTransform {
  transform(value: unknown): string {
    if (typeof value !== 'string' || !value) return '';
    const fragment = DOMPurify.sanitize(value, { RETURN_DOM_FRAGMENT: true });
    return fragment.textContent ?? '';
  }
}
