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

  it('fetch 失败时静默处理，不抛出也不提示', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new Error('network down')));
    expect(() => service.report({ level: 'error', message: 'silent-failure-case' })).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchMock).toHaveBeenCalledTimes(1);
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
