/**
 * @file src/app/app/settings/page.tsx
 * @description 设置页面入口文件。
 * @modification
 *   - [Refactor]: 将页面逻辑迁移至 src/features/settings/Settings.tsx，此文件仅作为入口。
 *   - [修复]: 用 Suspense 包裹 Settings，确保 useSearchParams 在静态导出下可正确读取 URL 参数，
 *             避免切换功能/URL 变化时触发整页刷新（与 changelog/maintenance 保持一致）。
 */
import { Suspense } from 'react';
import Settings from '@/features/settings/Settings';

const SettingsPage = () => {
  return (
    <Suspense>
      <Settings />
    </Suspense>
  );
}

export default SettingsPage;
