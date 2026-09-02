import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { EnterSubmitDirective } from './enter-submit.directive';

@Component({
  standalone: true,
  imports: [EnterSubmitDirective],
  template: '<div [appEnterSubmit]="onEnter"></div>'
})
class HostComponent {
  onEnter = vi.fn();
}

describe('EnterSubmitDirective', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();
  });

  it('Enter 键触发回调，且合成输入中不触发', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const div = fixture.nativeElement.querySelector('div');

    div.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(fixture.componentInstance.onEnter).toHaveBeenCalledTimes(1);

    div.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true })
    );
    expect(fixture.componentInstance.onEnter).toHaveBeenCalledTimes(1);
  });
});
