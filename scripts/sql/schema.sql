-- 禁用外键检查
SET FOREIGN_KEY_CHECKS = 0;

-- 删除视图
DROP VIEW IF EXISTS v_tickets;

-- 删除表
DROP TABLE IF EXISTS tickets; -- 确认删除
DROP TABLE IF EXISTS todos;
DROP TABLE IF EXISTS changelogs;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS error_logs;
DROP TABLE IF EXISTS user_roles; -- [New]
DROP TABLE IF EXISTS role_permissions; -- [New]
DROP TABLE IF EXISTS permissions; -- [New]
DROP TABLE IF EXISTS roles; -- [New]
DROP TABLE IF EXISTS sys_code; -- [New]
DROP TABLE IF EXISTS server_disks; -- [New]
DROP TABLE IF EXISTS server_hardware; -- [New]
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS maintenance_targets;
DROP TABLE IF EXISTS maintenance;
DROP TABLE IF EXISTS server_users;
DROP TABLE IF EXISTS servers;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS regions;
DROP TABLE IF EXISTS version_logs;

-- 启用外键检查
SET FOREIGN_KEY_CHECKS = 1;

-- 地区表
CREATE TABLE regions
(
    region_id    int unsigned auto_increment primary key,
    region_code  varchar(12)  not null comment '行政区划代码',
    region_name  varchar(100) not null comment '地区名称',
    parent_code  varchar(12)  null comment '父级行政区划代码',
    region_level tinyint(2)   not null,
    description  varchar(500) null,
    constraint uk_regions_code unique (region_code)
) engine = InnoDB
  default charset = utf8mb4 comment = '地区表';

-- 用户表
CREATE TABLE users
(
    user_id         char(36)                           not null primary key,
    username        varchar(50)                        not null,
    password        varchar(255)                       not null,
    nickname        varchar(100)                       null,
    role            varchar(20)                        not null comment '废弃字段，保留用于兼容，请使用 user_roles 表',
    created_at      datetime default current_timestamp not null,
    updated_at      datetime                           null on update current_timestamp,
    failed_attempts int      default 0                 not null comment '登录失败次数',
    lockout_until   datetime                           null comment '账号锁死截止时间',
    session_version int      default 0                 not null comment '会话版本号：登录或触发安全锁定时 +1，用于吊销旧 refresh token',
    version         int      default 0                 not null comment '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    constraint uk_users_username unique (username)
) engine = InnoDB
  default charset = utf8mb4 comment = '用户表';

-- 客户表
CREATE TABLE customers
(
    customer_id    int unsigned auto_increment primary key,
    region_code    varchar(12)                        null comment '关联行政区划代码',
    customer_name  varchar(190)                       not null comment '客户名称',
    contact_person varchar(100)                       null,
    contact_phone  varchar(50)                        null,
    note           varchar(500)                       null,
    created_at     datetime default current_timestamp not null,
    updated_at     datetime                           null on update current_timestamp,
    version        int      default 0                  not null comment '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    constraint uk_customers_name unique (customer_name)
) engine = InnoDB
  default charset = utf8mb4 comment = '客户表';

-- 项目表
CREATE TABLE projects
(
    project_id      int unsigned auto_increment primary key,
    customer_id     int unsigned                       not null comment '所属客户ID',
    project_name    varchar(190)                       not null comment '项目名称',
    description     varchar(500)                       null comment '项目描述',
    deployment_type varchar(50)                        null comment '部署类型 (对应 sys_code: project_deployment_type)',
    created_at      datetime default current_timestamp not null,
    updated_at      datetime                           null on update current_timestamp,
    version         int      default 0                 not null comment '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    constraint uk_projects_customer_name unique (customer_id, project_name),
    constraint fk_projects_customer foreign key (customer_id) references customers (customer_id) on delete cascade
) engine = InnoDB
  default charset = utf8mb4 comment = '项目表';

-- 服务器信息表
CREATE TABLE servers
(
    server_id   int unsigned auto_increment primary key,
    customer_id int unsigned                          not null,
    project_id  int unsigned                          null comment '所属项目ID',
    server_name varchar(100)                          not null,
    ip_address  varchar(255)                          not null,
    role        varchar(50)                           null comment '服务器角色 (对应 sys_code: server_role)',
    usage_note  varchar(1000)                         null,
    status      varchar(50) default '1' comment '状态 (对应 sys_code: sys_status, 1:启用, 0:停用)',
    created_at  datetime    default current_timestamp not null,
    updated_at      datetime                           null on update current_timestamp,
    version         int      default 0                 not null comment '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    constraint fk_servers_customer foreign key (customer_id) references customers (customer_id) on delete cascade,
    constraint fk_servers_project foreign key (project_id) references projects (project_id) on delete set null,
    constraint uk_servers_name unique (server_name),
    index idx_servers_status (status)
) engine = InnoDB
  default charset = utf8mb4 comment = '服务器信息表';

