/**
 * @file src/components/ui/ClickableTableRow.tsx
 * @description 提供一个带涟漪效果、可交互且支持悬浮操作按钮的表格行。
 * @modification
 *   - [修复]: 修复 ESLint 警告。将接口定义中的参数名 `row` 和 `event` 重命名为 `_row` 和 `_event`。
 */
'use client';

import { type ReactNode, type JSX, type MouseEvent, memo } from 'react';
import { TableRow, TableCell, ButtonBase, Box, type TableRowProps, Stack } from '@mui/material';

export interface ColumnConfig<T> {
    id: string;
    label: string;
    // [核心修复] 将接口定义中的参数名改为以 _ 开头，以避免 no-unused-vars 误报
    renderCell: (_row: T) => ReactNode;
    sx?: { width?: string | number };
}

interface ClickableTableRowProps<T> extends Omit<TableRowProps, 'onClick' | 'children'> {
    row: T;
    // [核心修复] 将接口定义中的参数名改为以 _ 开头，以避免 no-unused-vars 误报
    onClick?: (_event: MouseEvent<HTMLButtonElement | HTMLDivElement>) => void;
    columns: ColumnConfig<T>[];
    actions?: ReactNode;
    interactive?: boolean;
}

const ClickableTableRowComponent = <T extends { id: string }>({
    row,
    columns,
    onClick,
    selected,
    sx,
    actions,
    interactive = true,
    ...rest
}: ClickableTableRowProps<T>): JSX.Element => {
    return (
        <TableRow
            selected={selected}
            sx={{
                '&:last-child > td': {
                    borderBottom: 'none',
                },
                '&:hover .row-actions': {
                    opacity: 1,
                    visibility: 'visible',
                },
                ...sx
            }}
            {...rest}
            hover
        >
            <TableCell
                colSpan={columns.length}
                sx={{
                    padding: 0,
                    borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
                    position: 'relative',
                }}
            >
                {interactive ? (
                    <ButtonBase
                        onClick={onClick as (event: MouseEvent<HTMLButtonElement>) => void}
                        sx={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'flex-start',
                            textAlign: 'left',
                            minHeight: '53px', // [核心修改] 强制最小高度，确保与其他页面一致
                            '&:hover': {
                                backgroundColor: 'action.hover',
                            },
                            ...(selected && {
                                backgroundColor: 'action.selected',
                                '&:hover': {
                                    backgroundColor: 'action.selected',
                                }
                            }),
                        }}
                    >
                        {columns.map((col: ColumnConfig<T>) => (
                            <Box
                                key={col.id}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    width: col.sx?.width,
                                    padding: '0 16px', // [核心修改] 调整 padding，垂直方向由 minHeight 和 flex 居中控制
                                    height: '53px', // [核心修改] 显式设置高度以匹配 minHeight
                                    flexShrink: 0,
                                    ...(!col.sx?.width && { flex: '1 1 0' }),
                                    overflow: 'hidden',
                                }}
                            >
                                {col.renderCell(row)}
                            </Box>
                        ))}
                    </ButtonBase>
                ) : (
                    <Box
                        sx={{
                            width: '100%',
                            display: 'flex',
                            justifyContent: 'flex-start',
                            textAlign: 'left',
                            minHeight: '53px',
                            ...(selected && {
                                backgroundColor: 'action.selected',
                            }),
                        }}
                    >
                        {columns.map((col: ColumnConfig<T>) => (
                            <Box
                                key={col.id}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    width: col.sx?.width,
                                    padding: '0 16px',
                                    height: '53px',
                                    flexShrink: 0,
                                    ...(!col.sx?.width && { flex: '1 1 0' }),
                                    overflow: 'hidden',
                                }}
                            >
                                {col.renderCell(row)}
                            </Box>
                        ))}
                    </Box>
                )}

                {actions && (
                    <Stack
                        direction="row"
                        spacing={1}
                        className="row-actions"
                        sx={{
                            position: 'absolute',
                            right: '16px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            opacity: 0,
                            visibility: 'hidden',
                            transition: 'opacity 0.2s, visibility 0.2s',
                            bgcolor: selected ? 'action.selected' : 'background.paper',
                            p: '4px',
                            borderRadius: '50px',
                        }}
                    >
                        {actions}
                    </Stack>
                )}
            </TableCell>
        </TableRow>
    );
}

const ClickableTableRow = memo(ClickableTableRowComponent) as typeof ClickableTableRowComponent;

export default ClickableTableRow;
