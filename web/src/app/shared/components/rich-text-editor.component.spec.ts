import { TestBed } from '@angular/core/testing';
import { RichTextEditorComponent } from './rich-text-editor.component';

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
