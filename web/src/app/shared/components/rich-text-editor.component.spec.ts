import { TestBed } from '@angular/core/testing';
import { RichTextEditorComponent } from './rich-text-editor.component';
import { EditorToolbarComponent } from './editor-toolbar.component';

describe('RichTextEditorComponent 内容同步', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RichTextEditorComponent] })
      .overrideComponent(RichTextEditorComponent, { set: { template: '' } })
      .compileComponents();
  });

  it('关闭 emit 后只读切换仍然生效（DOM contenteditable 与 isEditable 同步）', async () => {
    const fixture = TestBed.createComponent(RichTextEditorComponent);
    fixture.componentRef.setInput('readOnly', false);
    await fixture.whenStable();
    expect(fixture.componentInstance.editor.view.dom.getAttribute('contenteditable')).toBe('true');
    expect(fixture.componentInstance.editor.isEditable).toBe(true);

    fixture.componentRef.setInput('readOnly', true);
    await fixture.whenStable();
    expect(fixture.componentInstance.editor.view.dom.getAttribute('contenteditable')).toBe('false');
    expect(fixture.componentInstance.editor.isEditable).toBe(false);
  });

  it('程序化同步 content 不应触发 contentChange，避免父组件表单被规范化的 HTML 覆盖', async () => {
    const fixture = TestBed.createComponent(RichTextEditorComponent);
    const emitted: string[] = [];
    fixture.componentInstance.contentChange.subscribe((value) => emitted.push(value));

    fixture.componentRef.setInput('content', '<p>abc</p>');
    await fixture.whenStable();

    expect(emitted).toEqual([]);
  });

  it('只读回填内容同样不应触发 contentChange', async () => {
    const fixture = TestBed.createComponent(RichTextEditorComponent);
    const emitted: string[] = [];
    fixture.componentInstance.contentChange.subscribe((value) => emitted.push(value));

    fixture.componentRef.setInput('readOnly', true);
    fixture.componentRef.setInput('content', '<p>只读内容</p>');
    await fixture.whenStable();

    expect(emitted).toEqual([]);
  });

  it('用户在编辑器内的真实输入仍应上报 contentChange', async () => {
    const fixture = TestBed.createComponent(RichTextEditorComponent);
    const emitted: string[] = [];
    fixture.componentInstance.contentChange.subscribe((value) => emitted.push(value));

    fixture.componentRef.setInput('content', '<p>abc</p>');
    await fixture.whenStable();

    fixture.componentInstance.editor.commands.insertContent('<p>用户输入</p>');

    expect(emitted.length).toBeGreaterThan(0);
  });
});

describe('EditorToolbarComponent Clarity 样式与字号选择器', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RichTextEditorComponent, EditorToolbarComponent],
    }).compileComponents();
  });

  it('默认字号为 14px，字号选择器仅保留 px（移除中文提示），且操作按钮使用 Clarity cds-icon', async () => {
    const editorFixture = TestBed.createComponent(RichTextEditorComponent);
    await editorFixture.whenStable();

    const toolbarFixture = TestBed.createComponent(EditorToolbarComponent);
    toolbarFixture.componentInstance.editor = editorFixture.componentInstance.editor;
    toolbarFixture.detectChanges();

    expect(toolbarFixture.componentInstance.currentFontSize()).toBe('14px');

    const root = toolbarFixture.nativeElement as HTMLElement;
    const options = Array.from(root.querySelectorAll<HTMLOptionElement>('.font-size-select option'));
    expect(options.map((o) => o.textContent?.trim())).toEqual([
      '12px',
      '14px',
      '16px',
      '18px',
      '24px',
      '32px',
    ]);

    const icons = Array.from(root.querySelectorAll('button.tool-btn cds-icon'));
    expect(icons.map((i) => i.getAttribute('shape'))).toEqual([
      'minus',
      'plus',
      'bold',
      'italic',
      'strikethrough',
      'code',
      'bullet-list',
      'number-list',
      'block-quote',
      'undo',
      'redo',
    ]);

    // 回归：cds-icon 必须挂载为 ClrIcon 组件（修复 ClrIconModule 空指令导致的图标空白）。
    // ClrIcon 使用 ExperimentalIsolatedShadowDom，渲染内容位于 shadowRoot 内而非 light DOM。
    for (const icon of icons) {
      const comp = (icon as unknown as { __ngContext__?: unknown }).__ngContext__;
      expect(comp, `shape=${icon.getAttribute('shape')} 应挂载 ClrIcon 组件上下文`).toBeTruthy();
      const shadow = (icon as HTMLElement & { shadowRoot?: ShadowRoot | null }).shadowRoot;
      expect(shadow, `shape=${icon.getAttribute('shape')} 应创建 shadowRoot`).toBeTruthy();
      expect(shadow!.textContent, `shape=${icon.getAttribute('shape')} 应渲染图标内容`).toBeTruthy();
    }
  });
});
