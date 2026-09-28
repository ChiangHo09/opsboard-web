import DOMPurify from 'dompurify';

export function stripHtml(value: unknown): string {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value !== 'string' || !value) return '';
  const fragment = DOMPurify.sanitize(value, { RETURN_DOM_FRAGMENT: true });
  return fragment.textContent ?? '';
}
