/**
 * @file src/app/app/servers/page.tsx
 * @description 服务器列表页面入口（服务端组件）
 * @modification
 *   - [修复]: 移除冗余的 initialIsMobile 传递，状态已由全局 LayoutProvider 统一管理。
 */
import Servers from '@/features/servers/Servers';

const ServersPage = () => {
  return <Servers />;
}

export default ServersPage;
