/**
 * @file src/components/PageTransition.tsx
 * @description 页面切换动画组件。
 * @modification
 *   - [优化]: 移除内边距控制，将其职责移交给 PageLayout。
 *   - [职责]: 仅负责动画舞台的绝对定位和 AnimatePresence 所需的 key 识别。
 */
'use client';

import { type JSX, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { pageVariants, pageTransition } from '@/utils/animations';

interface PageTransitionProps {
    children?: ReactNode;
}

const PageTransition = ({ children }: PageTransitionProps): JSX.Element => {
    const pathname = usePathname();

    return (
        <motion.div
            key={pathname}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={pageTransition}
            style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
                overflowX: 'hidden',
                scrollbarGutter: 'stable',
                boxSizing: 'border-box',
            }}
        >
            {children}
        </motion.div>
    );
};

export default PageTransition;
