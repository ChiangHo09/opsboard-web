import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CrazyThursdayEggComponent } from './crazy-thursday-egg.component';

describe('CrazyThursdayEggComponent', () => {
  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  let fixture: ComponentFixture<CrazyThursdayEggComponent>;
  let emitted: boolean[];

  beforeEach(async () => {
    emitted = [];
    await TestBed.configureTestingModule({
      imports: [CrazyThursdayEggComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(CrazyThursdayEggComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentInstance.openChange.subscribe((v: boolean) => emitted.push(v));
    fixture.detectChanges();
  });

  it('渲染假运行时异常弹窗：标题、副标题、图标、CRAZY THURSDAY 字标与双按钮', () => {
    const el: HTMLElement = fixture.nativeElement;
    const modal = el.querySelector('.modal') as HTMLElement;

    expect(modal).not.toBeNull();
    expect(modal.querySelector('.egg-title-main')?.textContent?.trim()).toBe(
      'Runtime Exception Detected'
    );
    expect(modal.querySelector('.egg-title-sub')?.textContent?.trim()).toContain(
      'A critical system error has occurred'
    );
    expect(modal.querySelector('.egg-icon cds-icon')).not.toBeNull();
    expect(modal.querySelector('.egg-brand')?.textContent?.trim()).toBe('Crazy Thursday');

    const buttons = Array.from(modal.querySelectorAll('.modal-footer button')).map(
      (b) => b.textContent?.trim()
    );
    expect(buttons).toEqual(['下次一定', '下班就去']);
  });

  it('堆栈区展示 KFC-CrazyThursday 假 panic 堆栈', () => {
    const el: HTMLElement = fixture.nativeElement;
    const stack = el.querySelector('.egg-stack')?.textContent ?? '';
    expect(stack).toContain('panic: fatal error: KFC-CrazyThursday-Whoever-V-Me-50');
    expect(stack).toContain('insufficient funds');
    expect(stack).toContain('exit status 2');
  });

  it('body 使用 .detail-content 公共结构（间距由 DETAIL_FORM_STYLES 统管）', () => {
    const el: HTMLElement = fixture.nativeElement;
    const body = el.querySelector('.modal-body .detail-content');
    expect(body).not.toBeNull();
    expect(body?.querySelector('.egg-stack')).not.toBeNull();
  });

  it('点击「下班就去」或「下次一定」均 emit openChange(false) 关闭', () => {
    const el: HTMLElement = fixture.nativeElement;
    const buttons = Array.from(el.querySelectorAll('.modal-footer button')) as HTMLButtonElement[];

    buttons[1].click();
    expect(emitted).toEqual([false]);

    buttons[0].click();
    expect(emitted).toEqual([false, false]);
  });

  it('footer 不叠加 padding-top：堆栈上下间距由 .detail-content padding 单一来源统管', () => {
    const el: HTMLElement = fixture.nativeElement;
    const footer = el.querySelector('.modal-footer.egg-footer') as HTMLElement;

    expect(footer).not.toBeNull();
    expect(getComputedStyle(footer).paddingTop).toBe('0px');
  });

  it('宿主不泄漏 DETAIL_FORM_STYLES 布局：高度 0 不占父 flex 空间', () => {
    const host: HTMLElement = fixture.nativeElement;
    const style = getComputedStyle(host);

    expect(style.flexGrow).toBe('0');
    expect(style.height).toBe('0px');
  });
});
