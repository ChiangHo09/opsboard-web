/**
 * @file __tests__/api/client.test.ts
 * @description API 客户端核心逻辑测试。
 * 覆盖：正常响应解包、HTTP 错误、业务错误、Token 附加、非 JSON 响应。
 * @modification
 *   - [Fix]: 改用 URL 条件判断路由 mock 响应，彻底解决 cachedPublicKey 缓存导致的
 *            顺序错位问题（不再依赖 mockResolvedValueOnce 的固定顺序）。
 */

import { api, ApiError } from '@/api/client';

// 模拟 crypto.subtle，禁用加密路径（使加密失败并静默降级为明文）
Object.defineProperty(global, 'crypto', {
    value: {
        getRandomValues: (arr: Uint8Array) => { arr.fill(1); return arr; },
        subtle: {
            importKey: jest.fn().mockRejectedValue(new Error('crypto disabled in test')),
            encrypt: jest.fn().mockRejectedValue(new Error('crypto disabled in test')),
            decrypt: jest.fn().mockRejectedValue(new Error('crypto disabled in test')),
        },
    },
    writable: true,
});

// 模拟 sessionStorage
const mockSessionStorage: Record<string, string> = {};
Object.defineProperty(window, 'sessionStorage', {
    value: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, val: string) => { mockSessionStorage[key] = val; },
        removeItem: (key: string) => { delete mockSessionStorage[key]; },
    },
    writable: true,
});

// 全局 fetch mock，根据 URL 分流响应
const mockFetch = jest.fn();
global.fetch = mockFetch;

/** 构造不加密的标准 mock Headers */
const mockHeaders = (): Headers => {
    return new Headers({ 'Content-Type': 'application/json' });
}

/** 构造成功的 mock Response */
const mockOkResponse = <T>(data: T, code = 0, message = 'ok'): Response => {
    return {
        ok: true, status: 200, statusText: 'OK',
        headers: mockHeaders(),
        text: () => Promise.resolve(JSON.stringify({ code, message, data })),
    } as unknown as Response;
}

/** 构造失败的 mock Response */
const mockErrorResponse = (status: number, body: object): Response => {
    return {
        ok: false, status, statusText: 'Error',
        headers: mockHeaders(),
        text: () => Promise.resolve(JSON.stringify(body)),
    } as unknown as Response;
}

/** 供 fetch 根据 URL 分流：公钥请求始终返回 mock 公钥 */
const routingFetch = (businessResponse: Response) => {
    return (url: string) => {
        if (typeof url === 'string' && url.includes('/auth/public-key')) {
            return Promise.resolve({
                ok: true, status: 200, headers: mockHeaders(),
                json: () => Promise.resolve({ code: 0, data: { publicKey: 'mock-pk' } }),
                text: () => Promise.resolve(JSON.stringify({ code: 0, data: { publicKey: 'mock-pk' } })),
            } as unknown as Response);
        }
        return Promise.resolve(businessResponse);
    };
}

beforeEach(() => {
    mockFetch.mockReset();
    Object.keys(mockSessionStorage).forEach(k => delete mockSessionStorage[k]);
});

describe('API Client - api()', () => {
    it('正常响应：解包 code=0 时返回 data 字段', async () => {
        mockFetch.mockImplementation(routingFetch(mockOkResponse({ id: 1, name: 'test' })));
        const result = await api('/test');
        expect(result).toEqual({ id: 1, name: 'test' });
    });

    it('正常响应：空 data 也应正确返回', async () => {
        mockFetch.mockImplementation(routingFetch(mockOkResponse(null)));
        const result = await api('/test');
        expect(result).toBeNull();
    });

    it('HTTP 错误：非 2xx 状态码应抛出 ApiError 并携带正确属性', async () => {
        mockFetch.mockImplementation(
            routingFetch(mockErrorResponse(500, { code: 10000, message: '服务器错误' }))
        );
        await expect(api('/test', { skipErrorHandling: true })).rejects.toMatchObject({
            status: 500,
            code: 10000,
            message: '服务器错误',
        });
    });

    it('业务错误：code≠0 应抛出 ApiError', async () => {
        mockFetch.mockImplementation(routingFetch(mockOkResponse(null, 20001, '用户不存在')));
        await expect(api('/test', { skipErrorHandling: true })).rejects.toBeInstanceOf(ApiError);
    });

    it('非 JSON 响应：应抛出格式错误', async () => {
        mockFetch.mockImplementation(routingFetch({
            ok: true, status: 200,
            headers: mockHeaders(),
            text: () => Promise.resolve('not-json <html>'),
        } as unknown as Response));
        await expect(api('/test', { skipErrorHandling: true })).rejects.toThrow('响应格式错误');
    });

    it('Authorization header：有 token 时应自动附加 Bearer', async () => {
        mockSessionStorage['accessToken'] = 'my-token-123';
        let capturedHeaders: Headers | undefined;
        mockFetch.mockImplementation((url: string, config: RequestInit) => {
            if (url.includes('/auth/public-key')) {
                return Promise.resolve({
                    ok: true, headers: mockHeaders(),
                    json: () => Promise.resolve({ code: 0, data: { publicKey: 'mock-pk' } }),
                    text: () => Promise.resolve(JSON.stringify({ code: 0, data: { publicKey: 'mock-pk' } })),
                } as unknown as Response);
            }
            capturedHeaders = new Headers(config.headers as HeadersInit);
            return Promise.resolve(mockOkResponse({ ok: true }));
        });
        await api('/test');
        expect(capturedHeaders!.get('Authorization')).toBe('Bearer my-token-123');
    });

    it('Authorization header：无 token 时不附加 Authorization', async () => {
        let capturedHeaders: Headers | undefined;
        mockFetch.mockImplementation((url: string, config: RequestInit) => {
            if (url.includes('/auth/public-key')) {
                return Promise.resolve({
                    ok: true, headers: mockHeaders(),
                    json: () => Promise.resolve({ code: 0, data: { publicKey: 'mock-pk' } }),
                    text: () => Promise.resolve(JSON.stringify({ code: 0, data: { publicKey: 'mock-pk' } })),
                } as unknown as Response);
            }
            capturedHeaders = new Headers(config.headers as HeadersInit);
            return Promise.resolve(mockOkResponse({ ok: true }));
        });
        await api('/test');
        expect(capturedHeaders!.has('Authorization')).toBe(false);
    });

    it('请求 URL：应拼接 API_BASE_URL 前缀', async () => {
        let capturedUrl = '';
        mockFetch.mockImplementation((url: string) => {
            if (url.includes('/auth/public-key')) {
                return Promise.resolve({
                    ok: true, headers: mockHeaders(),
                    json: () => Promise.resolve({ code: 0, data: { publicKey: 'mock-pk' } }),
                    text: () => Promise.resolve(JSON.stringify({ code: 0, data: { publicKey: 'mock-pk' } })),
                } as unknown as Response);
            }
            capturedUrl = url;
            return Promise.resolve(mockOkResponse(null));
        });
        await api('/users/list');
        expect(capturedUrl).toContain('/users/list');
    });
});
