import { Component, inject, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ErrorBoundaryService } from '../../core/error/error-boundary.service';
import { ErrorReportService } from '../../core/error/error-report.service';
import { ErrorBoundaryComponent } from './error-boundary.component';

@Component({
  selector: 'app-test-probe',
  standalone: true,
  template: '',
})
class ProbeComponent {
  readonly service = inject(ErrorBoundaryService);
}

@Component({
  standalone: true,
  imports: [ErrorBoundaryComponent, ProbeComponent],
  template: `
    <app-error-boundary>
      <p class="projected">projected content</p>
      <app-test-probe #probe />
    </app-error-boundary>
  `,
})
class DiHostComponent {
  readonly probe = viewChild.required('probe', { read: ProbeComponent });
}

@Component({
  standalone: true,
  imports: [ErrorBoundaryComponent],
  template: `
    <app-error-boundary (retry)="retryCount = retryCount + 1">
      <p class="projected">projected content</p>
    </app-error-boundary>
  `,
})
class TestHostComponent {
  retryCount = 0;
}

describe('ErrorBoundaryComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ErrorReportService, useValue: { report: vi.fn() } }],
    });
  });

  function boundaryOf(fixture: ComponentFixture<TestHostComponent>): ErrorBoundaryComponent {
    return fixture.debugElement.query(By.directive(ErrorBoundaryComponent))
      .componentInstance as ErrorBoundaryComponent;
  }

  function createHost() {
    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    return fixture;
  }

  function clickRetry(fixture: ComponentFixture<TestHostComponent>): void {
    const root = fixture.nativeElement as HTMLElement;
    const button = Array.from(root.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === '重试'
    );
    expect(button).toBeDefined();
    button!.click();
    fixture.detectChanges();
  }

  it('正常态渲染投影内容，不渲染兜底 UI', () => {
    const fixture = createHost();

    expect(fixture.nativeElement.querySelector('.projected')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-error-fallback')).toBeNull();
  });

  it('runSafe 捕获错误后渲染区域兜底并隐藏投影内容，错误已上报', () => {
    const reportMock = TestBed.inject(ErrorReportService).report as ReturnType<typeof vi.fn>;
    const fixture = createHost();

    boundaryOf(fixture).runSafe(() => {
      throw new Error('boundary-boom');
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('此模块加载失败');
    expect(fixture.nativeElement.querySelector('.projected')).toBeNull();
    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'boundary-boom' })
    );
  });

  it('点击「重试」先复位并输出 retry 事件，投影内容恢复', () => {
    const fixture = createHost();

    boundaryOf(fixture).runSafe(() => {
      throw new Error('retry-boom');
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-error-fallback')).not.toBeNull();

    clickRetry(fixture);

    expect(fixture.componentInstance.retryCount).toBe(1);
    expect(fixture.nativeElement.querySelector('app-error-fallback')).toBeNull();
    expect(fixture.nativeElement.querySelector('.projected')).not.toBeNull();
  });

  it('投影内容经 host 依赖注入拿到边界组件的同一 ErrorBoundaryService 实例', () => {
    const fixture = TestBed.createComponent(DiHostComponent);
    fixture.detectChanges();

    const boundaryService = fixture.debugElement
      .query(By.directive(ErrorBoundaryComponent))
      .injector.get(ErrorBoundaryService);

    expect(fixture.componentInstance.probe().service).toBe(boundaryService);
  });
});
