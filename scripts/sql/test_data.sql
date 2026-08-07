-- 测试数据初始化脚本
-- ==========================================================
-- 前置依赖：必须先执行 schema.sql（建表 + 生产必需数据，含 sudo 超管、
--           role-admin-001 / role-user-001 角色、全部权限、基础字典）。
-- 本脚本仅追加【可选业务演示数据】与【额外测试账号】，不重建 RBAC 主数据，
-- 不清理 schema.sql 已初始化的超管账号/角色/权限。
-- ==========================================================

-- 业务表清空（下表的数据均为演示/临时数据，可安全重建；RBAC 表与 users 表保留 schema.sql 的种子数据）
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE sys_code;
TRUNCATE TABLE customers;
TRUNCATE TABLE projects;
TRUNCATE TABLE servers;
TRUNCATE TABLE server_hardware;
TRUNCATE TABLE server_disks;
TRUNCATE TABLE maintenance;
TRUNCATE TABLE maintenance_targets;
TRUNCATE TABLE changelogs;
TRUNCATE TABLE audit_logs;
TRUNCATE TABLE version_logs;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. 追加测试专用账号（仅只读账号；sudo 超管已由 schema.sql 初始化，此处不重复创建）
-- readonly  : 普通用户（只读）, 密码 User@123
INSERT INTO users (user_id, username, password, nickname, role, failed_attempts, lockout_until, created_at)
VALUES ('b0b4b3e6-f4e2-4f0b-a1c2-8b9a4f5c6d7f', 'readonly',
        '$argon2id$v=19$m=65536,t=3,p=2$D0SNrRDN1uFjwqDWRwKWpw$ssKCKVfS2aZInFL9NVxiGV1RDxZMm60bZYnfyofVwnk',
        '只读用户', 'ROLE_USER', 0, NULL, NOW());

-- 2. 为 readonly 账号赋予普通用户角色（role-user-001 已由 schema.sql 定义）
INSERT INTO user_roles (user_id, role_id)
VALUES ('b0b4b3e6-f4e2-4f0b-a1c2-8b9a4f5c6d7f', 'role-user-001');

-- 3. 系统代码表 (数据字典) —— 业务字典补充
-- 注：sys_status 语义与 schema.sql 保持一致（code_value '0'=启用, '1'=停用）
INSERT INTO sys_code (code_type, code_type_name, code_label, code_value, sort, list_class)
VALUES ('sys_status', '系统通用状态', '启用', '0', 1, 'success'),
       ('sys_status', '系统通用状态', '停用', '1', 2, 'danger'),
       ('maintenance_type', '维护任务类型', '巡检', '巡检', 1, 'info'),
       ('maintenance_type', '维护任务类型', '备份', '备份', 2, 'success'),
       ('task_status', '工单任务状态', '完成', '完成', 1, 'success'),
       ('task_status', '工单任务状态', '挂起', '挂起', 2, 'warning'),
       ('changelog_type', '更新日志类型', 'Bug修复', 'bugfix', 1, 'danger'),
       ('changelog_type', '更新日志类型', '功能优化', 'optimization', 2, 'success'),
       ('changelog_type', '更新日志类型', '安全补丁', 'security_patch', 3, 'warning'),
       ('changelog_type', '更新日志类型', '配置变更', 'config_change', 4, 'info'),
       ('project_deployment_type', '项目部署类型', '私有云', 'private_cloud', 1, ''),
       ('project_deployment_type', '项目部署类型', '公有云', 'public_cloud', 2, ''),
       ('project_deployment_type', '项目部署类型', '混合云', 'hybrid_cloud', 3, ''),
       ('server_role', '服务器角色', 'Web服务器', 'web', 1, ''),
       ('server_role', '服务器角色', '数据库服务器', 'db', 2, ''),
       ('server_role', '服务器角色', '缓存服务器', 'cache', 3, '');

-- 2. 客户数据 (捏造名称)
INSERT INTO customers (customer_id, customer_name, contact_person, contact_phone, note, created_at)
VALUES (1, '星瀚科技集团', '张子涵', '13812345678', '战略合作伙伴', '2026-08-01'),
       (2, '灵动智算云', '林悦', '13987654321', '核心基建方', '2026-08-01'),
       (3, '钛极网络', '王伟宏', '13700001111', '网络技术支撑', '2026-08-01'),
       (4, '磐石计算研究所', '赵金石', '13622223333', '算力研究合作', '2026-08-01'),
       (5, '极光云服有限公司', '孙清晨', '13544445555', '云终端客户', '2026-08-01');