-- 服务器与客户关联表
CREATE TABLE server_users
(
    server_id   int unsigned not null,
    customer_id int unsigned not null,
    primary key (server_id, customer_id),
    constraint fk_su_server foreign key (server_id) references servers (server_id) on delete cascade,
    constraint fk_su_customer foreign key (customer_id) references customers (customer_id) on delete cascade
) engine = InnoDB
  default charset = utf8mb4 comment = '服务器与客户关联表';

-- 服务器硬件主体特征表 (Server Hardware Core)
CREATE TABLE server_hardware
(
    id               int unsigned auto_increment primary key,
    server_id        int unsigned   not null comment '外键，关联服务器ID',
    processor_model  varchar(150)   not null comment '处理器型号 (例如: Intel(R) Xeon(R) Gold 6248R @ 3.00GHz)',
    memory_value     decimal(10, 2) not null comment '内存大小数值',
    memory_unit      varchar(10)    not null default 'GB' comment '内存大小单位 (GB / TB)',
    disk_total_value decimal(10, 2) not null comment '总磁盘容量数值',
    disk_total_unit  varchar(10)    not null default 'TB' comment '总磁盘容量单位 (GB / TB)',
    created_at       datetime                default current_timestamp not null,
    updated_at       datetime       null on update current_timestamp,
    constraint uk_server_hardware unique (server_id),
    constraint fk_hardware_server foreign key (server_id) references servers (server_id) on delete cascade
) engine = InnoDB
  default charset = utf8mb4 comment = '服务器硬件信息表';

-- 服务器磁盘动态分区表 (Server Disk Partitions)
CREATE TABLE server_disks
(
    id          int unsigned auto_increment primary key,
    server_id   int unsigned   not null comment '外键，关联服务器ID',
    disk_path   varchar(255)   not null comment '磁盘挂载点/盘符 (例如: /dev/sda1 或 C盘)',
    used_value  decimal(10, 2) not null comment '已用空间数值',
    used_unit   varchar(10)    not null default 'GB' comment '已用空间单位 (GB / TB)',
    total_value decimal(10, 2) not null comment '总空间数值',
    total_unit  varchar(10)    not null default 'GB' comment '总空间单位 (GB / TB)',
    created_at  datetime                default current_timestamp not null,
    updated_at  datetime       null on update current_timestamp,
    constraint fk_disk_server foreign key (server_id) references servers (server_id) on delete cascade
) engine = InnoDB
  default charset = utf8mb4 comment = '服务器磁盘分区表';

-- 维护任务表
CREATE TABLE maintenance
(
    task_id           int unsigned auto_increment primary key,
    task_name         varchar(200) not null,
    task_type         varchar(20)  not null comment '任务类型 (对应 sys_code: maintenance_type)',
    status            varchar(50)  not null default '挂起' comment '状态 (对应 sys_code: task_status)',
    execution_time    date         null,
    backup_start_date date         null comment '备份内容起始日期',
    backup_end_date   date         null comment '备份内容截止日期',
    backup_path       varchar(500) null comment '电子档案目录',
    task_detail       longtext     null comment '任务详情 (富文本)',
    created_at        datetime              default current_timestamp not null,
    updated_at        datetime     null on update current_timestamp,
    version           int      default 0 not null comment '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    index idx_maintenance_status (status),
    index idx_maintenance_created_at (created_at),
    index idx_maintenance_type (task_type)
) engine = InnoDB
  default charset = utf8mb4 comment = '维护任务表';

-- 维护任务受影响目标关联表
CREATE TABLE maintenance_targets
(
    id          int unsigned auto_increment primary key,
    task_id     int unsigned not null comment '关联的维护任务ID',
    target_type varchar(50)  not null comment '目标类型：SERVER, PROJECT, CUSTOMER 等',
    target_id   varchar(50)  not null comment '目标的唯一标识ID',
    target_name varchar(255) not null comment '目标的直观名称，用于脱离联表查询直接在界面展示',
    constraint fk_mt_task foreign key (task_id) references maintenance (task_id) on delete cascade,
    index idx_mt_task_target (task_id, target_type, target_id)
) engine = InnoDB
  default charset = utf8mb4 comment = '维护任务受影响目标关联表';


