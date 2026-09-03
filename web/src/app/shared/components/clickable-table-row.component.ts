import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
  HostListener,
} from '@angular/core';
import { ClarityModule } from '@clr/angular';

export interface ColumnConfig<T> {
  id: string;
  label: string;
  renderCell: (row: T) => string;
  width?: string;
}

@Component({
  selector: 'app-clickable-table-row',
  standalone: true,
  imports: [ClarityModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="row-container"
      [class.selected]="selected()"
      [class.interactive]="interactive()"
      (click)="rowClick.emit($event)"
    >
      <div class="row-content">
        @for (col of columns(); track col.id) {
          <div class="cell" [style.width]="col.width ?? 'auto'">
            {{ col.renderCell(row()) }}
          </div>
        }
      </div>

      @if (actions()) {
        <div class="row-actions" [class.visible]="isHovered()">
          <ng-content select="[actions]"></ng-content>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .row-container {
        display: flex;
        align-items: center;
        min-height: 53px;
        padding: 0 var(--clr-spacing-4, 1rem);
        border-bottom: 1px solid var(--clr-color-neutral-200, #cccccc);
        transition: background-color 0.15s ease;
      }
      .row-container.interactive {
        cursor: pointer;
      }
      .row-container.interactive:hover {
        background-color: var(--clr-color-action-50, #0072a30a);
      }
      .row-container.selected {
        background-color: var(--clr-color-action-100, #0072a314);
      }
      .row-container.selected:hover {
        background-color: var(--clr-color-action-100, #0072a314);
      }
      .row-content {
        display: flex;
        flex: 1;
        align-items: center;
        overflow: hidden;
      }
      .cell {
        display: flex;
        align-items: center;
        padding: 0 var(--clr-spacing-4, 1rem);
        height: 53px;
        flex-shrink: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cell:not([style]) {
        flex: 1 1 0;
      }
      .row-actions {
        position: absolute;
        right: var(--clr-spacing-4, 1rem);
        top: 50%;
        transform: translateY(-50%);
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.2s, visibility 0.2s;
        display: flex;
        gap: var(--clr-spacing-2, 0.5rem);
        padding: var(--clr-spacing-1, 0.25rem);
        background: var(--clr-color-neutral-0, #ffffff);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
      }
      .row-actions.visible {
        opacity: 1;
        visibility: visible;
      }
    `,
  ],
  host: {
    '[style.position]': '"relative"',
  },
})
export class ClickableTableRowComponent<T extends { id: string }> {
  readonly row = input.required<T>();
  readonly columns = input.required<ColumnConfig<T>[]>();
  readonly selected = input(false);
  readonly interactive = input(true);
  readonly actions = input(false);

  readonly rowClick = output<MouseEvent>();

  readonly isHovered = signal(false);

  @HostListener('mouseenter')
  onMouseEnter(): void {
    this.isHovered.set(true);
  }

  @HostListener('mouseleave')
  onMouseLeave(): void {
    this.isHovered.set(false);
  }
}
