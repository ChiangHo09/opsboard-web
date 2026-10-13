import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TiptapEditorDirective } from 'ngx-tiptap';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import { TextStyle } from '@tiptap/extension-text-style';
import { FontSize } from './extensions/font-size';
import { EditorToolbarComponent } from './editor-toolbar.component';
import DOMPurify from 'dompurify';

@Component({
  selector: 'app-rich-text-editor',
  standalone: true,
  imports: [CommonModule, TiptapEditorDirective, EditorToolbarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.fixed-mode]': "mode() === 'fixed'",
    '[style.--editor-height]': 'minHeightStyle()',
  },
  template: `
    <div class="rich-text-editor" [class.readonly]="readOnly()">
      <div class="toolbar-wrapper" [class.hidden]="hideToolbar()">
        <app-editor-toolbar [editor]="editor"></app-editor-toolbar>
      </div>
      <div class="editor-content-wrapper" (click)="focusEditor()">
        <tiptap-editor
          [editor]="editor"
          class="tiptap-editor-wrapper"
          [style.--editor-min-height]="minHeightStyle()"
        ></tiptap-editor>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
        width: 100%;
        min-height: 0;
      }
      /* fixed 模式：高度由编辑器自身决定，不依赖父容器分配 */
      :host.fixed-mode {
        height: auto;
      }
      /* fixed 模式下外壳固定高度（minHeight 值作为整体高度，含工具栏与内边距） */
      :host.fixed-mode .rich-text-editor {
        flex: none;
        height: var(--editor-height, 300px);
      }
      /* fixed 模式下内容区不再用 min-height 撑高，超出时在内部滚动 */
      :host.fixed-mode ::ng-deep .ProseMirror {
        min-height: 0;
      }
      .rich-text-editor {
        border: 1px solid var(--cds-global-color-gray-400, #999999);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        position: relative;
        overflow: hidden;
      }
      .rich-text-editor:focus-within {
        border-color: var(--app-color-action-700, #005983);
      }
      .rich-text-editor.readonly {
        opacity: 0.8;
      }
      .toolbar-wrapper {
        flex-shrink: 0;
        max-height: 100px;
        opacity: 1;
        overflow: hidden;
        transition: max-height 0.3s ease, opacity 0.3s ease;
        z-index: 1;
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      .toolbar-wrapper.hidden {
        max-height: 0;
        opacity: 0;
        border-bottom: none;
      }
      .editor-content-wrapper {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-height: 0;
        overflow-y: auto;
        padding: 8px 12px;
        cursor: text;
      }
      .rich-text-editor.readonly .editor-content-wrapper {
        cursor: default;
      }
      /* Custom scrollbar to match React version */
      .editor-content-wrapper::-webkit-scrollbar {
        width: 6px;
      }
      .editor-content-wrapper::-webkit-scrollbar-thumb {
        background-color: rgba(153, 153, 153, 0.4);
        border-radius: 10px;
      }
      .editor-content-wrapper::-webkit-scrollbar-thumb:hover {
        background-color: rgba(153, 153, 153, 0.6);
      }
      
      ::ng-deep .tiptap-editor-wrapper {
        display: flex;
        flex-direction: column;
        flex-grow: 1;
        min-height: 100%;
      }
      ::ng-deep .ProseMirror {
        outline: none;
        flex-grow: 1;
        min-height: var(--editor-min-height, 150px);
        line-height: 1.5;
        font-size: var(--app-p0-font-size, 0.875rem);
      }
      ::ng-deep .ProseMirror p.is-editor-empty:first-of-type::before {
        content: attr(data-placeholder);
        float: left;
        color: var(--cds-global-color-gray-400, #999999);
        pointer-events: none;
        height: 0;
      }
      .rich-text-editor.readonly ::ng-deep .ProseMirror p.is-editor-empty:first-of-type::before {
        display: none;
      }
      ::ng-deep .ProseMirror ul, ::ng-deep .ProseMirror ol {
        padding-left: 1.5rem;
        margin: 0.5rem 0;
        list-style-position: outside !important;
      }
      ::ng-deep .ProseMirror blockquote {
        border-left: 3px solid var(--cds-global-color-gray-300, #dddddd);
        padding-left: 1rem;
        margin: 0.5rem 0;
        color: var(--cds-global-color-gray-600, #666666);
      }
      ::ng-deep .ProseMirror code {
        background-color: rgba(0,0,0,0.05);
        padding: 0.2rem 0.4rem;
        border-radius: 4px;
        font-size: 0.9em;
      }
      ::ng-deep .ProseMirror pre {
        background-color: rgba(0,0,0,0.05);
        color: var(--cds-global-color-gray-800, #313131);
        padding: 0.75rem 1rem;
        border-radius: 0.5rem;
        overflow-x: auto;
      }
      ::ng-deep .ProseMirror pre code {
        background-color: transparent;
        padding: 0;
      }
      ::ng-deep .ProseMirror p {
        margin: 0 !important;
        margin-bottom: 0.35em !important;
        line-height: inherit !important;
      }
      ::ng-deep .ProseMirror p:last-child {
        margin-bottom: 0;
      }
    `,
  ],
})
export class RichTextEditorComponent implements OnDestroy {
  readonly content = input<string>('');
  readonly placeholder = input('请输入内容...');
  readonly minHeight = input<string | number>(150);
  readonly readOnly = input(false);
  readonly hideToolbar = input(false);
  /** 'fill'：填满父容器分配的高度（默认）；'fixed'：固定高度（minHeight 值作为整体外壳高度） */
  readonly mode = input<'fixed' | 'fill'>('fill');

  readonly contentChange = output<string>();

  editor: Editor;

  minHeightStyle() {
    const minH = this.minHeight();
    return typeof minH === 'number' ? minH + 'px' : minH;
  }

  focusEditor() {
    if (!this.readOnly() && this.editor) {
      this.editor.chain().focus().run();
    }
  }

  constructor() {
    this.editor = new Editor({
      extensions: [
        StarterKit,
        TextStyle,
        FontSize,
        Placeholder.configure({
          placeholder: () => this.placeholder(),
        }),
        Link.configure({
          openOnClick: false,
          protocols: ['http', 'https', 'mailto'],
        }),
      ],
      content: '',
      editable: !this.readOnly(),
      onUpdate: ({ editor }) => {
        const html = editor.getHTML();
        const sanitized = DOMPurify.sanitize(html, {
          ALLOWED_TAGS: [
            'p', 'strong', 'em', 'u', 's', 'ol', 'ul', 'li',
            'a', 'img', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'code', 'blockquote', 'span', 'div'
          ],
          ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel', 'style', 'class'],
          ALLOW_DATA_ATTR: false,
        });
        this.contentChange.emit(sanitized);
      },
    });

    effect(() => {
      const val = this.content();
      if (this.editor && val !== this.editor.getHTML()) {
        this.editor.commands.setContent(val ?? '', { emitUpdate: false });
      }
    });

    effect(() => {
      const isReadonly = this.readOnly();
      if (this.editor) {
        this.editor.setEditable(!isReadonly, false);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.editor) {
      this.editor.destroy();
    }
  }
}