-- [新增] 角色表
create table roles
(
    role_id    char(36)     not null comment '角色ID',
    code       varchar(50)  not null comment '角色编码 (e.g. ADMIN_SUPER)',
    name       varchar(100) not null comment '角色名称',
    status     varchar(50)  not null default '1' comment '状态 (对应 sys_code: sys_status, 1:启用, 0:停用)',
    created_at datetime     not null default current_timestamp,
    updated_at datetime              default null on update current_timestamp,
    primary key (role_id),
    unique key uk_roles_code (code)
) engine = InnoDB
  default charset = utf8mb4 comment ='角色表';

-- [新增] 权限表
create table permissions
(
    permission_id char(36)     not null comment '权限ID',
    code          varchar(100) not null comment '权限编码 (e.g. user:view)',
    name          varchar(100) not null comment '权限名称',
    type          varchar(20)  not null comment '权限类型 (MENU, BUTTON, API)',
    parent_id     char(36)              default null comment '父权限ID',
    path          varchar(255)          default null comment '菜单路径或API路径',
    group_id      char(36)              default null comment '权限分组ID',
    group_name    varchar(100)          default null comment '权限分组名称',
    created_at    datetime     not null default current_timestamp,
    updated_at    datetime              default null on update current_timestamp,
    primary key (permission_id),
    unique key uk_permissions_code (code)
) engine = InnoDB
  default charset = utf8mb4 comment ='权限表';

-- [新增] 用户角色关联表
create table user_roles
(
    id         int unsigned auto_increment primary key,
    user_id    char(36) not null comment '用户ID',
    role_id    char(36) not null comment '角色ID',
    created_at datetime not null default current_timestamp,
    unique key uk_user_roles (user_id, role_id),
    constraint fk_ur_user foreign key (user_id) references users (user_id) on delete cascade,
    constraint fk_ur_role foreign key (role_id) references roles (role_id) on delete cascade
) engine = InnoDB
  default charset = utf8mb4 comment ='用户角色关联表';

-- [新增] 角色权限关联表
create table role_permissions
(
    id            int unsigned auto_increment primary key,
    role_id       char(36) not null comment '角色ID',
    permission_id char(36) not null comment '权限ID',
    created_at    datetime not null default current_timestamp,
    unique key uk_role_permissions (role_id, permission_id),
    constraint fk_rp_role foreign key (role_id) references roles (role_id) on delete cascade,
    constraint fk_rp_permission foreign key (permission_id) references permissions (permission_id) on delete cascade
) engine = InnoDB
  default charset = utf8mb4 comment ='角色权限关联表';

-- 系统操作日志表
CREATE TABLE audit_logs
(
    log_id        bigint unsigned auto_increment primary key,
    user_id       char(36)                           not null,
    action        varchar(100)                       not null,
    target_entity varchar(50)                        null,
    target_id     varchar(255)                       null,
    details       longtext                           null,
    created_at    datetime default current_timestamp not null
) engine = InnoDB
  default charset = utf8mb4 comment = '系统操作日志表';

-- 错误日志表
CREATE TABLE error_logs
(
    id         bigint unsigned auto_increment primary key,
    source     varchar(20)                        not null comment '错误来源 (frontend/backend)',
    level      varchar(20) default 'error'        not null comment '错误级别 (error/warning)',
    message    text                               not null comment '错误消息',
    stack      longtext                           null comment '错误堆栈',
    url        varchar(500)                       null comment '页面URL',
    api_path   varchar(255)                       null comment '接口路径',
    user_id    char(36)                           null comment '用户ID (匿名上报为空)',
    user_agent varchar(255)                       null comment '客户端 User-Agent',
    ip_address varchar(64)                        null comment '客户端IP',
    context    longtext                           null comment '上下文JSON',
    created_at datetime default current_timestamp not null comment '发生时间',
    index idx_error_logs_created_at (created_at),
    index idx_error_logs_source (source)
) engine = InnoDB
  default charset = utf8mb4 comment = '错误日志表';

-- 待办事项表
CREATE TABLE todos
(
    todo_id     int unsigned auto_increment primary key comment '待办事项ID',
    customer_id int unsigned                       not null comment '关联客户ID',
    content     longtext                           not null comment '待办内容 (富文本HTML)',
    status      varchar(50)  default '挂起'       not null comment '状态 (对应 sys_code: task_status)',
    created_at  datetime     default current_timestamp not null comment '创建时间',
    updated_at  datetime                           null on update current_timestamp comment '更新时间',
    version     int          default 0             not null comment '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    constraint fk_todos_customer foreign key (customer_id) references customers (customer_id) on delete cascade,
    index idx_todos_customer_id (customer_id),
    index idx_todos_status (status),
    index idx_todos_created_at (created_at)
) engine = InnoDB
  default charset = utf8mb4 comment = '待办事项表';

