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
    <div class="tooltip-cell">
      <span class="cell-content" #contentHost>
        @if (content()) {
          @if (isHtml()) {
            {{ content() | stripHtml }}
          } @else {
            {{ content() }}
          }
        } @else {
          <ng-content />
        }
      </span>
      @if (showTooltip()) {
        <clr-tooltip>
          <span class="tappable">
            <span clrTooltipTrigger class="trigger-overlay"></span>
          </span>
          <clr-tooltip-content *clrIfOpen clrPosition="bottom-left">
            {{ tooltipText() }}
          </clr-tooltip-content>
        </clr-tooltip>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        min-width: 0;
      }
      .tooltip-cell {
        position: relative;
        width: 100%;
      }
      .cell-content {
        display: block;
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
  readonly contentHost = viewChild<ElementRef<HTMLElement>>('contentHost');
  readonly content = input('');
  readonly isHtml = input(false);
  readonly maxTooltipLength = input(200);

  private resizeObserver?: ResizeObserver;
  private mutationObserver?: MutationObserver;
  readonly showTooltip = signal(false);
  readonly tooltipText = signal('');

  ngAfterViewInit(): void {
    this.checkOverflow();
    this.setupObservers();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.mutationObserver?.disconnect();
  }

  private setupObservers(): void {
    const element = this.contentHost()?.nativeElement;
    if (!element) {
      return;
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.checkOverflow();
      });
      this.resizeObserver.observe(element);
    }
    if (typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver(() => {
        this.checkOverflow();
      });
      this.mutationObserver.observe(element, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
  }

  private checkOverflow(): void {
    const element = this.contentHost()?.nativeElement;
    if (!element) {
      return;
    }
    this.tooltipText.set(this.truncate((element.textContent ?? '').trim()));
    this.showTooltip.set(element.scrollWidth > element.clientWidth);
  }

  private truncate(text: string): string {
    const max = this.maxTooltipLength();
    return max > 0 && text.length > max ? `${text.slice(0, max)}…` : text;
  }
}