-- 3. 项目数据
INSERT INTO projects (project_id, customer_id, project_name, description, deployment_type, created_at)
VALUES (1, 1, '星链系统迁云', '核心业务系统向云端弹性平滑迁移', 'public_cloud', '2026-08-01'),
       (2, 1, '季度流量峰值保障', '高并发场景下的资源动态调度', 'public_cloud', '2026-08-01'),
       (3, 1, '容器云架构演进', 'Kubernetes 集群标准化落地', 'hybrid_cloud', '2026-08-01'),
       (4, 2, '多活数据库节点', '异地容灾与高性能读写分离', 'private_cloud', '2026-08-01'),
       (5, 2, '智能网络网关维护', 'SDN 网络拓扑优化与维护', 'hybrid_cloud', '2026-08-01'),
       (6, 3, '钛极ERP中心', '企业管理软件本地化集群部署', 'private_cloud', '2026-08-01'),
       (7, 3, '5G边缘计算实验室', '多接入边缘计算节点实验环境', 'private_cloud', '2026-08-01'),
       (8, 4, '磐石分布式算力中心', '大规模并行计算节点管理', 'public_cloud', '2026-08-01'),
       (9, 5, '极光政务综合系统', '政府信息交互及处理核心系统', 'private_cloud', '2026-08-01'),
       (10, 5, '移动智能办公平台', '移动端接入层及隔离区建设', 'private_cloud', '2026-08-01');

-- 4. 服务器数据
INSERT INTO servers (server_id, customer_id, project_id, server_name, ip_address, role, usage_note, status, created_at)
VALUES (1, 1, 1, 'xinghan-web-01', '10.12.1.1', 'web', '业务网关入口', '0', '2026-08-01'),
       (2, 1, 1, 'xinghan-sec-01', '10.12.1.2', 'web', 'WAF及入侵检测', '0', '2026-08-01'),
       (3, 2, 4, 'lingdong-db-01', '192.168.10.5', 'db', '成都节点主库', '0', '2026-08-01'),
       (4, 2, 4, 'lingdong-db-02', '192.168.10.6', 'db', '备用冗余节点', '0', '2026-08-01'),
       (5, 3, 6, 'taiji-node-01', '172.16.50.11', 'web', 'ERP应用接入', '0', '2026-08-01'),
       (6, 3, 6, 'taiji-node-02', '172.16.50.12', 'web', '负载均衡从节点', '0', '2026-08-01'),
       (7, 4, 8, 'panshi-calc-01', '10.200.1.1', 'cache', '算力调度队列', '0', '2026-08-01'),
       (8, 4, 8, 'panshi-calc-02', '10.200.1.2', 'cache', '高速缓存节点', '0', '2026-08-01'),
       (9, 5, 9, 'jiguang-gov-01', '11.8.1.1', 'web', '政务Web门户', '0', '2026-08-01'),
       (10, 5, 10, 'jiguang-oa-01', '11.8.1.2', 'web', '移动办公中转页', '1', '2026-08-01');

-- 5. 服务器硬件信息
INSERT INTO server_hardware (server_id, processor_model, memory_value, memory_unit, disk_total_value, disk_total_unit)
VALUES (1, 'Intel Platinum 8269CY @ 2.50GHz', 64.00, 'GB', 2.00, 'TB'),
       (2, 'Intel Silver 4214 @ 2.20GHz', 32.00, 'GB', 1.00, 'TB'),
       (3, 'AMD EPYC 7742 64-Core', 256.00, 'GB', 10.00, 'TB'),
       (4, 'AMD EPYC 7742 64-Core', 256.00, 'GB', 10.00, 'TB'),
       (5, 'Intel Gold 6248R @ 3.00GHz', 128.00, 'GB', 5.00, 'TB'),
       (6, 'Intel Gold 6248R @ 3.00GHz', 128.00, 'GB', 5.00, 'TB'),
       (7, 'Intel Platinum 8369B @ 2.90GHz', 512.00, 'GB', 20.00, 'TB'),
       (8, 'Intel Platinum 8369B @ 2.90GHz', 512.00, 'GB', 20.00, 'TB'),
       (9, 'Intel Silver 4110 @ 2.10GHz', 32.00, 'GB', 1.00, 'TB'),
       (10, 'Intel Silver 4110 @ 2.10GHz', 32.00, 'GB', 0.50, 'TB');

-- 6. 服务器磁盘分区信息
INSERT INTO server_disks (server_id, disk_path, used_value, used_unit, total_value, total_unit)
VALUES (1, '/', 25.0, 'GB', 200.00, 'GB'),
       (1, '/data', 200.0, 'GB', 500.00, 'GB'),
       (2, '/', 18.0, 'GB', 100.00, 'GB'),
       (3, '/', 55.0, 'GB', 500.00, 'GB'),
       (4, '/', 110.0, 'GB', 500.00, 'GB');

