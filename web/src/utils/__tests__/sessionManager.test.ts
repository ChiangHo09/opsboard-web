/**
 * @file src/utils/__tests__/sessionManager.test.ts
 * @description 会话重新认证管理器的单元测试。
 * @modification
 *   - [Fix]: 适配修复后的 reject 行为，不再需要竞态超时。
 */

import { setReAuthHandler, requestReAuthentication } from '../sessionManager';

// 模拟 window.location.assign （在28中它晋汱 location 整个对象）
const mockAssign = jest.fn();
delete (window as unknown as Record<string, unknown>).location;
(window as unknown as Record<string, unknown>).location = { assign: mockAssign };

describe('sessionManager', () => {
    const originalConsoleError = console.error;
    beforeAll(() => {
        console.error = jest.fn();
    });
    afterAll(() => {
        console.error = originalConsoleError;
    });
    beforeEach(() => {
        mockAssign.mockClear();
        (console.error as jest.Mock).mockClear();
        // 重置 handler，防止测试间干扰
        setReAuthHandler(null as unknown as Parameters<typeof setReAuthHandler>[0]);
    });

    test('[Fix] requestReAuthentication rejects immediately if no handler is set', async () => {
        // 核心修复：无 handler 时应立即 reject，不应永久挂起
        await expect(requestReAuthentication()).rejects.toThrow('认证处理器未初始化');

        expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining('重新认证处理器未设置')
        );
        expect(mockAssign).toHaveBeenCalledWith('/login');
    });

    test('requestReAuthentication triggers handler and resolves when resolver is called', async () => {
        const mockHandler = jest.fn((resolver) => {
            // 模拟延迟登录成功
            setTimeout(resolver, 50);
        });

        setReAuthHandler(mockHandler);

        const reAuthPromise = requestReAuthentication();
        expect(mockHandler).toHaveBeenCalled();

        await expect(reAuthPromise).resolves.toBeUndefined();
    });
});
