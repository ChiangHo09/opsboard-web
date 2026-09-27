import { TestBed } from '@angular/core/testing';
import { ErrorReportService } from './error-report.service';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';

describe('ErrorReportService', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let service: ErrorReportService;

  beforeEach(() => {
    sessionStorage.clear();
    fetchMock = vi.fn(() => Promise.resolve(new Response('{}')));
    vi.stubGlobal('fetch', fetchMock);
    service = TestBed.inject(ErrorReportService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it('相同 message 在 3 秒内只上报一次，不同 message 不受影响', () => {
    service.report({ level: 'error', message: 'dedupe-case-a' });
    service.report({ level: 'error', message: 'dedupe-case-a' });
    service.report({ level: 'error', message: 'dedupe-case-a' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    service.report({ level: 'warning', message: 'dedupe-case-b' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fetch 失败时不抛出、入待重发队列并 warn 提示，成功后冲刷补发', async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new Error('network down')));
    service.report({ level: 'error', message: 'queued-case' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const stored = sessionStorage.getItem('error-report-queue');
    expect(stored).not.toBeNull();
    const queue = JSON.parse(stored!) as Array<{ message: string }>;
    expect(queue.some((item) => item.message === 'queued-case')).toBe(true);

    fetchMock.mockImplementation(() => Promise.resolve(new Response('{}')));
    service.report({ level: 'error', message: 'trigger-flush' });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const bodies = fetchMock.mock.calls.map((call) => JSON.parse(String((call[1] as RequestInit).body)) as Record<string, unknown>);
    expect(bodies.some((b) => b['message'] === 'queued-case')).toBe(true);
    expect(bodies.some((b) => b['message'] === 'trigger-flush')).toBe(true);
    expect(sessionStorage.getItem('error-report-queue')).toBeNull();
  });

  it('队列上限 20 条时丢弃最旧，补发失败不二次入队', async () => {
    for (let i = 0; i < 21; i++) {
      fetchMock.mockImplementationOnce(() => Promise.reject(new Error('down')));
      service.report({ level: 'error', message: `overflow-q-${i}` });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const stored = JSON.parse(sessionStorage.getItem('error-report-queue')!) as Array<{ message: string }>;
    expect(stored.length).toBe(20);
    expect(stored.some((item) => item.message === 'overflow-q-0')).toBe(false);
    expect(stored.some((item) => item.message === 'overflow-q-20')).toBe(true);

    fetchMock.mockReset();
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('{}')));
    fetchMock.mockImplementation(() => Promise.reject(new Error('still down')));
    service.report({ level: 'error', message: 'flush-fail' });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(fetchMock).toHaveBeenCalledTimes(1 + 20);
    expect(sessionStorage.getItem('error-report-queue')).toBeNull();
  });

  it('存在 token 时携带 Authorization 头并按契约组装请求体', () => {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'tok-123');
    service.report({
      level: 'warning',
      message: 'payload-case',
      stack: 'at foo',
      apiPath: '/api/customers',
      context: '{"status":500}',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/error-logs/report');
    expect(options.method).toBe('POST');
    expect(options.keepalive).toBe(true);
    const headers = options.headers as Record<string, string>;
    expect(headers['Authorization']).toBe('Bearer tok-123');
    expect(headers['Content-Type']).toBe('application/json');
    const body = JSON.parse(String(options.body)) as Record<string, unknown>;
    expect(body['source']).toBe('frontend');
    expect(body['level']).toBe('warning');
    expect(body['message']).toBe('payload-case');
    expect(body['stack']).toBe('at foo');
    expect(body['apiPath']).toBe('/api/customers');
    expect(body['context']).toBe('{"status":500}');
    expect(body['url']).toBe(location.href);
  });

  it('无 token 时不携带 Authorization 头', () => {
    service.report({ level: 'error', message: 'no-token-case' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = options.headers as Record<string, string>;
    expect(headers['Authorization']).toBeUndefined();
  });

  it('去重 Map 超过 500 条时整表清空，旧 message 不再被误去重', () => {
    service.report({ level: 'error', message: 'overflow-anchor' });
    for (let i = 0; i < 501; i++) {
      service.report({ level: 'error', message: `overflow-flood-${i}` });
    }
    service.report({ level: 'error', message: 'overflow-anchor' });

    expect(fetchMock).toHaveBeenCalledTimes(503);
  });
});
