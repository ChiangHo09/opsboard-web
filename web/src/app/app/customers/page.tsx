/**
 * @file src/app/app/customers/page.tsx
 * @description 客户列表页面入口。
 * @modification
 *   - [修复]: 用 Suspense 包裹 Customers，确保 useSearchParams 在静态导出下可正确读取 URL 参数，
 *             避免打开/关闭详情页时触发整页刷新（与 changelog/maintenance 保持一致）。
 */
import { Suspense } from 'react';
import Customers from '@/features/customers/Customers';

const CustomersPage = () => {
  return (
    <Suspense>
      <Customers />
    </Suspense>
  );
}

export default CustomersPage;
