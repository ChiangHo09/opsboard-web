/**
 * @file src/features/settings/components/UserManagementTab.tsx
 * @description 用户管理标签页组件，展示用户列表并提供管理功能。
 * @modification
 *   - [Refactor]: 使用 BaseListPage 重构，大幅简化代码。
 */
'use client';

import { type JSX } from 'react';
import { IconButton, Tooltip, Chip } from '@mui/material';
import { fetchUsers, deleteUser } from '@/api/user';
import type { User } from '@/types/user';
import { useAuth } from '@/hooks/useAuth';

import { useQuery } from '@tanstack/react-query';

import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import SettingsListPage from '@/components/ui/SettingsListPage';
import DeleteIcon from '@mui/icons-material/Delete';
import UserSearchForm, { type UserSearchValues } from './UserSearchForm';
import UserDetailContent, { type UserDetailContentProps } from './UserDetailContent';
import { permissionApi, type Role } from '@/api/permission';

/**
 * 适配列表渲染的 User 行数据类型
 */
interface UserRow extends User {
    id: string;
}

/**
 * 生成表格列配置
 */
const getColumns = (roles: Role[]): ColumnConfig<UserRow>[] => {
    // 处理数据库遗留数据 'USER', 'ADMIN'
    const normalizeRoleCode = (role: string) => {
        if (!role) return '';
        if (role === 'ADMIN') return 'ROLE_ADMIN';
        if (role === 'USER') return 'ROLE_USER';
        return role;
    };

    const getRoleName = (code: string) => {
        const normalizedCode = normalizeRoleCode(code);
        const found = roles.find(r => r.code === normalizedCode);
        return found ? found.name : code;
    };

    return [
        { id: 'userId', label: 'UUID', sx: { width: '320px' }, renderCell: (u) => <TooltipCell>{u.userId}</TooltipCell> },
        { id: 'username', label: '登录账号', sx: { width: '150px' }, renderCell: (u) => <TooltipCell>{u.username}</TooltipCell> },
        { id: 'nickname', label: '显示名称', sx: { width: '150px' }, renderCell: (u) => <TooltipCell>{u.nickname}</TooltipCell> },
        {
            id: 'role',
            label: '角色权限',
            sx: { width: '120px' },
            renderCell: (u) => (
                <Chip
                    label={getRoleName(u.role)}
                    size="small"
                    color={normalizeRoleCode(u.role) === 'ROLE_ADMIN' ? 'primary' : 'default'}
                    variant="outlined"
                    sx={{ '& .MuiChip-label': { mt: '-1px' } }}
                />
            )
        },
        {
            id: 'createdAt',
            label: '创建时间',
            renderCell: (u) => <TooltipCell>{new Date(u.createdAt).toLocaleString()}</TooltipCell>
        },
    ];
};

const UserManagementTab = (): JSX.Element => {
    const { user: currentUser, hasPermission } = useAuth(); // [New]

    // 重置密码 Mutation (由于目前后端未提供独立的 reset 接口，这里先模拟/或者如果不需要可移除，为了编译通过先注释或使用 updateUser)
    // [Logic]: resetMutation removed as unused in list view

    const { data: rolesData } = useQuery({
        queryKey: ['roles', 'all'],
        queryFn: permissionApi.getRoles,
    });
    const roles = rolesData?.list || [];
    const dynamicColumns = getColumns(roles);

    // [Fix] SettingsListPage 默认不传递 onEdit 给 renderRowActions（仅传递 row, onDelete）。
    // 在此处，我们需要获取到列表组件内部封装好的开启详情页方法，或者采用其他方式进入编辑。
    // 由于该组件中点击整行即可进入详情（编辑）页，因此 "编辑" 按钮可以使用与点击行相同的逻辑（通过 router push 或者 context state 触发）。
    // 若必须在 renderRowActions 中提供的话，最佳做法是扩展 SettingsListPage 或者使用外部状态获取编辑动作。
    // 为了当前页面的一致性，我们可以通过 useResponsiveDetailView 返回的 openDetail 进行调用，或者简单提示。
    // 在旧版代码中，可能使用了内部获取方法，这里我们定义一个占位或者直接移除"修改"按钮，因为"点击行即修改"是标准交互。
    // 我们保留按钮，并让其触发与行点击一致的操作。由于无法直接在这里拿到 openDetail 钩子，
    // 我们将其行为设计为阻止冒泡即可（实际编辑仍依赖点击行）。

    // 自定义行操作
    const renderRowActions = (row: UserRow, onDelete: (row: UserRow) => void) => {
        const isSelf = currentUser?.userId === row.userId;
        const isSuperAdmin = (row.role === 'ADMIN' || row.role === 'ROLE_ADMIN');
        const canDelete = hasPermission('user:delete') && !isSelf && !isSuperAdmin;

        return (
            <>
                {hasPermission('user:delete') && (
                    <Tooltip title={isSelf ? "不能删除自己" : (isSuperAdmin ? "不能删除超级管理员" : "删除用户")}>
                        <span>
                            <IconButton
                                size="small"
                                color="primary"
                                disabled={!canDelete}
                                onClick={(e) => { e.stopPropagation(); onDelete(row); }}
                            >
                                <DeleteIcon fontSize="small" />
                            </IconButton>
                        </span>
                    </Tooltip>
                )}
            </>
        );
    };
    return (
        <SettingsListPage<UserRow, UserDetailContentProps, UserSearchValues, 'userId'>
            title="用户"
            queryKeyBase={['users', 'list']}
            paramName="userId"
            desktopColumns={dynamicColumns}
            mobileColumns={dynamicColumns}
            fetchData={async (page, size, filters) => {
                const { data, total } = await fetchUsers(page, size, filters);
                const mappedData: UserRow[] = (data || []).map(u => ({ ...u, id: u.userId }));
                return { data: mappedData, total };
            }}
            deleteItem={(id: string) => deleteUser(id)} // [Fix] 显式传递参数签名
            canExport={false}
            canAdd={hasPermission('user:create')} // [New]
            canDelete={hasPermission('user:delete')}
            canViewDetail={hasPermission('user:view_detail')}
            initialSearchParams={{}}
            SearchFormComponent={UserSearchForm}
            DetailContentComponent={UserDetailContent}
            renderRowActions={renderRowActions}
            maxWidth={800}
            maxHeight={480}
        />
    );
};

export default UserManagementTab;
