/**
 * @file src/app/app/maintenance/page.tsx
 * @description 维护任务列表页面组件
 * @modification 迁移维护任务列表页面到 Next.js
 *   - [配置]: 标记为 'use client' 以支持客户端交互
 *   - [逻辑]: 引入提取后的 Maintenance 组件
 *   - [修复]: 用 Suspense 包裹 Maintenance 组件，确保 useSearchParams 可以正确读取 URL 参数（如 taskId=new），
 *             支持从 Dashboard 直接跳转并打开新建表单。
 */
import { Suspense } from 'react';
import Maintenance from '@/features/maintenance/Maintenance';

const MaintenancePage = () => {
  return (
    <Suspense>
      <Maintenance />
    </Suspense>
  );
}

export default MaintenancePage;
