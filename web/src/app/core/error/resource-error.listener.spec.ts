import { NotificationService } from '../notify/notification.service';
import { installResourceErrorListener } from './resource-error.listener';

describe('installResourceErrorListener', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let now = Date.now();

  beforeEach(() => {
    fetchMock = vi.fn(() => Promise.resolve(new Response('{}')));
    vi.stubGlobal('fetch', fetchMock);
    // 每次取时钟推进 10 秒：隔离跨用例去重，重复注册（多 handler 并发上报）也会因此暴露
    vi.spyOn(Date, 'now').mockImplementation(() => (now += 10000));
    installResourceErrorListener();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('资源加载失败：warning 上报含 URL 与标签名，且不弹 toast', () => {
    const warningSpy = vi.spyOn(NotificationService.prototype, 'warning');
    const errorSpy = vi.spyOn(NotificationService.prototype, 'error');
    const img = document.createElement('img');
    img.src = '/assets/missing.png';
    document.body.appendChild(img);

    img.dispatchEvent(new Event('error'));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/error-logs/report');
    const body = JSON.parse(String(options.body)) as Record<string, unknown>;
    expect(body['level']).toBe('warning');
    expect(body['message']).toContain('资源加载失败');
    expect(body['message']).toContain('IMG');
    expect(body['apiPath']).toBe(img.src);
    expect(JSON.parse(String(body['context']))).toEqual({
      url: img.src,
      tagName: 'IMG',
      type: 'error'
    });
    expect(warningSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
    img.remove();
  });

  it('script/link 资源错误同样上报（link 取 href，ErrorEvent 定向元素也处理）', () => {
    const script = document.createElement('script');
    script.src = '/assets/missing.js';
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/assets/missing.css';
    document.body.append(script, link);

    script.dispatchEvent(new Event('error'));
    link.dispatchEvent(new ErrorEvent('error'));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const calls = fetchMock.mock.calls as [string, RequestInit][];
    const first = JSON.parse(String(calls[0][1].body)) as Record<string, unknown>;
    const second = JSON.parse(String(calls[1][1].body)) as Record<string, unknown>;
    expect(first['apiPath']).toBe(script.src);
    expect(second['apiPath']).toBe(link.href);
    script.remove();
    link.remove();
  });

  it('JS 运行时异常（ErrorEvent 且 target 为 window）不重复处理', () => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'boom' }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('非资源元素的 error 事件不处理', () => {
    const div = document.createElement('div');
    document.body.appendChild(div);

    div.dispatchEvent(new Event('error'));

    expect(fetchMock).not.toHaveBeenCalled();
    div.remove();
  });

  it('幂等安装：重复调用只注册一次监听', () => {
    installResourceErrorListener();
    installResourceErrorListener();
    const img = document.createElement('img');
    img.src = '/assets/dup.png';
    document.body.appendChild(img);

    img.dispatchEvent(new Event('error'));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    img.remove();
  });
});
