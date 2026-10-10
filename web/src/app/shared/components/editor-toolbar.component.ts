import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { Editor } from '@tiptap/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-editor-toolbar',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (editor) {
      <div class="toolbar">
        <div class="toolbar-group font-size-group">
          <button class="tool-btn" type="button" title="缩小字号" (click)="adjustFontSize(-2)">
            <span>-</span>
          </button>
          <select class="font-size-select" [value]="currentFontSize()" (change)="onFontSizeChange($event)">
            @for (s of FONT_SIZES; track s.value) {
              <option [value]="s.value">{{s.label}} ({{s.value}})</option>
            }
            @if (!isPredefinedSize(currentFontSize())) {
              <option [value]="currentFontSize()" hidden>自定义 ({{currentFontSize()}})</option>
            }
          </select>
          <button class="tool-btn" type="button" title="增大字号" (click)="adjustFontSize(2)">
            <span>+</span>
          </button>
        </div>

        <div class="divider"></div>

        <div class="toolbar-group">
          <button class="tool-btn" type="button" [class.active]="editor.isActive('bold')" (click)="editor.chain().focus().toggleBold().run()" title="加粗"><b>B</b></button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('italic')" (click)="editor.chain().focus().toggleItalic().run()" title="斜体"><i>I</i></button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('strike')" (click)="editor.chain().focus().toggleStrike().run()" title="删除线"><s>S</s></button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('codeBlock')" (click)="editor.chain().focus().toggleCodeBlock().run()" title="代码块">&lt;/&gt;</button>
        </div>

        <div class="divider"></div>

        <div class="toolbar-group">
          <button class="tool-btn" type="button" [class.active]="editor.isActive('bulletList')" (click)="editor.chain().focus().toggleBulletList().run()" title="无序列表">•</button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('orderedList')" (click)="editor.chain().focus().toggleOrderedList().run()" title="有序列表">1.</button>
          <button class="tool-btn" type="button" [class.active]="editor.isActive('blockquote')" (click)="editor.chain().focus().toggleBlockquote().run()" title="引用">”</button>
        </div>

      <div class="divider"></div>

      <div class="toolbar-group">
        <button class="tool-btn" type="button" [disabled]="!editor.can().undo()" (click)="editor.chain().focus().undo().run()" title="撤销">↺</button>
        <button class="tool-btn" type="button" [disabled]="!editor.can().redo()" (click)="editor.chain().focus().redo().run()" title="重做">↻</button>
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
      padding: var(--app-spacing-2, 0.5rem) var(--app-spacing-3, 0.75rem);
      background: transparent;
    }
    .toolbar-group {
      display: flex;
      align-items: center;
      background: var(--cds-global-color-gray-50, #f9f9f9);
      border-radius: var(--clr-basemap-border-radius, 0.25rem);
      border: 1px solid var(--cds-global-color-gray-200, #cccccc);
      overflow: hidden;
    }
    .font-size-group {
      background: var(--cds-global-color-gray-0, #ffffff);
    }
    .tool-btn {
      background: transparent;
      border: none;
      padding: var(--app-spacing-1, 0.25rem) 10px;
      cursor: pointer;
      font-size: var(--app-p0-font-size, 0.875rem);
      color: var(--cds-global-color-gray-800, #313131);
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      height: 30px;
    }
    .tool-btn:hover:not([disabled]) {
      background: var(--cds-global-color-gray-100, #eeeeee);
    }
    .tool-btn.active {
      background: var(--cds-global-color-gray-200, #cccccc);
    }
    .tool-btn[disabled] {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .divider {
      width: 1px;
      height: 24px;
      background: var(--cds-global-color-gray-200, #cccccc);
      margin: 0 4px;
    }
    .font-size-select {
      height: 30px;
      border: none;
      border-left: 1px solid var(--cds-global-color-gray-200, #cccccc);
      border-right: 1px solid var(--cds-global-color-gray-200, #cccccc);
      background: transparent;
      padding: 0 var(--app-spacing-2, 0.5rem);
      font-size: var(--app-p0-font-size, 0.875rem);
      outline: none;
      cursor: pointer;
    }
  `]
})
export class EditorToolbarComponent {
  @Input() editor?: Editor | null;

  readonly FONT_SIZES = [
    { label: '特小', value: '12px' },
    { label: '较小', value: '14px' },
    { label: '默认', value: '16px' },
    { label: '较大', value: '18px' },
    { label: '很大', value: '24px' },
    { label: '极大', value: '32px' },
  ];

  currentFontSize(): string {
    if (!this.editor) return '16px';
    return (this.editor.getAttributes('textStyle')['fontSize'] as string) || '16px';
  }

  isPredefinedSize(size: string): boolean {
    return this.FONT_SIZES.some(s => s.value === size);
  }

  onFontSizeChange(event: Event) {
    if (!this.editor) return;
    const size = (event.target as HTMLSelectElement).value;
    if (size) {
      if (size === '16px') {
        this.editor.chain().focus().unsetFontSize().run();
      } else {
        this.editor.chain().focus().setFontSize(size).run();
      }
    }
  }

  adjustFontSize(delta: number) {
    if (!this.editor) return;
    const current = this.currentFontSize();
    const currentPixel = parseInt(current.replace('px', ''), 10) || 16;
    let nextPixel = currentPixel + delta;
    if (nextPixel < 10) nextPixel = 10;
    if (nextPixel > 72) nextPixel = 72;

    const sizeStr = nextPixel + "px";
    if (nextPixel === 16) {
      this.editor.chain().focus().unsetFontSize().run();
    } else {
      this.editor.chain().focus().setFontSize(sizeStr).run();
    }
  }
}
