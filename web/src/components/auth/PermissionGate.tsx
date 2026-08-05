import React, { ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';

interface PermissionGateProps {
    permission: string;
    children: ReactNode;
    fallback?: ReactNode; // 当无权限时显示的替代内容 (默认 null)
}

/**
 * 权限门控组件。
 * 如果用户拥有指定权限，则渲染子组件；否则渲染 fallback (默认为 null)。
 *
 * @example
 * <PermissionGate permission="user:create">
 *   <Button>Create User</Button>
 * </PermissionGate>
 */
const PermissionGate: React.FC<PermissionGateProps> = ({ permission, children, fallback = null }) => {
    const { hasPermission } = useAuth();

    if (hasPermission(permission)) {
        return <>{children}</>;
    }

    return <>{fallback}</>;
};

export default PermissionGate;
