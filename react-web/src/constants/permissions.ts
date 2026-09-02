/**
 * @file src/constants/permissions.ts
 * @description 定义全系统的权限代码常量，确保前后端及各组件逻辑一致。
 */

export const PERMISSIONS = {
    // 菜单权限
    MENU_DASHBOARD: 'menu:dashboard',
    MENU_CHANGELOG: 'menu:changelog',
    MENU_MAINTENANCE: 'menu:maintenance',
    MENU_TICKETS: 'menu:tickets',
    MENU_CUSTOMERS: 'menu:customers',
    MENU_PROJECTS: 'menu:projects',
    MENU_SERVERS: 'menu:servers',
    MENU_STATS: 'menu:stats',
    MENU_LABS: 'menu:labs',
    MENU_SETTINGS: 'menu:settings',

    // 设置页面内的子项权限
    SETTINGS_USER: 'settings:user',
    SETTINGS_RBAC: 'settings:rbac',
    SETTINGS_SYSCODE: 'settings:syscode',
    SETTINGS_LOGS: 'settings:logs',
    SETTINGS_DEV: 'settings:dev',
    SETTINGS_VERSION: 'settings:version',
    SETTINGS_ABOUT: 'settings:about',

    // 版本日志操作权限
    VERSION_LOG_VIEW: 'version_log:view',
    VERSION_LOG_CREATE: 'version_log:create',
    VERSION_LOG_UPDATE: 'version_log:update',
    VERSION_LOG_DELETE: 'version_log:delete',
} as const;

/**
 * 只要拥有其中任何一个权限，就应该显示“设置”菜单图标
 */
export const SETTINGS_RELATED_PERMISSIONS = [
    PERMISSIONS.MENU_SETTINGS,
    PERMISSIONS.SETTINGS_USER,
    PERMISSIONS.SETTINGS_RBAC,
    PERMISSIONS.SETTINGS_SYSCODE,
    PERMISSIONS.SETTINGS_LOGS,
    PERMISSIONS.SETTINGS_DEV,
    PERMISSIONS.SETTINGS_VERSION,
    PERMISSIONS.SETTINGS_ABOUT,
];

/**
 * 路由与权限的映射表，用于全局路由守卫
 */
export const ROUTE_PERMISSION_MAP: Record<string, string> = {
    '/app/dashboard': PERMISSIONS.MENU_DASHBOARD,
    '/app/changelog': PERMISSIONS.MENU_CHANGELOG,
    '/app/maintenance': PERMISSIONS.MENU_MAINTENANCE,
    '/app/tickets': PERMISSIONS.MENU_TICKETS,
    '/app/customers': PERMISSIONS.MENU_CUSTOMERS,
    '/app/projects': PERMISSIONS.MENU_PROJECTS,
    '/app/servers': PERMISSIONS.MENU_SERVERS,
    '/app/stats': PERMISSIONS.MENU_STATS,
    '/app/labs': PERMISSIONS.MENU_LABS,
    '/app/settings': PERMISSIONS.MENU_SETTINGS,
};

