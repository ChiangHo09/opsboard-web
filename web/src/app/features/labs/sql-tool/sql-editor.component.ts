import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  viewChild
} from '@angular/core';
import { EditorState, Compartment, Extension } from '@codemirror/state';
import { EditorView, keymap, placeholder as cmPlaceholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { MySQL, sql as sqlLang } from '@codemirror/lang-sql';
import { format } from 'sql-formatter';
import { ClrIcon } from '@clr/angular';

/** 对齐 Clarity 主题的 CodeMirror 基础样式（跟随 --cds-* 变量，深浅色均可用） */
const clarityBaseTheme: Extension = EditorView.theme(
  {
    '&': {
      color: 'var(--cds-global-color-gray-900, #1a1a1a)',
      backgroundColor: 'var(--cds-global-color-gray-50, #fafafa)',
      height: '100%'
    },
    '.cm-content': {
      caretColor: 'var(--cds-global-color-gray-900, #1a1a1a)',
      fontFamily: 'var(--app-font-mono, monospace)',
      fontSize: 'var(--app-p3-font-size, 0.8rem)'
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-cursor': {
      borderLeftColor: 'var(--cds-global-color-gray-900, #1a1a1a)'
    },
    '.cm-selectionBackground': {
      background: 'var(--cds-global-color-blue-200, #90c6dd)'
    },
    '.cm-gutters': {
      backgroundColor: 'var(--cds-global-color-gray-100, #ececec)',
      color: 'var(--cds-global-color-gray-600, #565656)',
      border: 'none'
    },
    '.cm-activeLine': {
      backgroundColor: 'var(--cds-global-color-gray-100, #ececec)'
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'var(--cds-global-color-gray-200, #cccccc)'
    },
    '.cm-placeholder': {
      color: 'var(--cds-global-color-gray-500, #6a6a6a)',
      fontStyle: 'italic'
    }
  },
  { dark: false }
);

/** SQL 语法高亮着色（跟随 --cds-* 变量） */
const sqlHighlightTheme: Extension = EditorView.theme(
  {
    '.cm-keyword': { color: 'var(--cds-global-color-blue-600, #005678)' },
    '.cm-string': { color: 'var(--cds-global-color-green-700, #1d6b2e)' },
    '.cm-number': { color: 'var(--cds-global-color-violet-600, #54297b)' },
    '.cm-comment': {
      color: 'var(--cds-global-color-gray-500, #6a6a6a)',
      fontStyle: 'italic'
    },
    '.cm-typeName': { color: 'var(--cds-global-color-blue-700, #004f74)' }
  },
  { dark: false }
);

/**
 * SQL 编辑器（CodeMirror 6 封装）：
 * - SQL() 高亮（language 配置为 MySQL 方言）
 * - 工具栏：执行（Ctrl/Cmd+Enter）、停止（执行中显示）、格式化
 * - 格式化使用 sql-formatter（language: 'mysql'），异常时静默保留原文
 * - 主题对齐 Clarity CSS 变量
 */
@Component({
  selector: 'app-sql-editor',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sql-editor' },
  template: `
    <div class="editor-toolbar">
      <button
        type="button"
        class="btn btn-primary btn-sm"
        [disabled]="running() || !currentSql().trim()"
        (click)="onRun()"
        [attr.aria-label]="'执行 SQL（Ctrl/Command + Enter）'"
      >
        <cds-icon shape="play" size="14"></cds-icon>
        执行
      </button>
      @if (running()) {
        <button type="button" class="btn btn-outline btn-sm" (click)="onStop()">
          <cds-icon shape="stop" size="14"></cds-icon>
          停止
        </button>
      }
      <button
        type="button"
        class="btn btn-outline btn-sm"
        [disabled]="!currentSql().trim()"
        (click)="onFormat()"
      >
        <cds-icon shape="format" size="14"></cds-icon>
        格式化
      </button>
      <span class="toolbar-hint">Ctrl/Command + Enter 执行</span>
    </div>
    <div class="editor-host" #editorHost></div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        min-height: 0;
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        background: var(--cds-global-color-gray-50, #fafafa);
        overflow: hidden;
      }
      .editor-toolbar {
        display: flex;
        align-items: center;
        gap: var(--cds-global-space-3, 0.375rem);
        padding: var(--cds-global-space-3, 0.375rem);
        border-bottom: 1px solid var(--cds-global-color-gray-200, #cccccc);
        flex-wrap: wrap;
      }
      .editor-toolbar .btn {
        margin: 0;
      }
      .toolbar-hint {
        margin-left: auto;
        font-size: var(--app-caption-font-size, 0.65rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .editor-host {
        flex: 1;
        min-height: 0;
        overflow: auto;
      }
      :host ::ng-deep .editor-host .cm-editor {
        height: 100%;
      }
    `
  ]
})
export class SqlEditorComponent implements AfterViewInit, OnDestroy {
  readonly editorHost = viewChild<ElementRef<HTMLElement>>('editorHost');

