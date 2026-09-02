/**
 * @file src/app/app/changelog/page.tsx
 * @description 更新日志列表页面入口（服务端组件）
 * @modification
 *   - [修复]: 移除冗余的 initialIsMobile 传递。
 *   - [修复]: 用 Suspense 包裹 Changelog 组件，确保 useSearchParams 可以正确读取 URL 参数（如 logId=new），
 *             支持从 Dashboard 直接跳转并打开新建表单。
 */
import { Suspense } from 'react';
import Changelog from '@/features/changelog/Changelog';

const ChangelogPage = () => {
  return (
    <Suspense>
      <Changelog />
    </Suspense>
  );
}

export default ChangelogPage;
