/**
 * 全系统权限代码常量（自 react-web/src/constants/permissions.ts 逐字平移，前后端契约一致）
 */

export const PERMISSIONS = {
  MENU_DASHBOARD: 'menu:dashboard',
  MENU_CHANGELOG: 'menu:changelog',
  MENU_MAINTENANCE: 'menu:maintenance',
  MENU_TICKETS: 'menu:tickets',
  MENU_CUSTOMERS: 'menu:customers',
  MENU_PROJECTS: 'menu:projects',
  MENU_SERVERS: 'menu:servers',
  MENU_STATS: 'menu:stats',
  MENU_LABS: 'menu:labs',
  MENU_TODOS: 'menu:todos',
  MENU_SETTINGS: 'menu:settings',

  SETTINGS_USER: 'settings:user',
  SETTINGS_RBAC: 'settings:rbac',
  SETTINGS_SYSCODE: 'settings:syscode',
  SETTINGS_LOGS: 'settings:logs',
  SETTINGS_ERRORS: 'settings:errors',
  SETTINGS_DEV: 'settings:dev',
  SETTINGS_VERSION: 'settings:version',
  SETTINGS_ABOUT: 'settings:about',

  VERSION_LOG_VIEW: 'version_log:view',
  VERSION_LOG_VIEW_DETAIL: 'version_log:view_detail',
  VERSION_LOG_CREATE: 'version_log:create',
  VERSION_LOG_UPDATE: 'version_log:update',
  VERSION_LOG_DELETE: 'version_log:delete',

  USER_VIEW_DETAIL: 'user:view_detail',
  USER_CREATE: 'user:create',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',

  ROLE_VIEW_DETAIL: 'role:view_detail',
  ROLE_CREATE: 'role:create',
  ROLE_UPDATE: 'role:update',
  ROLE_ENABLED: 'role:enabled',
  ROLE_DELETE: 'role:delete',

  CHANGELOG_VIEW: 'changelog:view',
  MAINTENANCE_VIEW: 'maintenance:view',
  TICKET_VIEW: 'ticket:view',
  CUSTOMER_VIEW: 'customer:view',
  PROJECT_VIEW: 'project:view',
  SERVER_VIEW: 'server:view',

  TICKET_VIEW_DETAIL: 'ticket:view_detail',

  TODO_VIEW: 'todo:view',
  TODO_VIEW_DETAIL: 'todo:view_detail',
  TODO_CREATE: 'todo:create',
  TODO_UPDATE: 'todo:update',
  TODO_DELETE: 'todo:delete',

  SQL_QUERY: 'sql:query',
  SQL_EDIT: 'sql:edit'
} as const;

/**
 * 设置模块相关权限集合（自 react-web constants/permissions.ts 平移）：
 * 拥有任一设置 Tab 权限即可见导航「设置」入口
 */
export const SETTINGS_RELATED_PERMISSIONS: readonly string[] = [
  PERMISSIONS.SETTINGS_USER,
  PERMISSIONS.SETTINGS_RBAC,
  PERMISSIONS.SETTINGS_SYSCODE,
  PERMISSIONS.SETTINGS_LOGS,
  PERMISSIONS.SETTINGS_ERRORS,
  PERMISSIONS.SETTINGS_DEV,
  PERMISSIONS.SETTINGS_VERSION,
  PERMISSIONS.SETTINGS_ABOUT,
];

/**
 * 实验性功能（Labs）相关权限集合：
 * 拥有任一 Labs 权限即可见导航「实验性功能」入口
 */
export const LABS_RELATED_PERMISSIONS: readonly string[] = [
  PERMISSIONS.SQL_QUERY,
  PERMISSIONS.SQL_EDIT
];

/**
 * 路由与权限的映射表，用于全局路由守卫（permissionGuard）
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
  '/app/todos': PERMISSIONS.MENU_TODOS,
  '/app/settings': PERMISSIONS.MENU_SETTINGS
};
