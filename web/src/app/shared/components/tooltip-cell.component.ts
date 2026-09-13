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
import { ClrTooltipModule } from '@clr/angular/popover/tooltip';
import { StripHtmlPipe } from '../pipes/strip-html.pipe';

/**
 * 工具提示单元格组件
 * 封装 ClrTooltip，仅在内容溢出时显示提示
 */
@Component({
  selector: 'app-tooltip-cell',
  standalone: true,
  imports: [ClrTooltipModule, StripHtmlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tooltip-cell" #container>
      @if (isHtml()) {
        <span>{{ content() | stripHtml }}</span>
      } @else {
        <span>{{ content() }}</span>
      }
      @if (showTooltip()) {
        <clr-tooltip>
          <span class="tappable">
            <span clrTooltipTrigger class="trigger-overlay"></span>
          </span>
          <clr-tooltip-content *clrIfOpen clrPosition="bottom-left">
            @if (isHtml()) {
              <span>{{ content() | stripHtml }}</span>
            } @else {
              {{ content() }}
            }
          </clr-tooltip-content>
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
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
      }
      .trigger-overlay {
        position: absolute;
        inset: 0;
        display: block;
        cursor: default;
      }
    `
  ]
})
export class TooltipCellComponent implements AfterViewInit, OnDestroy {
  readonly container = viewChild<ElementRef>('container');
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
      this.resizeObserver.observe(this.container()!.nativeElement);
    }
  }

  private checkOverflow(): void {
    const element = this.container()!.nativeElement;
    const isOverflowing = element.scrollWidth > element.clientWidth;
    this.showTooltip.set(isOverflowing);
  }
}