/**
 * @file src/components/ClientOnly.tsx
 * @description 一个仅在客户端渲染子组件的包装器。
 * @modification
 *   - [Create]: 创建此组件以解决静态导出时的 SSR 问题。
 */
'use client';

import { useEffect, useState, type ReactNode } from 'react';

interface ClientOnlyProps {
  children: ReactNode;
}

const ClientOnly = ({ children }: ClientOnlyProps) => {
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  if (!hasMounted) {
    return null;
  }

  return <>{children}</>;
}

export default ClientOnly;