-- 7. 维护任务数据 (2026年4月)
INSERT INTO maintenance (task_id, task_name, task_type, status, execution_time, completion_time, created_at, publisher_id, operator_id)
VALUES (1, '星瀚科技Web集群例行巡检', '巡检', '完成', '2026-08-03', '2026-08-03', '2026-08-03', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e'),
       (2, '灵动云数据库全量导出', '备份', '完成', '2026-08-04', '2026-08-04', '2026-08-04', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e'),
       (3, '钛极网络环境安全加固', '巡检', '完成', '2026-08-05', '2026-08-05', '2026-08-05', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e'),
       (4, '分布式算力节点容量评估', '巡检', '挂起', NULL, NULL, '2026-08-06', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', NULL),
       (5, '极光政务双活配置校验', '巡检', '完成', '2026-08-07', '2026-08-07', '2026-08-07', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e');

-- 8. 维护任务受影响目标
INSERT INTO maintenance_targets (task_id, target_type, target_id, target_name)
VALUES (1, 'PROJECT', '1', '星链系统迁云'),
       (2, 'PROJECT', '4', '多活数据库节点'),
       (3, 'SERVER', '5', 'taiji-node-01'),
       (4, 'PROJECT', '8', '磐石分布式算力中心'),
       (5, 'PROJECT', '9', '极光政务综合系统');

-- 9. 更新日志数据 (规格化内容)
INSERT INTO changelogs (log_id, customer_id, project_id, publisher_id, operator_id, update_time, update_type, update_content, status, completion_time, created_at)
VALUES (1, 1, 1, 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', '2026-08-03 10:00:00', 'bugfix',
        '<p><b>此版本修复了一些问题，这些问题曾导致：</b></p>
        <ol>
            <li>离开全局信息详情页面时，状态缓存数据未能被安全清理，导致再次进入时界面偶尔出现数据残影</li>
        </ol>
        <br><p><b>优化了以下内容的表现：</b></p>
        <ol>
            <li>将系统原有的“项目状态”标识精准升级为更贴合实际业务场景的“部署类型”</li>
            <li>优化了各类工单巡检模板的前端视觉排版，去除了过多且冗余的客户备注信息，使页面浏览更聚焦</li>
            <li>提升了系统底层数据处理性能，大幅优化了版本历史日志的排序逻辑与大规模维护任务的查询响应速度</li>
            <li>增强了系统架构的数据稳定性，将服务器及客户的地区归属映射，平滑迁移为国家规范的地区标准编码机制</li>
            <li>新增了深色暗黑主题（Dark Mode）的基础底层架构支持，为后续完整的夜间护眼体验打下基础</li>
            <li>调优了全站数据导出为 Excel 文件的单元格排版样式，并实现了底层状态代码向人类易读文本的自动化转译呈现，报表即下即用</li>
        </ol>', '完成', '2026-08-03 11:30:00', '2026-08-03 10:00:00'),
       (2, 2, 4, 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', '2026-08-10 15:00:00', 'optimization',
        '<p><b>此版本主要优化了数据同步层：</b></p>
        <ol>
            <li>提升了异地机房心跳检测的频率，通过心跳聚合算法降低了网络瞬抖引起的虚假告警状态</li>
            <li>更新了 API 响应解析器，能够更智能地处理并发请求中的时序冲突问题</li>
        </ol>', '完成', '2026-08-10 16:00:00', '2026-08-10 15:00:00'),
       (3, 5, 9, 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', '2026-08-20 09:30:00', 'security_patch',
        '<p><b>安全加固公告：</b></p>
        <ol>
            <li>修补了日志泄露风险点，对生产环境堆栈输出进行了脱敏过滤</li>
            <li>强制开启了管理后台的 JWT 续期验证逻辑，提升了会话持久化过程的安全等级</li>
        </ol>', '完成', '2026-08-20 10:30:00', '2026-08-20 09:30:00');

-- 10. 系统审计日志
INSERT INTO audit_logs (log_id, user_id, action, target_entity, target_id, details, created_at)
VALUES (1, 'a8b4b3e6-e3d2-4d1b-b8e1-7a2a3f4c5d6e', 'REFINE_FICTIONAL_DATA', 'scripts', 'test_data.sql',
        '{"action":"update_to_fictional_names", "scope":"all_entities"}', '2026-08-09 17:15:00');

-- 11. 版本变更日志 (保留 TRUNCATE 清理，移除测试 INSERT 记录)
-- 已根据用户指示移除版本变更中的测试记录，确保版本变更标签页在初次加载时显示为规范的空状态或由系统维护的内容。
