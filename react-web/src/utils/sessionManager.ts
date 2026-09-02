/**
 * @file src/utils/sessionManager.ts
 * @description 提供一个轻量级的事件桥接器，用于解耦 API 层和 UI 层的重新认证流程。
 * @modification
 * - [Feature]: 导出了 `setReAuthHandler` 和 `requestReAuthentication` 方法。
 * - [Fix]: 增强退化自动跳转时的清理逻辑。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释并对齐路径。
 */

// 定义一个类型，表示处理函数的 Promise 的 resolve 回调
type ReAuthResolver = () => void;

// 模块级变量，用于存储 UI 层提供的处理函数
let reAuthHandler: ((resolver: ReAuthResolver) => void) | null = null;

/**
 * 注册一个全局处理器，当需要重新认证时将调用此函数。
 * 通常由顶层 React 上下文（如 AuthContext）在挂载时设置。
 * @param handler - 一个函数，它接收一个 `resolver` 回调。当调用 `resolver` 时，表示重认证已完成。
 */
export const setReAuthHandler = (handler: (resolver: ReAuthResolver) => void): void => {
    reAuthHandler = handler;
};

/**
 * 请求用户重新进行身份认证。
 * 此函数返回一个 Promise，该 Promise 在用户成功重新认证后才会 resolve。
 * API 客户端可以 `await` 这个 Promise，从而暂停其执行，直到认证完成。
 * @returns {Promise<void>} 一个在重认证成功后解析的 Promise。
 */
export const requestReAuthentication = (): Promise<void> => {
    return new Promise((_resolve, reject) => {
        if (reAuthHandler) {
            // 调用已注册的 UI 处理器，并传入 resolve 函数
            // UI 处理器负责打开模态框，并在用户成功登录后调用此 resolve
            // 注意：此处 resolve 未传入 Promise，因为 reject 在闭包的外面无法访问，棐次重写为 _resolve
            const _r = _resolve as () => void;
            reAuthHandler(_r);
        } else {
            // [Fix]: 如果没有设置处理器，立即 reject 而不是永久挂起
            console.error('重新认证处理器未设置。将跳转到登录页。');
            if (typeof window !== 'undefined') {
                sessionStorage.removeItem('accessToken');
                sessionStorage.removeItem('refreshToken');
                localStorage.removeItem('accessToken');
                localStorage.removeItem('refreshToken');
                localStorage.removeItem('permissions');
                if (window.location.pathname !== '/login') {
                    window.location.assign('/login');
                }
            }
            reject(new Error('认证处理器未初始化'));
        }
    });
};