import { useState, useEffect, useCallback, type JSX } from 'react';
import {
    Box,
    Typography,
    Alert,
    List,
    ListItem,
    ListItemButton,
    ListItemText,
    alpha,
    useTheme,
    Fade,
    Stack,
    Chip,
    CircularProgress,
    IconButton,
    Tooltip,
    Button
} from '@mui/material';
import {
    Save as SaveIcon,
    Refresh as RefreshIcon,
    InfoOutlined as InfoIcon,
    Delete as DeleteIcon,
    Block as BlockIcon,
    CheckCircleOutline as CheckIcon,
} from '@mui/icons-material';
import { permissionApi, Role, Permission } from '@/api/permission';
import { useNotification } from '@/contexts/NotificationContext';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import { useAuth } from '@/hooks/useAuth';
import RoleDetailContent from './RoleDetailContent';
import PermissionTree from './PermissionTree';

const PermissionManagementTab = (): JSX.Element => {
    const theme = useTheme();
    const showNotification = useNotification();
    const { hasPermission } = useAuth();

    // 主列表数据状态管理
    const [roles, setRoles] = useState<Role[]>([]);
    const [permissions, setPermissions] = useState<Permission[]>([]);
    const [selectedRoleId, setSelectedRoleId] = useState<string>('');
    const [checkedPermissionIds, setCheckedPermissionIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true); // 初始全页加载
    const [roleAuthLoading, setRoleAuthLoading] = useState(false); // 局部角色权限加载

    // 全局模态状态
    const { setIsModalOpen, setModalConfig } = useLayoutDispatch();

    // 状态切换处理
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [deletingRole, setDeletingRole] = useState(false);

    // 1. 初始化数据：加载角色和基本权限列表
    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [rolesRes, permsRes] = await Promise.all([
                permissionApi.getRoles(),
                permissionApi.getPermissions()
            ]);
            setRoles(rolesRes.list || []);
            setPermissions(permsRes.list || []);
            if (rolesRes.list && rolesRes.list.length > 0) {
                setSelectedRoleId(rolesRes.list[0].roleId);
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : '加载权限数据失败';
            showNotification(message, 'error');
        } finally {
            setLoading(false);
        }
    }, [showNotification]);

    useEffect(() => {
        void fetchData();
    }, [fetchData]);

    // 2. 当选中角色改变时，同步勾选状态 (局部更新)
    useEffect(() => {
        if (!selectedRoleId) return;

        const fetchRolePermissions = async () => {
            setRoleAuthLoading(true);
            try {
                const res = await permissionApi.getRolePermissions(selectedRoleId);
                setCheckedPermissionIds(res.list || []);
            } catch (error) {
                const message = error instanceof Error ? error.message : '获取角色权限失败';
                showNotification(message, 'error');
            } finally {
                setRoleAuthLoading(false);
            }
        };

        void fetchRolePermissions();
    }, [selectedRoleId, showNotification]);

    const selectedRole = roles.find(r => r.roleId === selectedRoleId);
    const isAdmin = selectedRole?.code === 'ROLE_ADMIN';

    // 触发创建角色的全局抽屉/弹窗
    const handleOpenCreateRole = useCallback(() => {
        setIsModalOpen(true);
        setModalConfig({
            content: (
                <RoleDetailContent
                    roleId="new"
                    onClose={() => {
                        setIsModalOpen(false);
                        setModalConfig({ content: null, onClose: null });
                    }}
                    onSuccess={() => {
                        void fetchData(); // 刷新角色列表
                    }}
                />
            ),
            onClose: () => {
                // 这个 onClose 交给 MainLayout 中的 useUnsavedChangesWarning 拦截了
                setIsModalOpen(false);
                setModalConfig({ content: null, onClose: null });
            }
        });
    }, [setIsModalOpen, setModalConfig, fetchData]);

    // 状态切换处理
    const handleToggleStatus = async (roleId: string, checked: boolean) => {
        try {
            await permissionApi.updateRoleStatus(roleId, checked ? 1 : 0);
            showNotification(`已${checked ? '启用' : '停用'}该角色`, 'success');
            // 更新本地状态
            setRoles(prev => prev.map(r => r.roleId === roleId ? { ...r, status: checked ? 1 : 0 } : r));
        } catch (error) {
            const message = error instanceof Error ? error.message : '状态更新失败';
            showNotification(message, 'error');
        }
    };

    // 保存权限逻辑
    const [saving, setSaving] = useState(false);
    const handleSave = async () => {
        if (!selectedRoleId || isAdmin) return;
        setSaving(true);
        try {
            await permissionApi.updateRolePermissions(selectedRoleId, checkedPermissionIds);
            showNotification('权限配置更新成功', 'success');
        } catch (error) {
            const message = error instanceof Error ? error.message : '更新失败';
            showNotification(message, 'error');
        } finally {
            setSaving(false);
        }
    };

    // 树状联动勾选处理
    const handleTogglePermissionTree = (id: string, checked: boolean, childIds: string[]) => {
        if (isAdmin) return;

        setCheckedPermissionIds(prev => {
            let next = [...prev];
            const allIdsToToggle = [id, ...childIds];

            if (checked) {
                // 勾选本身及所有子节点
                allIdsToToggle.forEach(tid => {
                    if (!next.includes(tid)) next.push(tid);
                });
            } else {
                // 取消本身及所有子节点
                next = next.filter(tid => !allIdsToToggle.includes(tid));
            }
            return next;
        });
    };

    // 角色删除处理
    const handleDeleteRole = async () => {
        if (!selectedRoleId || isAdmin) return;
        setDeletingRole(true);
        try {
            await permissionApi.deleteRole(selectedRoleId);
            showNotification('角色删除成功', 'success');
            setDeleteConfirmOpen(false);
            void fetchData(); // 刷新数据，会自动重置选中的角色
        } catch (error) {
            const message = error instanceof Error ? error.message : '角色删除失败';
            showNotification(message, 'error');
        } finally {
            setDeletingRole(false);
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
                <CircularProgress size={32} />
            </Box>
        );
    }

    return (
        <Fade in timeout={300}>
            <Box sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ display: 'flex', gap: 4, flex: 1, minHeight: 0, flexDirection: { xs: 'column', md: 'row' } }}>
                    {/* 1. 左侧：角色列表 */}
                    <Box sx={{
                        width: { xs: '100%', md: '280px' },
                        flexShrink: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        height: { xs: 'auto', md: '100%' },
                        maxHeight: { xs: '35vh', md: 'none' }
                    }}>
                        <Box sx={{ mb: 2, px: 1, flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: 'text.secondary' }}>系统角色</Typography>
                            {hasPermission('role:create') && <Button size="small" variant="text" onClick={handleOpenCreateRole} sx={{ minWidth: 'auto', p: 0, '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' } }}>添加角色</Button>}
                        </Box>
                        <List disablePadding sx={{ flex: 1, overflowY: 'auto', pr: 1 }}>
                            {roles.map((role) => {
                                const isSelected = selectedRoleId === role.roleId;
                                const isSuperAdmin = role.code === 'ROLE_ADMIN' || role.code === 'ADMIN';

                                return (
                                    <ListItem
                                        key={role.roleId}
                                        disablePadding
                                        sx={{
                                            mb: 0.5,
                                            '& .role-actions': { opacity: 0, visibility: 'hidden' },
                                            '&:hover .role-actions': {
                                                opacity: 1,
                                                visibility: 'visible',
                                                bgcolor: 'background.paper'
                                            }
                                        }}
                                    >
                                        <ListItemButton
                                            selected={isSelected}
                                            onClick={() => {
                                                if (hasPermission('role:view_detail')) {
                                                    setSelectedRoleId(role.roleId);
                                                }
                                            }}
                                            sx={{
                                                borderRadius: '12px',
                                                transition: 'all 0.2s',
                                                py: 2,
                                                pr: isSuperAdmin ? 2 : 11, // 给右侧操作按钮留出更多空间
                                                position: 'relative', // 确保内部绝对定位的按钮组参考它自身
                                                '&.Mui-selected': {
                                                    bgcolor: alpha(theme.palette.primary.main, 0.08),
                                                    color: 'primary.main',
                                                    '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.12) },
                                                }
                                            }}
                                        >
                                            <ListItemText
                                                primary={role.name}
                                                primaryTypographyProps={{
                                                    variant: 'body2',
                                                    fontWeight: 500,
                                                    color: role.status === 0 ? 'text.disabled' : 'text.primary',
                                                    sx: {
                                                        textDecoration: role.status === 0 ? 'line-through' : 'none',
                                                        transform: 'translateY(1px)' // 将文本稍微往下挪一点，实现视觉居中
                                                    }
                                                }}
                                            />
                                            {/* 角色的快捷操作按钮 (仅限非超管) */}
                                            {!isSuperAdmin && (
                                                <Stack
                                                    direction="row"
                                                    spacing={1}
                                                    alignItems="center"
                                                    className="role-actions"
                                                    sx={{
                                                        position: 'absolute',
                                                        right: 12,
                                                        top: '50%',
                                                        transform: 'translateY(-50%)',
                                                        opacity: 0,
                                                        visibility: 'hidden',
                                                        transition: 'opacity 0.2s, visibility 0.2s, background-color 0.2s, box-shadow 0.2s',
                                                        bgcolor: isSelected ? 'action.selected' : 'transparent',
                                                        p: '4px',
                                                        borderRadius: '50px',
                                                        boxShadow: 'none',
                                                    }}
                                                >
                                                    {hasPermission('role:enabled') && (
                                                        <Tooltip title={role.status === 1 ? '停用角色' : '启用角色'}>
                                                            <IconButton
                                                                size="small"
                                                                aria-label={role.status === 1 ? '停用角色' : '启用角色'}
                                                                color={role.status === 1 ? "warning" : "success"}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleToggleStatus(role.roleId, role.status !== 1);
                                                                }}
                                                                sx={{
                                                                    padding: '4px',
                                                                    '&:hover': { bgcolor: alpha(role.status === 1 ? theme.palette.warning.main : theme.palette.success.main, 0.1) }
                                                                }}
                                                            >
                                                                {role.status === 1 ? <BlockIcon fontSize="small" sx={{ fontSize: '1.1rem' }} /> : <CheckIcon fontSize="small" sx={{ fontSize: '1.1rem' }} />}
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                    {hasPermission('role:delete') && (
                                                        <Tooltip title="删除角色">
                                                            <IconButton
                                                                size="small"
                                                                aria-label="删除角色"
                                                                color="error"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedRoleId(role.roleId);
                                                                    setDeleteConfirmOpen(true);
                                                                }}
                                                                sx={{
                                                                    padding: '4px',
                                                                    '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.1) }
                                                                }}
                                                            >
                                                                <DeleteIcon fontSize="small" sx={{ fontSize: '1.1rem' }} />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                </Stack>
                                            )}
                                        </ListItemButton>
                                    </ListItem>
                                );
                            })}
                        </List>
                    </Box>

                    {/* 2. 右侧：权限树 */}
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0 }}>
                        {selectedRole && (
                            <>
                                <Box sx={{ mb: 4, px: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexShrink: 0 }}>
                                    <Box>
                                        <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 1 }}>
                                            <Typography variant="h6" fontWeight="bold">{selectedRole.name}</Typography>
                                            <Chip label={selectedRole.code} size="small" variant="outlined" sx={{ borderRadius: '6px', fontWeight: 600, px: 0.5, '& .MuiChip-label': { mt: '-1px' } }} />
                                            {isAdmin && <Chip label="内核锁定" color="error" size="small" sx={{ borderRadius: '6px', fontWeight: 700, '& .MuiChip-label': { mt: '-1px' } }} />}
                                        </Stack>
                                        <Typography variant="body2" color="text.secondary">配置该角色在系统中的功能访问与操作权限</Typography>
                                    </Box>
                                    {!isAdmin && (
                                        <Stack direction="row" spacing={1}>
                                            <Tooltip title="刷新数据">
                                                <IconButton size="small" aria-label="刷新数据" onClick={fetchData}><RefreshIcon fontSize="small" /></IconButton>
                                            </Tooltip>
                                            {hasPermission('role:update') && (
                                                <Tooltip title="保存更改">
                                                    <Box sx={{ position: 'relative' }}>
                                                        <IconButton
                                                            aria-label="保存更改"
                                                            color="primary"
                                                            onClick={handleSave}
                                                            disabled={saving || selectedRole.status === 0}
                                                            sx={{ bgcolor: alpha(theme.palette.primary.main, 0.05) }}
                                                        >
                                                            <SaveIcon fontSize="small" />
                                                        </IconButton>
                                                        {saving && (
                                                            <CircularProgress
                                                                size={24}
                                                                sx={{
                                                                    position: 'absolute',
                                                                    top: 4,
                                                                    left: 4,
                                                                    zIndex: 1,
                                                                }}
                                                            />
                                                        )}
                                                    </Box>
                                                </Tooltip>
                                            )}
                                        </Stack>
                                    )}
                                </Box>

                                {isAdmin && (
                                    <Alert severity="info" icon={<InfoIcon fontSize="small" />} sx={{ mb: 4, borderRadius: '12px', alignItems: 'center', flexShrink: 0 }}>
                                        超级管理员角色拥有系统所有权限，不可被界面撤销特记修改。
                                    </Alert>
                                )}

                                <Box sx={{ flex: 1, position: 'relative', overflowY: 'auto', px: 1 }}>
                                    {roleAuthLoading && (
                                        <Box sx={{
                                            position: 'absolute',
                                            top: 0, left: 0, right: 0, bottom: 0,
                                            zIndex: 2,
                                            bgcolor: alpha(theme.palette.background.paper, 0.4),
                                            display: 'flex',
                                            justifyContent: 'center',
                                            pt: 10,
                                            backdropFilter: 'blur(1px)',
                                            borderRadius: '16px'
                                        }}>
                                            <CircularProgress size={28} />
                                        </Box>
                                    )}

                                    <PermissionTree
                                        permissions={permissions}
                                        checkedIds={checkedPermissionIds}
                                        onToggle={handleTogglePermissionTree}
                                        disabled={isAdmin || saving || selectedRole.status === 0}
                                    />
                                </Box>
                            </>
                        )}
                    </Box>
                </Box>

                {/* 删除了原有的硬编码 Dialog 弹窗 */}

                {/* 删除确认弹窗 */}
                <ConfirmDialog
                    open={deleteConfirmOpen}
                    title="确认删除角色"
                    maxWidth="520px"
                    content={
                        <>
                            您将要永久删除角色 <strong style={{ color: theme.palette.text.primary }}>{selectedRole?.name} ({selectedRole?.code})</strong>。
                            <br /><br />
                            删除角色会同时清空该角色分配的所有系统权限及关联的所有用户角色绑定关系。
                            <br /><br />
                            <span style={{ color: theme.palette.error.main, fontWeight: 'bold' }}>该操作不可恢复，确认执行吗？</span>
                        </>
                    }
                    confirmText={deletingRole ? "删除中..." : "确认删除"}
                    onConfirm={handleDeleteRole}
                    onCancel={() => !deletingRole && setDeleteConfirmOpen(false)}
                />
            </Box>
        </Fade>
    );
};

export default PermissionManagementTab;
