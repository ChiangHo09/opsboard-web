'use client';

import { useEffect } from 'react';
import LocalErrorFallback from '@/components/LocalErrorFallback';

export default function Error({
    error,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error('设置页面捕获到错误:', error);
    }, [error]);

    return <LocalErrorFallback />;
}
