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
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  placeholder as cmPlaceholder
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { HighlightStyle, bracketMatching, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import {
  CompletionContext,
  CompletionResult,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap
} from '@codemirror/autocomplete';
import { tags } from '@lezer/highlight';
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

/** SQL 语法高亮配色（CodeMirror 6 HighlightStyle，跟随 --cds-* 变量） */
const sqlHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--cds-global-color-blue-600, #005678)', fontWeight: '600' },
  { tag: tags.string, color: 'var(--cds-global-color-green-700, #1d6b2e)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--cds-global-color-violet-600, #54297b)' },
  { tag: tags.comment, color: 'var(--cds-global-color-gray-500, #6a6a6a)', fontStyle: 'italic' },
  { tag: tags.typeName, color: 'var(--cds-global-color-blue-700, #004f74)' },
  { tag: tags.operator, color: 'var(--cds-global-color-gray-700, #3b3b3b)' },
  { tag: tags.punctuation, color: 'var(--cds-global-color-gray-600, #565656)' },
  { tag: tags.variableName, color: 'var(--cds-global-color-gray-900, #1a1a1a)' }
]);

/** 语法高亮扩展：HighlightStyle 必须注册进编辑器才会生成着色类 */
const sqlHighlightTheme: Extension = syntaxHighlighting(sqlHighlightStyle);

/** 编辑器补全/括号等交互扩展 */
const sqlEditorExtensions: Extension = [
  autocompletion({ activateOnTyping: true, maxRenderedOptions: 50 }),
  closeBrackets(),
  bracketMatching(),
  indentOnInput(),
  highlightActiveLine(),
  highlightActiveLineGutter()
];

/**
 * 按当前语句的 FROM/JOIN/UPDATE/INTO 表名推断列名补全。
 * lang-sql 仅凭语法树无法在未完成语句的 WHERE 等子句中稳定定位当前表，
 * 这里基于语句文本兜底；表名位置（FROM/JOIN 之后）与点号限定名交给语言自带补全。
 */
function columnCompletion(
  schema: Record<string, string[]>
): (context: CompletionContext) => CompletionResult | null {
  return (context) => {
    const word = context.matchBefore(/[\w$]*/);
    if (!word || (word.from === word.to && !context.explicit)) return null;
    const before = context.state.sliceDoc(Math.max(0, context.pos - 300), context.pos);
    if (/\b(from|join|update|into)\s+$/i.test(before) || /\.\s*$/.test(before)) return null;
    const docBefore = context.state.sliceDoc(0, context.pos);
    const table = /\b(?:from|join|update|into)\s+`?([\w$]+)`?/i.exec(
      docBefore.slice(docBefore.lastIndexOf(';') + 1)
    );
    const columns = table ? schema[table[1]] : undefined;
    if (!columns?.length) return null;
    return {
      from: word.from,
      options: columns.map((name) => ({ label: name, type: 'variable' })),
      validFor: /^[\w$]*$/
    };
  };
}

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
  /** 补全用的库内对象结构：表名 -> 列名列表 */
  readonly schema = input<Record<string, string[]>>({});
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

    // 元数据异步就绪后重建语言并注入补全 schema
    effect(() => {
      const schema = this.schema();
      if (!this.view) return;
      this.view.dispatch({
        effects: this.langConf.reconfigure(this.buildLangExtensions(schema))
      });
    });
  }

  /** 构建 SQL 语言扩展：MySQL 方言 + 表/列补全数据源 */
  private buildSqlLang(schema: Record<string, string[]>): Extension {
    return sqlLang({ dialect: MySQL, schema, upperCaseKeywords: true });
  }

  /** 语言相关扩展：SQL 方言 + 列名补全 */
  private buildLangExtensions(schema: Record<string, string[]>): Extension {
    return [this.buildSqlLang(schema), this.buildColumnData(schema)];
  }

  /** 构建列名补全扩展（schema 为空时不注册，避免无谓补全） */
  private buildColumnData(schema: Record<string, string[]>): Extension {
    if (Object.keys(schema).length === 0) return [];
    const completion = columnCompletion(schema);
    return EditorState.languageData.of(() => [{ autocomplete: completion }]);
  }

  ngAfterViewInit(): void {
    const host = this.editorHost()?.nativeElement;
    if (!host) return;

    this.view = new EditorView({
      state: EditorState.create({
        doc: this.sql(),
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap, ...closeBracketsKeymap]),
          keymap.of([
            {
              key: 'Mod-Enter',
              run: () => {
                this.run.emit();
                return true;
              }
            }
          ]),
          this.langConf.of(this.buildLangExtensions(this.schema())),
          this.themeConf.of(clarityBaseTheme),
          sqlHighlightTheme,
          sqlEditorExtensions,
          cmPlaceholder('输入 SQL 语句，支持 SELECT / INSERT / UPDATE / DELETE 等…'),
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