-- 更新日志表
CREATE TABLE changelogs
(
    log_id         int unsigned auto_increment primary key,
    customer_id    int unsigned not null,
    project_id     int unsigned null comment '所属项目ID',
    update_time    datetime     not null,
    update_type    varchar(50)  null comment '更新类型 (对应 sys_code: changelog_type)',
    update_content text         null,
    status         varchar(50)  null default '挂起' comment '状态 (对应 sys_code: task_status)',
    created_at     datetime          default current_timestamp not null,
    updated_at  datetime                              null on update current_timestamp,
    version     int      default 0                    not null comment '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    constraint fk_changelogs_customer foreign key (customer_id) references customers (customer_id) on delete cascade,
    constraint fk_changelogs_project foreign key (project_id) references projects (project_id) on delete set null,
    index idx_changelogs_update_time (update_time),
    index idx_changelogs_status (status)
) engine = InnoDB
  default charset = utf8mb4 comment = '更新日志表';

-- 版本变更日志表
CREATE TABLE version_logs
(
    id          INT AUTO_INCREMENT PRIMARY KEY,
    version     VARCHAR(50) NOT NULL,
    build_date  DATE        NOT NULL,
    log_content TEXT        NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4;

-- ==========================================================
-- 系统代码/字典表 (sys_code)
-- 用于统一存储涵盖全系统所有的固定项（如维护任务类型、系统状态等）
-- ==========================================================
CREATE TABLE IF NOT EXISTS sys_code
(
    id             bigint(20)   NOT NULL AUTO_INCREMENT COMMENT '主键',
    code_type      varchar(100) NOT NULL COMMENT '代码类型/分类 (如: maintenance_type)',
    code_type_name varchar(100) NOT NULL COMMENT '代码类型名称 (如: 维护任务类型)',
    code_label     varchar(100) NOT NULL COMMENT '代码显示文本 (前端显示用)',
    code_value     varchar(100) NOT NULL COMMENT '代码键值 (数据库存储用)',
    sort           int(4)       DEFAULT '0' COMMENT '排序',
    css_class      varchar(100) DEFAULT '' COMMENT '样式属性 (其他样式扩展)',
    list_class     varchar(100) DEFAULT '' COMMENT '表格回显样式 (如: primary, info等)',
    status         varchar(50)  DEFAULT '1' COMMENT '状态 (对应 sys_code: sys_status, 1:启用, 0:停用)',
    remark         varchar(500) DEFAULT '' COMMENT '备注',
    created_at     datetime     DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at     datetime     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    version        int(4)       DEFAULT '0' NOT NULL COMMENT '乐观锁版本号：编辑保存时 +1，用于并发修改冲突检测',
    PRIMARY KEY (id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4 COMMENT ='系统代码/字典表';

-- 创建 v_tickets 聚合视图
CREATE OR REPLACE VIEW v_tickets AS
SELECT CONCAT('C', cl.log_id) AS id,
       c.customer_name,
       p.project_name,
       '更新'                 AS ticket_type,
       cl.status,
       cl.update_type         AS operation_type,
       cl.update_content      AS operation_content,
       cl.update_time         AS publication_time,
       NULL                   AS backup_start_date,
       NULL                   AS backup_end_date,
       NULL                   AS backup_path
FROM changelogs cl
         JOIN
     customers c ON cl.customer_id = c.customer_id
         LEFT JOIN
     projects p ON cl.project_id = p.project_id

UNION ALL

SELECT CONCAT('M', m.task_id)         AS id,
       (SELECT GROUP_CONCAT(DISTINCT c.customer_name SEPARATOR ', ')
        FROM maintenance_targets mt
                 LEFT JOIN servers s ON mt.target_type = 'SERVER' AND TRIM(mt.target_id) = CAST(s.server_id AS CHAR(50))
                 LEFT JOIN projects p
                           ON mt.target_type = 'PROJECT' AND TRIM(mt.target_id) = CAST(p.project_id AS CHAR(50))
                 LEFT JOIN customers c
                           ON (mt.target_type = 'CUSTOMER' AND TRIM(mt.target_id) = CAST(c.customer_id AS CHAR(50))) OR
                              (mt.target_type = 'SERVER' AND s.customer_id = c.customer_id) OR
                              (mt.target_type = 'PROJECT' AND p.customer_id = c.customer_id)
        WHERE mt.task_id = m.task_id) AS customer_name,
       (SELECT GROUP_CONCAT(DISTINCT p.project_name SEPARATOR ', ')
        FROM maintenance_targets mt
                 LEFT JOIN servers s ON mt.target_type = 'SERVER' AND TRIM(mt.target_id) = CAST(s.server_id AS CHAR(50))
                 LEFT JOIN projects p
                           ON (mt.target_type = 'PROJECT' AND TRIM(mt.target_id) = CAST(p.project_id AS CHAR(50))) OR
                              (mt.target_type = 'SERVER' AND s.project_id = p.project_id)
        WHERE mt.task_id = m.task_id) AS project_name,
       m.task_type                    AS ticket_type,
       m.status,
       m.task_type                    AS operation_type,
       m.task_name                    AS operation_content,
       m.created_at                   AS publication_time,
       m.backup_start_date,
       m.backup_end_date,
       m.backup_path
FROM maintenance m;

-- ==========================================================
-- RBAC 基础静态数据 (随表结构一起初始化内置)
-- 说明：本节 roles / permissions / role_permissions 使用 INSERT IGNORE，
--      可单独重跑用于旧库补齐权限（含 perm-sql-001/002）与授权，不会重复插入。
-- ==========================================================

-- 1. 角色数据
INSERT IGNORE INTO roles (role_id, code, name)
VALUES ('role-admin-001', 'ROLE_ADMIN', '超级管理员'),
       ('role-user-001', 'ROLE_USER', '普通用户');

-- 2. 权限数据 (树状结构规划: 菜单 -> 页面子项 -> 功能按钮)
INSERT IGNORE INTO permissions (permission_id, code, name, type, parent_id, group_id, group_name, path)
VALUES
-- [一级] 菜单项访问权
('perm-m-001', 'menu:dashboard', '概览', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/dashboard'),
('perm-m-002', 'menu:servers', '服务器信息', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/servers'),
('perm-m-003', 'menu:tickets', '工单信息', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/tickets'),
('perm-m-004', 'menu:settings', '系统设置', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/settings'),
('perm-m-005', 'menu:changelog', '更新日志', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/changelog'),
('perm-m-006', 'menu:maintenance', '维护任务', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/maintenance'),
('perm-m-007', 'menu:customers', '客户信息', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/customers'),
('perm-m-008', 'menu:projects', '项目信息', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/projects'),
('perm-m-009', 'menu:stats', '统计信息', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/stats'),
('perm-m-010', 'menu:labs', '实验性功能', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/labs'),
('perm-m-011', 'menu:todos', '待办事项', 'MENU', null, 'menu_access', '菜单导航访问权', '/app/todos'),

-- [二级] 设置中心 - 子项 (隶属于 系统设置)
('perm-s-001', 'settings:user', '用户管理Tab', 'MENU', 'perm-m-004', 'settings_tabs', '设置中心 - 功能标签', null),
('perm-s-002', 'settings:rbac', '角色权限Tab', 'MENU', 'perm-m-004', 'settings_tabs', '设置中心 - 功能标签', null),
('perm-s-003', 'settings:logs', '审计日志Tab', 'MENU', 'perm-m-004', 'settings_tabs', '设置中心 - 功能标签', null),
('perm-s-004', 'settings:dev', '开发人员Tab', 'MENU', 'perm-m-004', 'settings_tabs', '设置中心 - 功能标签', null),
('perm-s-005', 'settings:version', '版本变更Tab', 'MENU', 'perm-m-004', 'settings_tabs', '设置中心 - 功能标签', null),
('perm-s-006', 'settings:about', '关于Tab', 'MENU', 'perm-m-004', 'settings_tabs', '设置中心 - 功能标签', null),
('perm-s-007', 'settings:errors', '错误日志Tab', 'MENU', 'perm-m-004', 'settings_tabs', '设置中心 - 功能标签', null),
('perm-dev-001', 'settings:syscode', '数据字典Tab', 'BUTTON', 'perm-m-004', 'settings_actions', '系统设置 - 高级操作',
 null),

-- [三级] 用户管理操作 (隶属于 用户管理Tab)
('perm-usr-001', 'user:view', '查看用户列表', 'BUTTON', 'perm-s-001', 'user_actions', '用户管理 - 操作权', null),
('perm-usr-002', 'user:view_detail', '查看用户信息', 'BUTTON', 'perm-s-001', 'user_actions', '用户管理 - 操作权', null),
('perm-usr-003', 'user:create', '新增用户信息', 'BUTTON', 'perm-s-001', 'user_actions', '用户管理 - 操作权', null),
('perm-usr-004', 'user:update', '修改用户信息', 'BUTTON', 'perm-s-001', 'user_actions', '用户管理 - 操作权', null),
('perm-usr-005', 'user:delete', '删除用户信息', 'BUTTON', 'perm-s-001', 'user_actions', '用户管理 - 操作权', null),

-- [三级] 权限设置操作 (隶属于 权限配置Tab)
('perm-role-001', 'role:view', '查看角色列表', 'BUTTON', 'perm-s-002', 'role_actions', '权限设置 - 操作权', null),
('perm-role-002', 'role:view_detail', '查看角色信息', 'BUTTON', 'perm-s-002', 'role_actions', '权限设置 - 操作权',
 null),
('perm-role-003', 'role:create', '创建角色', 'BUTTON', 'perm-s-002', 'role_actions', '权限设置 - 操作权', null),
('perm-role-004', 'role:update', '修改角色权限', 'BUTTON', 'perm-s-002', 'role_actions', '权限设置 - 操作权', null),
('perm-role-006', 'role:enabled', '启用/停用角色', 'BUTTON', 'perm-s-002', 'role_actions', '权限设置 - 操作权', null),
('perm-role-005', 'role:delete', '删除角色', 'BUTTON', 'perm-s-002', 'role_actions', '权限设置 - 操作权', null),

-- [二级] 服务器操作 (隶属于 服务器管理)
('perm-srv-000', 'server:view', '查看服务器列表', 'BUTTON', 'perm-m-002', 'server_actions', '服务器模块 - 操作权',
 null),
('perm-srv-001', 'server:view_detail', '查看服务器详情', 'BUTTON', 'perm-m-002', 'server_actions',
 '服务器模块 - 操作权', null),
('perm-srv-002', 'server:create', '创建服务器信息', 'BUTTON', 'perm-m-002', 'server_actions', '服务器模块 - 操作权',
 null),
('perm-srv-003', 'server:update', '修改服务器信息', 'BUTTON', 'perm-m-002', 'server_actions', '服务器模块 - 操作权',
 null),
('perm-srv-004', 'server:delete', '删除服务器信息', 'BUTTON', 'perm-m-002', 'server_actions', '服务器模块 - 操作权',
 null),
('perm-srv-005', 'server:export', '导出服务器信息', 'BUTTON', 'perm-m-002', 'server_actions', '服务器模块 - 操作权',
 null),

-- [二级] 工单操作
('perm-tkt-000', 'ticket:view', '查看工单列表', 'BUTTON', 'perm-m-003', 'ticket_actions', '工单模块 - 操作权', null),
('perm-tkt-001', 'ticket:view_detail', '查看工单详情', 'BUTTON', 'perm-m-003', 'ticket_actions', '工单模块 - 操作权',
 null),
('perm-tkt-002', 'ticket:create', '[暂未启用]人工发单', 'BUTTON', 'perm-m-003', 'ticket_actions', '工单模块 - 操作权',
 null),
('perm-tkt-003', 'ticket:audit', '[预留扩展]审批回执', 'BUTTON', 'perm-m-003', 'ticket_actions', '工单模块 - 操作权',
 null),

-- [二级] 客户操作
('perm-cust-000', 'customer:view', '查看客户列表', 'BUTTON', 'perm-m-007', 'customer_actions', '客户模块 - 操作权',
 null),
('perm-cust-001', 'customer:view_detail', '查看客户详情', 'BUTTON', 'perm-m-007', 'customer_actions',
 '客户模块 - 操作权', null),
('perm-cust-002', 'customer:create', '新增客户信息', 'BUTTON', 'perm-m-007', 'customer_actions', '客户模块 - 操作权',
 null),
('perm-cust-003', 'customer:update', '修改客户信息', 'BUTTON', 'perm-m-007', 'customer_actions', '客户模块 - 操作权',
 null),
('perm-cust-004', 'customer:delete', '删除客户信息', 'BUTTON', 'perm-m-007', 'customer_actions', '客户模块 - 操作权',
 null),

-- [二级] 待办事项操作
('perm-todo-000', 'todo:view', '查看待办列表', 'BUTTON', 'perm-m-011', 'todo_actions', '待办模块 - 操作权', null),
('perm-todo-001', 'todo:view_detail', '查看待办详情', 'BUTTON', 'perm-m-011', 'todo_actions', '待办模块 - 操作权', null),
('perm-todo-002', 'todo:create', '新增待办事项', 'BUTTON', 'perm-m-011', 'todo_actions', '待办模块 - 操作权', null),
('perm-todo-003', 'todo:update', '修改待办事项', 'BUTTON', 'perm-m-011', 'todo_actions', '待办模块 - 操作权', null),
('perm-todo-004', 'todo:delete', '删除待办事项', 'BUTTON', 'perm-m-011', 'todo_actions', '待办模块 - 操作权', null),

-- [二级] 项目操作
('perm-proj-000', 'project:view', '查看项目列表', 'BUTTON', 'perm-m-008', 'project_actions', '项目模块 - 操作权', null),
('perm-proj-001', 'project:view_detail', '查看项目详情', 'BUTTON', 'perm-m-008', 'project_actions', '项目模块 - 操作权',
 null),
('perm-proj-002', 'project:create', '新增项目信息', 'BUTTON', 'perm-m-008', 'project_actions', '项目模块 - 操作权',
 null),
('perm-proj-003', 'project:update', '编辑项目信息', 'BUTTON', 'perm-m-008', 'project_actions', '项目模块 - 操作权',
 null),
('perm-proj-004', 'project:delete', '删除项目信息', 'BUTTON', 'perm-m-008', 'project_actions', '项目模块 - 操作权',
 null),

-- [二级] 维护任务操作
('perm-maint-000', 'maintenance:view', '查看维护任务', 'BUTTON', 'perm-m-006', 'maintenance_actions',
 '维护任务 - 操作权', null),
('perm-maint-001', 'maintenance:view_detail', '查看任务详情', 'BUTTON', 'perm-m-006', 'maintenance_actions',
 '维护任务 - 操作权', null),
('perm-maint-002', 'maintenance:create', '新增维护任务', 'BUTTON', 'perm-m-006', 'maintenance_actions',
 '维护任务 - 操作权', null),
('perm-maint-003', 'maintenance:update', '编辑维护任务', 'BUTTON', 'perm-m-006', 'maintenance_actions',
 '维护任务 - 操作权', null),
('perm-maint-004', 'maintenance:delete', '删除维护任务', 'BUTTON', 'perm-m-006', 'maintenance_actions',
 '维护任务 - 操作权', null),
('perm-maint-005', 'maintenance:export', '导出维护任务', 'BUTTON', 'perm-m-006', 'maintenance_actions',
 '维护任务 - 操作权', null),
('perm-maint-006', 'maintenance:complete', '修改任务状态', 'BUTTON', 'perm-m-006', 'maintenance_actions',
 '维护任务 - 操作权', null),

-- [三级] 版本变更操作 (隶属于 版本变更Tab)
('perm-ver-001', 'version_log:view', '查看版本日志', 'BUTTON', 'perm-s-005', 'version_log_actions',
 '版本变更 - 操作权', null),
('perm-ver-0015', 'version_log:view_detail', '查看版本日志详情', 'BUTTON', 'perm-s-005', 'version_log_actions',
 '版本变更 - 操作权', null),
('perm-ver-002', 'version_log:create', '新增版本日志', 'BUTTON', 'perm-s-005', 'version_log_actions',
 '版本变更 - 操作权', null),
('perm-ver-003', 'version_log:update', '修改版本日志', 'BUTTON', 'perm-s-005', 'version_log_actions',
 '版本变更 - 操作权', null),
('perm-ver-004', 'version_log:delete', '删除版本日志', 'BUTTON', 'perm-s-005', 'version_log_actions',
 '版本变更 - 操作权', null),

-- [二级] 更新日志操作
('perm-cl-000', 'changelog:view', '查看日志列表', 'BUTTON', 'perm-m-005', 'changelog_actions', '更新日志 - 操作权',
 null),
('perm-cl-001', 'changelog:view_detail', '查看日志详情', 'BUTTON', 'perm-m-005', 'changelog_actions',
 '更新日志 - 操作权', null),
('perm-cl-002', 'changelog:create', '新增更新日志', 'BUTTON', 'perm-m-005', 'changelog_actions', '更新日志 - 操作权',
 null),
('perm-cl-003', 'changelog:update', '修改更新日志', 'BUTTON', 'perm-m-005', 'changelog_actions', '更新日志 - 操作权',
 null),
('perm-cl-004', 'changelog:delete', '删除更新日志', 'BUTTON', 'perm-m-005', 'changelog_actions', '更新日志 - 操作权',
 null),
('perm-cl-005', 'changelog:export', '导出更新日志', 'BUTTON', 'perm-m-005', 'changelog_actions', '更新日志 - 操作权',
 null),

-- [二级] SQL 查询工具操作
('perm-sql-001', 'sql:query', 'SQL查询工具 - 查询与元数据', 'BUTTON', 'perm-m-010', 'sql_actions', 'SQL查询工具 - 操作权',
 null),
('perm-sql-002', 'sql:edit', 'SQL查询工具 - 数据编辑', 'BUTTON', 'perm-m-010', 'sql_actions', 'SQL查询工具 - 操作权',
 null);

-- 3. 角色-权限关联 (ADMIN 拥有所有权限)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role-admin-001', permission_id
FROM permissions;

-- 3.1 普通用户 (ROLE_USER) 拥有只读查看权限（菜单导航 + 各模块查看）
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT 'role-user-001', permission_id
FROM permissions
WHERE code IN (
    'menu:dashboard',
    'menu:servers', 'menu:tickets', 'menu:changelog',
    'menu:maintenance', 'menu:customers', 'menu:projects',
    'menu:stats', 'menu:todos',
    'server:view', 'server:view_detail',
    'customer:view', 'customer:view_detail',
    'todo:view', 'todo:view_detail',
    'project:view', 'project:view_detail',
    'changelog:view', 'changelog:view_detail',
    'maintenance:view', 'maintenance:view_detail',
    'ticket:view', 'ticket:view_detail',
    'version_log:view', 'version_log:view_detail'
);

-- ==========================================================
-- 4. 初始系统数据 (内置由系统运行必需的数据)
-- ==========================================================

-- 4.1 通用代码表基础数据 (数据字典)
INSERT INTO sys_code (code_type, code_type_name, code_label, code_value, sort, list_class, status, remark)
VALUES ('maintenance_type', '维护任务类型', '备份', '备份', 1, 'primary', '1', '数据层备份或归档处理'),
       ('maintenance_type', '维护任务类型', '巡检', '巡检', 2, 'info', '1', '系统与服务器日常巡检'),
       ('project_deployment_type', '项目部署类型', '网络版', 'network', 1, 'primary', '1', ''),
       ('project_deployment_type', '项目部署类型', '单机版', 'standalone', 2, 'info', '1', ''),
       ('server_role', '服务器角色', 'Web服务器', 'web_server', 1, 'primary', '1', ''),
       ('server_role', '服务器角色', '数据库服务器', 'db_server', 2, 'warning', '1', ''),
       ('server_role', '服务器角色', '备份服务器', 'backup_server', 3, 'info', '1', ''),
       ('server_role', '服务器角色', 'NGINX服务器', 'nginx_server', 4, 'success', '1', ''),
       ('task_status', '通用任务状态', '挂起', '挂起', 1, 'warning', '1', ''),
       ('task_status', '通用任务状态', '完成', '完成', 2, 'success', '1', ''),
       ('changelog_type', '更新类型', '功能优化', 'optimization', 1, 'primary', '1', ''),
       ('changelog_type', '更新类型', '错误修复', 'bugfix', 2, 'danger', '1', ''),
       ('changelog_type', '更新类型', '安全补丁', 'security_patch', 3, 'warning', '1', ''),
       ('changelog_type', '更新类型', '配置变更', 'config_change', 4, 'info', '1', ''),
       ('changelog_type', '更新类型', '硬件更换', 'hardware_replace', 5, 'default', '1', ''),
       ('changelog_type', '更新类型', '其他', 'other', 6, 'default', '1', ''),
       ('sys_status', '系统通用状态', '停用', '0', 2, 'danger', '1', '系统通用停用状态'),
       ('sys_status', '系统通用状态', '启用', '1', 1, 'success', '1', '系统通用启用状态');

-- 4.2 初始管理员账号 (用户名: sudo, 密码: Admin@1234)
INSERT INTO users (user_id, username, password, nickname, role, failed_attempts, lockout_until, created_at)
VALUES ('a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'sudo',
        '$argon2id$v=19$m=65536,t=3,p=2$G1cg0d7Xvv+4n6nAHZfZhQ$HFna59do9jynM7nT0RuTNAxjh2wR3ke8mrFozeoADX4',
        '超级管理员', 'ROLE_ADMIN', 0, NULL, NOW());

-- 4.3 初始用户角色关联 (赋予 sudo 超级管理员角色)
INSERT INTO user_roles (user_id, role_id)
VALUES ('a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'role-admin-001');

CREATE TABLE user_sessions
(
    session_id      char(36)                           not null primary key,
    user_id         char(36)                           not null,
    device_info     varchar(255)                       null comment '设备信息',
    created_at      datetime default current_timestamp not null,
    last_active_at  datetime default current_timestamp not null on update current_timestamp,
    expires_at      datetime                           not null comment '会话过期时间',
    constraint fk_user_sessions_user_id foreign key (user_id) references users (user_id) on delete cascade
) engine = InnoDB
  default charset = utf8mb4 comment = '用户设备会话表';
