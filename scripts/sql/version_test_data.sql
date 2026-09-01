INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (1, 'Build 101', '2025-08-01',
        '<p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>打开详情弹窗时，底层背景页面仍会被意外误触，导致体验不佳；</p></li><li><p>部分长文本悬浮气泡提示（Tooltip）在特定位置无法正常弹出显示；</p></li><li><p>页面跳转后，原有的搜索弹窗未能自动收起，以及跨页搜索状态未能正确同步；</p></li><li><p>鼠标在数据表格上悬停时，会引起表格排版错位和坍塌。<br></p></li></ol><p><strong>优化了以下内容的表现：</strong></p><ol><li><p>新增了安全保护机制：关闭浏览器会话时，系统将自动为安全登出；</p></li><li><p>深度优化了桌面端浏览大屏服务器信息时的表格排版布局，空间利用更合理；</p></li><li><p>统一了各类数据表格的鼠标悬停颜色反馈，视觉体验更加和谐；</p></li><li><p>升级了系统底层的数据接口交互逻辑，大幅提升了系统的可维护性与响应稳定性。</p></li></ol><p></p><p><strong>此版本新增了以下功能：</strong></p><ol><li><p>首页新增“最近操作列表”。</p></li></ol><p></p>',
        '2026-08-25 11:06:02');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (2, 'Build 320', '2026-01-28',
        '<p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>在某些极端网络环境下，用户登录认证状态陷入无限循环验证的阻断问题；</p></li><li><p>数据表格在加载新一页数据时，分页器状态显示滞后或错乱；</p></li><li><p>右侧全局搜索面板中某些搜索框输入失效且逻辑异常。</p></li></ol><p></p><p><strong>优化了以下内容的表现：</strong></p><ol><li><p>优化了全站的页面切换过渡动画；</p></li><li><p>规范了全局异常错误提示语，使用toast通知进行提示；</p></li><li><p>优化了右侧内容面板的弹窗机制与动画效果；</p></li><li><p>规范全站各类详情表单页面的交互逻辑与输入框样式。</p></li></ol><p></p>',
        '2026-08-25 11:06:13');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (3, 'Build 380', '2026-02-03',
        '<p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>使用中文输入法在搜索框连续打字时，界面发生闪烁并频繁丢失输入焦点；</p></li><li><p>前后端数据渲染不同步，导致页面初始加载时结构错乱；</p></li><li><p>复杂富文本在表格悬浮气泡中展示时，出现排版崩坏或 HTML 标签外露的现象；</p></li><li><p>部分页面在路由跳转时发生无限循环重定向的跳跃死结。</p></li></ol><p></p><p><strong>优化了以下内容的表现：</strong></p><ol><li><p>优化会话超时自动锁定功能的表现；</p></li><li><p>现在搜索面板允许使用Enter键执行搜索；</p></li><li><p>依赖的外网字体库因网络不畅导致页面加载缓慢或字体乱码。</p></li></ol><p></p><p><strong>新增以下功能：</strong></p><ol><li><p>设置新增“开发人员选项”标签页；</p></li><li><p>设置新增“日志”标签页；</p></li><li><p>部分模块新增导出Excel表功能；</p></li><li><p>疯狂星期四彩蛋。</p></li></ol><p></p>',
        '2026-08-25 11:06:26');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (4, 'Build 400', '2026-02-04',
        '<p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>详情页面中点击取消编辑时，已修改的表单数据未能正确恢复到原始状态；</p></li><li><p>底层数据序列化转换异常，导致页面与服务器通信时出现隐性报错；</p></li><li><p>使用浏览器前进/后退按钮跳转时，搜索面板未能正确跟随状态展开或收起。</p></li></ol><p></p><p><strong>此版本优化了以下内容的表现：</strong></p><ol><li><p>优化系统的错误响应机制。</p></li></ol><p></p><p><strong>此版本新增以下功能：</strong></p><ol><li><p>新增“地区多级联动下拉选择器”。</p></li><li><p>富文本输入添加 HTML 清洗功能；</p></li><li><p>新增工单打印功能。</p></li></ol><p></p>',
        '2026-08-25 11:06:38');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (5, 'Build 520', '2026-03-09',
        '<p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>特定网络策略配置下，会话令牌过期导致浏览器陷入疯狂的重定向刷新循环；</p></li><li><p>多并发场景下登录认证接口引发内部死锁，导致系统短暂无响应；</p></li><li><p>编辑服务器地区时，表单由于验证逻辑冲突导致输入框发生错位挤压；</p></li><li><p>已添加的服务器在编辑追加客户的时候无法正确保存；</p></li><li><p>已添加多个客户的服务器在删除客户的时候详情页保存了，但是列表中没有发生变化；</p></li><li><p>通过修改url可以访问不被授权的功能模块；</p></li><li><p>重复修改数据改的过快会提示被其他用户修改。</p></li></ol><p></p><p><strong>优化了以下内容的表现：</strong></p><ol><li><p>数据变更封装数据库事务；</p></li><li><p>富文本编辑器现在允许自由调整字号大小；</p></li><li><p>优化部分功能模块的查询速度；</p></li><li><p>优化分页条数自适应规则；</p></li><li><p>优化首页布局。</p></li></ol><p></p><p><strong>此版本新增以下功能：</strong></p><ol><li><p>首页新增“运维日历”模块；</p></li><li><p>设置中的版本变更标签页新增搜索功能。</p></li></ol><p></p>',
        '2026-08-25 11:01:54');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (6, 'Build 625', '2026-04-17',
        '<p><strong>此版本修复了以下问题，曾导致：</strong></p><ol><li><p>通过导航栏的用户头像进入个人设置会警告权限不足；</p></li><li><p>“概览”页面的新建按钮无法正确打开对应功能模块的新增页面；</p></li><li><p>新建维护任务出现非预期的“服务器内部错误”；</p></li><li><p>新建或编辑备份任务时，所选日期保存后会变为前一天的日期；</p></li><li><p>“更新日志”详情页左下角的操作人显示不正确；</p></li><li><p>“维护任务”详情页左下角的操作人显示不正确。</p></li></ol><p></p><p><strong>此版本完善了以下功能表现：</strong></p><ol><li><p>允许用户修改登录账号字段；</p></li><li><p>扩大了巡检工单模板预留的日期手写区域；</p></li><li><p>优化了更新工单中更新日志的文本位置。</p></li></ol><p></p><p><strong>此版本新增了一些安全检查机制：</strong></p><ol><li><p>新增动态生成的蜜罐登录验证机制；</p></li><li><p>基于时间戳的防机器人指令集登录验证机制。</p></li></ol><p></p>',
        '2026-08-25 11:05:31');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (7, 'Build 700', '2026-08-06',
        '<p><strong>此版本新增了以下功能：</strong></p><ol><li><p>跨平台静默运行支持：新增命令行参数，支持在 Windows、Linux 及 macOS 平台以静默模式启动及退出程序；</p></li><li><p>系统服务管理：新增服务控制参数，支持在 Windows 和 Linux 平台快速注册和删除系统服务；</p></li></ol><p></p><p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>会话超时的锁定功能会被浏览器刷新解除；</p></li><li><p>登录报错不符合预期；</p></li><li><p>搜索面板的状态无法跟随跳转到新页面；</p></li></ol><p></p>',
        '2026-08-06 17:31:01');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (8, 'Build 10027', '2026-08-21',
        '<p><strong>此版本修复了以下问题，这些问题曾导致：</strong></p><ol><li><p>refresh token可直接当access token使用，造成7天持久化非法访问；</p></li><li><p>CORS默认允许任意来源跨域请求，攻击者可从任意域发起伪造请求；</p></li><li><p>验证挑战码可被重放，反机器人机制形同虚设；</p></li><li><p>蜜罐/PoW 随机源可预测，反自动化防护可被绕过；</p></li><li><p>AES 加密使用 MD5 派生弱密钥，密文存在被破解风险；</p></li><li><p>限流中间件可通过伪造X-Forwarded-For头轻松绕过IP限流；</p></li><li><p>操作日志将密码、密钥等敏感信息明文写入，存在信息泄露风险；</p></li><li><p>权限接口粒度不足，持有单一权限即可调用所有写操作接口；</p></li><li><p>普通管理员可通过创建用户接口为自己分配超管角色，实现提权；</p></li><li><p>停用角色的权限仍然生效，未及时清理；</p></li><li><p>每次请求都查询权限表，无缓存机制，影响并发性能。</p></li></ol><p></p><p><strong>此版本优化了以下功能表现：</strong></p><ol><li><p>权限查询增加30秒内存缓存，减少数据库压力；</p></li><li><p>登录和续接接口增加超时保护，防止慢查询阻塞服务；</p></li><li><p>限流算法从固定窗口升级为滑动窗口，配合分片锁提升并发处理能力。</p></li></ol><p></p><p><strong>此版本新增了以下功能：</strong></p><ol><li><p>配置文件新增可信代理白名单配置（trustedProxies），支持多网段，正确解析真实客户端IP。</p></li></ol><p></p>',
        '2026-08-25 11:22:57');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (9, 'Build 10038', '2026-08-25',
        '<p><strong>此版本修复了以下问题，这些问题曾导致：</strong></p><ol><li><p>功能模块切换或打开详情页时整页刷新，页面状态和数据丢失；</p></li><li><p>退出详情页时弹出浏览器原生alert，影响操作体验；</p></li><li><p>获取公钥时陷入308重定向循环，导致多个模块并发报错；</p></li><li><p>hasPermission与后端RBAC权限模型不对齐；</p></li><li><p>富文本内容（工单、变更日志、版本日志等）存在 XSS 注入风险；</p></li><li><p>富文本编辑器可插入javascript: 协议链接，存在点击劫持风险；</p></li><li><p>动态表单增删时状态复用错位，编辑内容可能串到其他行；</p></li><li><p>模态框缺少无障碍语义，键盘用户无法正常交互；</p></li><li><p>侧边栏折叠按钮键盘不可达，Tab 键无法聚焦；</p></li><li><p>服务器详情页无硬件/磁盘数据时无任何提示，用户无法感知数据缺失。</p></li></ol><p></p><p><strong>此版本优化了以下功能表现：</strong></p><ol><li><p>移除从未正常工作的前端通信加密链路（生产依赖 HTTPS 传输层加密），减少无效开销；</p></li><li><p>三个工单打印模板改为按需加载；</p></li><li><p>ErrorBoundary不再输出错误堆栈到控制台；</p></li><li><p>公钥获取和刷新令牌请求增加no-store缓存策略，避免浏览器缓存残留。</p></li></ol><p></p><p><strong>此版本新增了以下功能：</strong></p><ol><li><p>登录页动态点阵动画背景，替代原来的静态背景；</p></li><li><p>富文本渲染增加DOMPurify清洗层，所有dangerouslySetInnerHTML处在渲染前自动过滤不安全内容。</p></li></ol><p></p>',
        '2026-08-25 11:26:07');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (10, 'Build 10039', '2026-08-27',
        '<p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>进入维护任务模块出现预期外的错误；</p></li><li><p>部分功能模块的详情页在保存后无法正确回显。</p></li></ol><p></p>',
        '2026-08-27 23:17:20');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (11, 'Build 10041', '2026-08-28',
        '<p><strong>此版本修复了以下问题，曾导致：</strong></p><ol><li><p>使用错误的用户名密码登录后再次输入正确的信息无法登录。</p></li></ol><p></p>',
        '2026-08-28 09:24:55');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (12, 'Build 10044', '2026-08-29',
        '<p><strong>此版本优化了以下问题：</strong></p><ol><li><p>重构概览页面。</p></li></ol><p></p>',
        '2026-08-29 19:18:14');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (13, 'Build 10045', '2026-08-29',
        '<p><strong>此版本修复了以下问题，曾导致：</strong></p><ol><li><p>工单打印中无法正确显示打印预览。</p></li></ol><p></p>',
        null);
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (14, 'Build 10047', '2026-08-30',
        '<p><strong>此版本修复了一些问题，这些问题曾导致：</strong></p><ol><li><p>“概览”页的快速新建按钮无法正确打开对应功能模块；</p></li><li><p>某些情况下无法正确解除更新日志和运维任务的筛选。</p></li></ol><p></p>',
        null);
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (15, 'Build 10048', '2026-08-30',
        '<p>此版本优化了以下问题：</p><ol><li><p>修改“关于”中的构建时间来源</p></li></ol><p></p>',
        '2026-08-30 16:40:54');
INSERT INTO version_logs (id, version, build_date, log_content, created_at)
VALUES (16, 'Build 10057', '2026-09-01',
        '<p><strong>此版本修复了以下问题，这些问题曾导致：</strong></p><ol><li><p>重复编辑内容会错误的提示“数据已被其他用户修改”；</p></li><li><p>日期选择器无法选择月份；</p></li></ol><p></p><p><strong>此版本优化了以下问题：</strong></p><ol><li><p>现在通过分页器翻页能够自动回到第一行；</p></li><li><p>现在概览页面的最近任务列表能够通过日期的颜色标签展示完成状态；</p></li></ol><p></p><p><strong>此版本移除了以下内容：</strong></p><ol><li><p>更新日志、维护任务模块移除发布人、操作人、完成时间。</p></li></ol><p></p>',
        '2026-09-01 17:49:33');
