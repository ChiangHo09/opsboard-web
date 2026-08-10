/**
 * @file src/app/app/projects/page.tsx
 * @description 项目信息页面入口。
 * @modification
 *   - [修复]: 用 Suspense 包裹 Projects，确保 useSearchParams 在静态导出下可正确读取 URL 参数，
 *             避免打开/关闭详情页时触发整页刷新（与 changelog/maintenance 保持一致）。
 */
import { Suspense } from 'react';
import Projects from '@/features/projects/Projects';

const ProjectsPage = () => {
  return (
    <Suspense>
      <Projects />
    </Suspense>
  );
}

export default ProjectsPage;
