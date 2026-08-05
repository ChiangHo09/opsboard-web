/**
 * @file src/app/app/tickets/page.tsx
 * @description 工单列表页面入口（服务端组件）
 * @modification
 *   - [修复]: 移除冗余的 initialIsMobile 传递。
 */
import Tickets from '@/features/tickets/Tickets';

const TicketsPage = () => {
  return <Tickets />;
}

export default TicketsPage;
