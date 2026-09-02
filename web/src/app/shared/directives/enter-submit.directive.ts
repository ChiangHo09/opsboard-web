import { Directive, ElementRef, inject, input } from '@angular/core';

@Directive({ selector: '[appEnterSubmit]', standalone: true })
export class EnterSubmitDirective {
  readonly appEnterSubmit = input.required<() => void>();

  private readonly el = inject(ElementRef<HTMLElement>);

  constructor() {
    const host = this.el.nativeElement;
    host.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        this.appEnterSubmit()();
      }
    });
  }
}
