/**
 * @file src/hooks/useSessionTimeout.ts
 * @description 一个自定义 Hook，通过定期检查上次活动时间来实现高效的闲置超时检测。
 * @modification
 *   - [修复]: 移除不可序列化的函数参数 (onIdle)，改为返回状态。
 */
'use client';

import { useEffect, useRef, useState } from 'react';
import { getLastActivityTime } from '@/utils/session';

interface UseSessionTimeoutProps {
    key?: unknown;
    idleTimeoutMs: number;
    checkIntervalMs?: number;
}

export const useSessionTimeout = ({ key, idleTimeoutMs, checkIntervalMs = 5000 }: UseSessionTimeoutProps) => {
    const [isIdle, setIsIdle] = useState(false);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        const checkIdleTime = () => {
            const lastActivityTime = getLastActivityTime();
            const now = Date.now();
            const idleTime = now - lastActivityTime;

            if (lastActivityTime > 0 && idleTime > idleTimeoutMs) {
                setIsIdle(true);
                if (intervalRef.current) {
                    clearInterval(intervalRef.current);
                }
            }
        };

        intervalRef.current = setInterval(checkIdleTime, checkIntervalMs);

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        };
    }, [idleTimeoutMs, checkIntervalMs, key]);

    return isIdle;
};
