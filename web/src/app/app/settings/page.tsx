/**
 * @file src/app/app/settings/page.tsx
 * @description 设置页面入口文件。
 * @modification
 *   - [Refactor]: 将页面逻辑迁移至 src/features/settings/Settings.tsx，此文件仅作为入口。
 */
import Settings from '@/features/settings/Settings';

const SettingsPage = () => {
  return <Settings />;
}

export default SettingsPage;
