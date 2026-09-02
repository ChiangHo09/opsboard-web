import { SanitizeHtmlPipe } from './sanitize-html.pipe';

describe('SanitizeHtmlPipe', () => {
  const pipe = new SanitizeHtmlPipe();

  it('过滤 XSS 向量 <script> 标签', () => {
    const input = '<p>safe</p><script>alert("xss")</script>';
    expect(pipe.transform(input)).toBe('<p>safe</p>');
  });

  it('过滤 onerror 事件属性', () => {
    const input = '<img src=x onerror=alert(1)>';
    expect(pipe.transform(input)).toBe('<img src="x">');
  });

  it('空输入返回空字符串', () => {
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform(null as unknown as string)).toBe('');
    expect(pipe.transform(undefined as unknown as string)).toBe('');
  });

  it('安全 HTML 正常保留', () => {
    expect(pipe.transform('<b>bold</b>')).toBe('<b>bold</b>');
  });
});
