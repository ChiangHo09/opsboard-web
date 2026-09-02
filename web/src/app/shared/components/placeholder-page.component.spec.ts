import { TestBed } from '@angular/core/testing';
import { PlaceholderPageComponent } from './placeholder-page.component';

describe('PlaceholderPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlaceholderPageComponent]
    }).compileComponents();
  });

  it('渲染路由 data.title', () => {
    const fixture = TestBed.createComponent(PlaceholderPageComponent);
    fixture.componentRef.setInput('title', '概览');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('概览');
  });
});
