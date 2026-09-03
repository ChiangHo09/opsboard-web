import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { ClarityModule } from '@clr/angular';

/**
 * 工具提示单元格组件
 * 封装 ClrTooltip，仅在内容溢出时显示提示
 */
@Component({
  selector: 'app-tooltip-cell',
  standalone: true,
  imports: [ClarityModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tooltip-cell" #container>
      @if (isHtml()) {
        <span [innerHTML]="content()"></span>
      } @else {
        <span>{{ content() }}</span>
      }
      @if (showTooltip()) {
        <clr-tooltip>
          <span clrTooltipContent [innerHTML]="content()"></span>
        </clr-tooltip>
      }
    </div>
  `,
  styles: [
    `
      .tooltip-cell {
        position: relative;
        width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      clr-tooltip {
        position: absolute;
        top: 100%;
        left: 0;
        z-index: 1;
      }
    `
  ]
})
export class TooltipCellComponent implements AfterViewInit, OnDestroy {
  readonly container = viewChild.required<ElementRef>('container');
  readonly content = input('');
  readonly isHtml = input(false);

  private resizeObserver?: ResizeObserver;
  readonly showTooltip = signal(false);

  ngAfterViewInit(): void {
    this.checkOverflow();
    this.setupResizeObserver();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  private setupResizeObserver(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.checkOverflow();
      });
      this.resizeObserver.observe(this.container().nativeElement);
    }
  }

  private checkOverflow(): void {
    const element = this.container().nativeElement;
    const isOverflowing = element.scrollWidth > element.clientWidth;
    this.showTooltip.set(isOverflowing);
  }
}