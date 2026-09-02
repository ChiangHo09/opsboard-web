/**
 * @file src/components/ui/TooltipCell.tsx
 * @description 定义了一个增强版的 `TableCell`，它能智能地在内容因宽度不足而溢出时，自动显示一个包含完整内容的 Tooltip。
 * @modification
 *   - [修复]: 优化 isHtml 逻辑。当 showFullContent 为 false 时，提取并显示全部纯文本（不包含 HTML 标签），不再截断为第一行。
 */
'use client';

import { useState, useRef, type ReactNode, type JSX, useLayoutEffect, memo, useMemo } from 'react';
import { Tooltip, Box } from '@mui/material';
import DOMPurify from 'dompurify';

interface TooltipCellProps {
    children: ReactNode;
    isHtml?: boolean;
    showFullContent?: boolean;
}

// 辅助函数：从 HTML 字符串中提取纯文本 (安全版本)
const getPlainTextFromHtml = (html: string): string => {
    if (typeof window === 'undefined') {
        return '';
    }

    try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        // 处理换行符，以便在 Tooltip 中保持基本格式
        const brs = doc.getElementsByTagName('br');
        for (let i = brs.length - 1; i >= 0; i--) {
            brs[i].replaceWith(doc.createTextNode('\n'));
        }

        const blockElements = ['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre'];
        blockElements.forEach(tag => {
            const elements = doc.getElementsByTagName(tag);
            for (let i = elements.length - 1; i >= 0; i--) {
                elements[i].after(doc.createTextNode('\n'));
            }
        });

        return doc.body.textContent || doc.body.innerText || '';
    } catch (e) {
        console.error('[TooltipCell] Parse HTML error:', e);
        return html; // 降级处理
    }
};

const TooltipCell = memo(({ children, isHtml = false, showFullContent = false }: TooltipCellProps): JSX.Element => {
    const [isOverflowed, setIsOverflowed] = useState(false);
    const contentRef = useRef<HTMLDivElement>(null);

    const { displayText, tooltipText, isRich } = useMemo(() => {
        if (isHtml && typeof children === 'string') {
            const plainText = getPlainTextFromHtml(children);

            if (showFullContent) {
                return {
                    displayText: children, // 保持 HTML 字符串
                    tooltipText: '',
                    isRich: true
                };
            }

            // [修复]: 不再使用 lines.find(...) 截断第一行，而是返回完整的纯文本
            return {
                displayText: plainText.trim(),
                tooltipText: plainText.trim(),
                isRich: false
            };
        }
        return {
            displayText: children,
            tooltipText: children,
            isRich: false
        };
    }, [children, isHtml, showFullContent]);

    useLayoutEffect(() => {
        if (showFullContent) return;
        const element = contentRef.current;
        if (element) {
            const hasOverflow = element.scrollWidth > element.offsetWidth;
            if (hasOverflow !== isOverflowed) {
                setIsOverflowed(hasOverflow);
            }
        }
    }, [displayText, isOverflowed, showFullContent]);

    if (showFullContent && isRich) {
        return (
            <Box
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(displayText as string) }}
                sx={{
                    '& p': { margin: 0, marginBottom: '0.35em' },
                    '& p:last-child': { marginBottom: 0 }
                }}
            />
        );
    }

    return (
        <Tooltip
            title={isOverflowed ? tooltipText : ''}
            placement="top"
        >
            <Box
                ref={contentRef}
                sx={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    width: '100%',
                }}
            >
                {displayText}
            </Box>
        </Tooltip>
    );
});

TooltipCell.displayName = 'TooltipCell';

export default TooltipCell;
