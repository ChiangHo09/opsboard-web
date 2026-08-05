/**
 * @file src/utils/__tests__/errorHandler.test.ts
 * @description 异步错误处理工具函数的单元测试。
 * @modification
 *   - [Fix]: 适配 status=409 时显示固定友好提示语的逻辑，而非原始 message。
 *   - [New]: 新增非 409 ApiError 的测试用例，确保覆盖两个分支。
 */

import { handleAsyncError } from '../errorHandler';
import { ApiError } from '@/api';

describe('handleAsyncError', () => {
    const mockShowNotification = jest.fn();
    const originalConsoleError = console.error;

    beforeEach(() => {
        mockShowNotification.mockClear();
        // 模拟 console.error 以避免测试输出污染
        console.error = jest.fn();
    });

    afterAll(() => {
        // 恢复原始 console.error
        console.error = originalConsoleError;
    });

    test('[409] shows friendly conflict message instead of raw ApiError message', () => {
        // status=409 对应乐观锁冲突，代码会显示固定的友好提示而非原始 message
        const apiError = new ApiError('客户名称已存在', 409, 10005, null);
        handleAsyncError(apiError, mockShowNotification);

        // 期望包含友好提示语的关键词，而非原始 message
        expect(mockShowNotification).toHaveBeenCalledWith(
            expect.stringContaining('为防止丢失'),
            'error'
        );
        expect(console.error).toHaveBeenCalledWith('handleAsyncError 捕获到错误:', apiError);
    });

    test('[non-409] extracts raw message from ApiError and shows notification', () => {
        // 非 409 状态码，应展示原始错误 message
        const apiError = new ApiError('客户名称已存在', 422, 10005, null);
        handleAsyncError(apiError, mockShowNotification);

        expect(mockShowNotification).toHaveBeenCalledWith('客户名称已存在', 'error');
        expect(console.error).toHaveBeenCalledWith('handleAsyncError 捕获到错误:', apiError);
    });

    test('extracts message from standard Error', () => {
        const error = new Error('Network timeout');
        handleAsyncError(error, mockShowNotification);

        expect(mockShowNotification).toHaveBeenCalledWith('Network timeout', 'error');
    });

    test('handles string error', () => {
        handleAsyncError('Simple error message', mockShowNotification);

        expect(mockShowNotification).toHaveBeenCalledWith('Simple error message', 'error');
    });

    test('handles unknown error type', () => {
        const unknownError = { code: 500 };
        handleAsyncError(unknownError, mockShowNotification);

        expect(mockShowNotification).toHaveBeenCalledWith('发生了一个未知错误。', 'error');
    });

    test('works without showNotification callback', () => {
        const testError = new Error('Silent error');
        expect(() => {
            handleAsyncError(testError);
        }).not.toThrow();
        expect(console.error).toHaveBeenCalledWith('handleAsyncError 捕获到错误:', testError);
    });
});