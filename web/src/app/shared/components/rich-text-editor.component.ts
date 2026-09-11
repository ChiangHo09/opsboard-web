import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  input,
  output,
} from '@angular/core';
import { Editor, NgxEditorModule, Toolbar, toHTML } from 'ngx-editor';
import DOMPurify from 'dompurify';

@Component({
  selector: 'app-rich-text-editor',
  standalone: true,
  imports: [NgxEditorModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rich-text-editor" [class.readonly]="readOnly()">
      @if (!hideToolbar()) {
        <ngx-editor-menu [editor]="editor" [toolbar]="toolbar" [disabled]="readOnly()"></ngx-editor-menu>
      }
      <ngx-editor
        [editor]="editor"
        [placeholder]="placeholder()"
        [class.editor-body]="true"
        [style.min-height]="minHeight() + 'px'"
      ></ngx-editor>
    </div>
  `,
  styles: [
    `
      .rich-text-editor {
        border: 1px solid var(--cds-global-color-gray-400, #999999);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
      }
      .rich-text-editor:focus-within {
        border-color: var(--app-color-action-700, #005983);
      }
      .rich-text-editor.readonly {
        opacity: 0.8;
      }
      .rich-text-editor.readonly :host ::ng-deep .ProseMirror {
        cursor: default;
      }
      ::ng-deep .ngx-editor-menu {
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
      }
      ::ng-deep .ngx-editor {
        background: var(--cds-global-color-gray-0, #ffffff);
      }
      ::ng-deep .ProseMirror {
        padding: var(--app-spacing-3, 0.75rem);
        outline: none;
        min-height: inherit;
      }
      ::ng-deep .ProseMirror p.is-editor-empty:first-child::before {
        content: attr(data-placeholder);
        float: left;
        color: var(--cds-global-color-gray-400, #999999);
        pointer-events: none;
        height: 0;
      }
    `,
  ],
})
export class RichTextEditorComponent implements OnDestroy {
  readonly content = input<string>('');
  readonly placeholder = input('请输入内容...');
  readonly minHeight = input(200);
  readonly readOnly = input(false);
  readonly hideToolbar = input(false);

  readonly contentChange = output<string>();

  readonly toolbar: Toolbar = [
    ['bold', 'italic', 'underline', 'strike'],
    ['ordered_list', 'bullet_list'],
    ['link', 'image'],
  ];

  readonly editor = new Editor({
    linkValidationPattern: '^https://.*',
  });

  constructor() {
    this.editor.valueChanges.subscribe((doc) => {
      const html = toHTML(doc as Record<string, unknown>, this.editor.schema);
      const sanitized = DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
          'p', 'strong', 'em', 'u', 's', 'ol', 'ul', 'li',
          'a', 'img', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        ],
        ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel'],
        ALLOW_DATA_ATTR: false,
      });
      this.contentChange.emit(sanitized);
    });

    effect(() => {
      const val = this.content();
      this.editor.setContent(val ?? '');
    });
  }

  ngOnDestroy(): void {
    this.editor.destroy();
  }
}
