/**
 * @file src/app/app/tickets/page.tsx
 * @description 工单列表页面入口（服务端组件）
 * @modification
 *   - [修复]: 移除冗余的 initialIsMobile 传递。
 *   - [修复]: 用 Suspense 包裹 Tickets，确保 useSearchParams 在静态导出下可正确读取 URL 参数，
 *             避免打开/关闭详情页时触发整页刷新（与 changelog/maintenance 保持一致）。
 */
import { Suspense } from 'react';
import Tickets from '@/features/tickets/Tickets';

const TicketsPage = () => {
  return (
    <Suspense>
      <Tickets />
    </Suspense>
  );
}

export default TicketsPage;
