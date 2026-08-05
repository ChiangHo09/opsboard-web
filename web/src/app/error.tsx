/**
 * @file src/app/error.tsx
 * @description 全局错误页面
 * @modification
 *   - [Next.js 适配]: 创建全局错误页面。
 */
'use client';

import { useEffect } from 'react';
import GlobalErrorFallback from '@/components/GlobalErrorFallback';

export default function Error({
  error,
  reset: _reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <GlobalErrorFallback />;
}