  /** SQL 内容（双向同步：外部回填后同步到编辑器，编辑器变更后经 sqlChange 回传） */
  readonly sql = input('');
  /** 执行中状态（父组件控制按钮显隐） */
  readonly running = input(false);

  readonly sqlChange = output<string>();
  readonly run = output<void>();
  readonly stop = output<void>();
  readonly format = output<void>();

  private readonly cdr = inject(ChangeDetectorRef);

  private view?: EditorView;
  private langConf = new Compartment();
  private themeConf = new Compartment();
  private lastDoc = '';

  /** 当前编辑器内容（用于工具栏按钮可用态） */
  currentSql(): string {
    return this.view?.state.doc.toString() ?? this.sql();
  }

  constructor() {
    // 外部修改 sql 时同步编辑器内容（仅当与当前内容不一致，避免循环）
    effect(() => {
      const text = this.sql();
      if (this.view && text !== this.view.state.doc.toString()) {
        this.view.dispatch({
          changes: { from: 0, to: this.view.state.doc.length, insert: text }
        });
      }
    });
  }

  ngAfterViewInit(): void {
    const host = this.editorHost()?.nativeElement;
    if (!host) return;

    this.view = new EditorView({
      state: EditorState.create({
        doc: this.sql(),
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          keymap.of([
            {
              key: 'Mod-Enter',
              run: () => {
                this.run.emit();
                return true;
              }
            }
          ]),
          this.langConf.of(sqlLang({ dialect: MySQL })),
          this.themeConf.of(clarityBaseTheme),
          sqlHighlightTheme,
          cmPlaceholder('输入 SQL 语句，仅支持 SELECT / WITH / EXPLAIN 查询…'),
          EditorView.lineWrapping,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const doc = update.state.doc.toString();
              if (doc !== this.lastDoc) {
                this.lastDoc = doc;
                this.sqlChange.emit(doc);
              }
            }
          })
        ]
      }),
      parent: host
    });

    this.lastDoc = this.sql();
    this.cdr.markForCheck();
  }

  /** 从外部设置编辑器内容（如历史回填、双击表名），并同步输出 */
  setValue(value: string): void {
    if (!this.view) return;
    const doc = this.view.state.doc.toString();
    if (value === doc) return;
    this.view.dispatch({
      changes: { from: 0, to: doc.length, insert: value }
    });
    this.lastDoc = value;
    this.sqlChange.emit(value);
  }

  /** 执行格式化（异常时静默保留原文） */
  formatSql(): void {
    const current = this.currentSql();
    if (!current.trim()) return;
    try {
      const formatted = format(current, { language: 'mysql' });
      this.setValue(formatted);
    } catch {
      // sql-formatter 解析失败时静默保留原文
    }
  }

  onRun(): void {
    this.run.emit();
  }

  onStop(): void {
    this.stop.emit();
  }

  onFormat(): void {
    this.formatSql();
  }

  ngOnDestroy(): void {
    this.view?.destroy();
    this.view = undefined;
  }
}
