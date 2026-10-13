import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { Editor } from '@tiptap/core';
import { CommonModule } from '@angular/common';
import { ClrIcon } from '@clr/angular/icon';

@Component({
  selector: 'app-editor-toolbar',
  standalone: true,
  imports: [CommonModule, ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (editor) {
      <div class="toolbar">
        <div class="toolbar-group font-size-group">
          <button class="tool-btn" type="button" title="缩小字号" aria-label="缩小字号" (click)="adjustFontSize(-2)">
            <cds-icon shape="minus" size="14"></cds-icon>
          </button>
          <select class="font-size-select" aria-label="字号" [value]="currentFontSize()" (change)="onFontSizeChange($event)">
            @for (s of FONT_SIZES; track s) {
              <option [value]="s">{{ s }}</option>
            }
            @if (!isPredefinedSize(currentFontSize())) {
              <option [value]="currentFontSize()" hidden>{{ currentFontSize() }}</option>
            }
          </select>
          <button class="tool-btn" type="button" title="增大字号" aria-label="增大字号" (click)="adjustFontSize(2)">
            <cds-icon shape="plus" size="14"></cds-icon>
          </button>
        </div>

        <div class="divider"></div>

        <div class="toolbar-group">
          <button class="tool-btn" type="button" [class.active]="editor.isActive('bold')" (click)="editor.chain().focus().toggleBold().run()" title="加粗" aria-label="加粗">
            <cds-icon shape="bold" size="14"></cds-icon>
          </button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('italic')" (click)="editor.chain().focus().toggleItalic().run()" title="斜体" aria-label="斜体">
            <cds-icon shape="italic" size="14"></cds-icon>
          </button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('strike')" (click)="editor.chain().focus().toggleStrike().run()" title="删除线" aria-label="删除线">
            <cds-icon shape="strikethrough" size="14"></cds-icon>
          </button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('codeBlock')" (click)="editor.chain().focus().toggleCodeBlock().run()" title="代码块" aria-label="代码块">
            <cds-icon shape="code" size="14"></cds-icon>
          </button>
        </div>

        <div class="divider"></div>

        <div class="toolbar-group">
          <button class="tool-btn" type="button" [class.active]="editor.isActive('bulletList')" (click)="editor.chain().focus().toggleBulletList().run()" title="无序列表" aria-label="无序列表">
            <cds-icon shape="bullet-list" size="14"></cds-icon>
          </button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('orderedList')" (click)="editor.chain().focus().toggleOrderedList().run()" title="有序列表" aria-label="有序列表">
            <cds-icon shape="number-list" size="14"></cds-icon>
          </button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('blockquote')" (click)="editor.chain().focus().toggleBlockquote().run()" title="引用" aria-label="引用">
            <cds-icon shape="block-quote" size="14"></cds-icon>
          </button>
        </div>

        <div class="divider"></div>

        <div class="toolbar-group">
          <button class="tool-btn" type="button" [disabled]="!editor.can().undo()" (click)="editor.chain().focus().undo().run()" title="撤销" aria-label="撤销">
            <cds-icon shape="undo" size="14"></cds-icon>
          </button>
          <button class="tool-btn" type="button" [disabled]="!editor.can().redo()" (click)="editor.chain().focus().redo().run()" title="重做" aria-label="重做">
            <cds-icon shape="redo" size="14"></cds-icon>
          </button>
        </div>
      </div>
    }
  `,
  styles: [`
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--app-spacing-1, 0.25rem);
      padding: var(--app-spacing-1, 0.25rem) var(--app-spacing-2, 0.5rem);
      background: var(--cds-global-color-gray-50, #fafafa);
    }
    .toolbar-group {
      display: inline-flex;
      align-items: center;
      background: var(--cds-global-color-gray-0, #ffffff);
      border-radius: var(--clr-basemap-border-radius, 0.25rem);
      border: 1px solid var(--cds-global-color-gray-300, #b3b3b3);
      overflow: hidden;
    }
    .tool-btn {
      background: transparent;
      border: none;
      border-right: 1px solid var(--cds-global-color-gray-200, #cccccc);
      padding: 0 6px;
      cursor: pointer;
      font-size: var(--app-small-font-size, 0.75rem);
      color: var(--cds-global-color-gray-700, #313131);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      height: 24px;
      line-height: 1;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .tool-btn:last-child {
      border-right: none;
    }
    .tool-btn:hover:not([disabled]) {
      background: var(--app-color-action-50, #e1f1f6);
      color: var(--app-color-action-600, #0072a3);
    }
    .tool-btn.active {
      background: var(--app-color-action-50, #e1f1f6);
      color: var(--app-color-action-600, #0072a3);
    }
    .tool-btn[disabled] {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .divider {
      width: 1px;
      height: 16px;
      background: var(--cds-global-color-gray-200, #cccccc);
      margin: 0 2px;
    }
    .font-size-select {
      height: 24px;
      border: none;
      border-right: 1px solid var(--cds-global-color-gray-200, #cccccc);
      background: transparent;
      padding: 0 6px;
      font-size: var(--app-small-font-size, 0.75rem);
      color: var(--cds-global-color-gray-700, #313131);
      outline: none;
      cursor: pointer;
    }
  `]
})
export class EditorToolbarComponent {
  @Input() editor?: Editor | null;

  readonly DEFAULT_FONT_SIZE = '14px';
  readonly FONT_SIZES = ['12px', '14px', '16px', '18px', '24px', '32px'] as const;

  currentFontSize(): string {
    if (!this.editor) return this.DEFAULT_FONT_SIZE;
    return (this.editor.getAttributes('textStyle')['fontSize'] as string) || this.DEFAULT_FONT_SIZE;
  }

  isPredefinedSize(size: string): boolean {
    return (this.FONT_SIZES as readonly string[]).includes(size);
  }

  onFontSizeChange(event: Event): void {
    if (!this.editor) return;
    const size = (event.target as HTMLSelectElement).value;
    if (size) {
      if (size === this.DEFAULT_FONT_SIZE) {
        this.editor.chain().focus().unsetFontSize().run();
      } else {
        this.editor.chain().focus().setFontSize(size).run();
      }
    }
  }

  adjustFontSize(delta: number): void {
    if (!this.editor) return;
    const current = this.currentFontSize();
    const currentPixel = parseInt(current.replace('px', ''), 10) || 14;
    let nextPixel = currentPixel + delta;
    if (nextPixel < 10) nextPixel = 10;
    if (nextPixel > 72) nextPixel = 72;

    const sizeStr = `${nextPixel}px`;
    if (sizeStr === this.DEFAULT_FONT_SIZE) {
      this.editor.chain().focus().unsetFontSize().run();
    } else {
      this.editor.chain().focus().setFontSize(sizeStr).run();
    }
  }
}
