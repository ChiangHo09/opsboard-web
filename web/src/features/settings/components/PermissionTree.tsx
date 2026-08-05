import React, { useMemo } from 'react';
import {
    Box,
    Checkbox,
    Typography,
    alpha,
    useTheme
} from '@mui/material';
import {
    ChevronRight as ChevronRightIcon,
    ExpandMore as ExpandMoreIcon
} from '@mui/icons-material';
import { SimpleTreeView } from '@mui/x-tree-view/SimpleTreeView';
import { TreeItem, treeItemClasses } from '@mui/x-tree-view/TreeItem';
import { type Permission } from '@/api/permission';

interface PermissionNode extends Permission {
    children: PermissionNode[];
}

interface PermissionTreeProps {
    permissions: Permission[];
    checkedIds: string[];
    onToggle: (id: string, checked: boolean, childIds: string[]) => void;
    disabled?: boolean;
}

const PermissionTree = ({ permissions, checkedIds, onToggle, disabled }: PermissionTreeProps) => {
    const theme = useTheme();

    // 构建树形结构
    const treeData = useMemo(() => {
        const map: Record<string, PermissionNode> = {};
        const roots: PermissionNode[] = [];

        permissions.forEach(p => {
            map[p.permissionId] = { ...p, children: [] };
        });

        permissions.forEach(p => {
            if (p.parentId && map[p.parentId]) {
                map[p.parentId].children.push(map[p.permissionId]);
            } else if (!p.parentId) {
                roots.push(map[p.permissionId]);
            }
        });

        return roots;
    }, [permissions]);

    // 获取所有子节点 ID
    const getAllChildIds = (node: PermissionNode): string[] => {
        let ids: string[] = [];
        node.children.forEach(child => {
            ids.push(child.permissionId);
            ids = ids.concat(getAllChildIds(child));
        });
        return ids;
    };

    // 判断选中状态：0-未选, 1-半选, 2-全选
    const getCheckState = (node: PermissionNode): 0 | 1 | 2 => {
        const childIds = getAllChildIds(node);
        if (childIds.length === 0) {
            return checkedIds.includes(node.permissionId) ? 2 : 0;
        }

        const selectedChildren = childIds.filter(id => checkedIds.includes(id));
        const isSelfChecked = checkedIds.includes(node.permissionId);

        if (selectedChildren.length === childIds.length && isSelfChecked) return 2;
        if (selectedChildren.length > 0 || isSelfChecked) return 1;
        return 0;
    };

    const renderTree = (node: PermissionNode) => {
        const checkState = getCheckState(node);
        const childIds = getAllChildIds(node);

        return (
            <TreeItem
                key={node.permissionId}
                itemId={node.permissionId}
                label={
                    <Box sx={{ display: 'flex', alignItems: 'center', py: 0.5 }}>
                        <Checkbox
                            size="small"
                            checked={checkState === 2}
                            indeterminate={checkState === 1}
                            disabled={disabled}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => onToggle(node.permissionId, e.target.checked, childIds)}
                            sx={{ p: 0.5, mr: 1 }}
                        />
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: checkState > 0 ? 600 : 400 }}>
                                {node.name}
                            </Typography>
                            <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.7rem' }}>
                                {node.code}
                            </Typography>
                        </Box>
                    </Box>
                }
                sx={{
                    // 顶层容器样式调整
                    [`&.${treeItemClasses.root}`]: {
                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        borderRadius: '16px',
                        mb: 0.5,
                    },
                    // 当展开时，施加整体圆角矩形背景
                    [`&.${treeItemClasses.expanded}`]: {
                        bgcolor: alpha(theme.palette.primary.main, 0.02),
                        border: `1px solid ${alpha(theme.palette.primary.main, 0.05)}`,
                        p: 0.5,
                        '&:hover': {
                            bgcolor: alpha(theme.palette.primary.main, 0.03),
                        }
                    },
                    [`& .${treeItemClasses.content}`]: {
                        borderRadius: '12px',
                        margin: '0',
                        padding: '6px 12px 6px 4px',
                        minHeight: '48px',
                        width: '100%',
                        boxSizing: 'border-box',
                        transition: 'all 0.2s ease',
                        '&:hover': {
                            bgcolor: alpha(theme.palette.primary.main, 0.05),
                        },
                        '&.Mui-selected': {
                            bgcolor: alpha(theme.palette.primary.main, 0.08),
                            '&:hover': {
                                bgcolor: alpha(theme.palette.primary.main, 0.12),
                            },
                        },
                    },
                    [`& .${treeItemClasses.label}`]: {
                        paddingLeft: '0px',
                        userSelect: 'none',
                        flexGrow: 1,
                    },
                    [`& .${treeItemClasses.iconContainer}`]: {
                        width: '32px',
                        display: 'flex',
                        justifyContent: 'center',
                        flexShrink: 0
                    },
                    [`& .${treeItemClasses.groupTransition}`]: {
                        marginLeft: '0px', // 允许子项背景贴合
                        paddingLeft: '32px', // 内部缩进保持层级感
                        borderLeft: 'none', // 移除边界线
                    }
                }}
            >
                {node.children.length > 0 && node.children.map(child => renderTree(child))}
            </TreeItem>
        );
    };

    return (
        <SimpleTreeView
            aria-label="permission tree"
            slots={{ collapseIcon: ExpandMoreIcon, expandIcon: ChevronRightIcon }}
            sx={{
                flexGrow: 1,
                width: '100%',
                overflowX: 'hidden',
                '& .MuiCollapse-wrapperInner': {
                    width: '100%'
                }
            }}
        >
            {treeData.map(node => renderTree(node))}
        </SimpleTreeView>
    );
};

export default PermissionTree;
