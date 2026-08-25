> **请结合代码实际**


<div align="center">
  <h3>你知道的，懒才是第一生产力</h3>
</div>

# 运维信息表 (OpsBoard)

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-Next.js%2015-black?style=flat-square" alt="Next.js 15">
  <img src="https://img.shields.io/badge/Language-TypeScript-blue?style=flat-square" alt="TypeScript">
  <img src="https://img.shields.io/badge/UI-MUI%205.15-blue?style=flat-square" alt="MUI 5.15">
  <img src="https://img.shields.io/badge/Backend-Go%201.25-green?style=flat-square" alt="Go">
  <img src="https://img.shields.io/badge/Framework-GoFrame%202.10-red?style=flat-square" alt="GoFrame 2.10">
  <img src="https://img.shields.io/badge/Database-MySQL-orange?style=flat-square" alt="MySQL">
</p>

## 项目简介

这个项目的本意是为了能帮我在工作中偷懒`(jie sheng shi jian)`。

OpsBoard 是一个仍在持续演进的运维信息管理平台。
它为运维团队`(主要是我本人)`提供了一个直观、高效的工具，来管理日常运维所需的信息。


## 技术架构 

本项目采用前后端分离 + 统一发布目录的模式，核心目标是：**可维护、可审计、可扩展**。

### 前端
- **框架与语言**：Next.js `15.1.7` + React `19` + TypeScript `5.7`
- **UI 与样式**：MUI `5.15`（含 X 组件）+ Emotion；TailwindCSS `4` 用于补充工具类样式；全局主题通过 `createTheme` 统一管理颜色、排版与组件覆写，业务代码一律通过 `theme.palette.*` 引用颜色，禁止硬编码色值
- **数据层**：TanStack Query `5` 负责异步缓存与请求状态；`api/*.ts` 统一做后端字段适配
- **表单与编辑**：React Hook Form + Tiptap 富文本编辑；富文本渲染使用 `DOMPurify` 清洗后再注入
- **构建形态**：`next.config.js` 启用 `output: 'export'`，生产环境输出静态文件到 `web/out`，由 Go 后端统一托管并处理 SPA 404 回退
- **前端安全实践**：所有 `dangerouslySetInnerHTML` 渲染前经 `DOMPurify.sanitize()` 清洗；Link 扩展配置 `protocols` 白名单禁止 `javascript:` 协议；打印模板按需动态加载（`next/dynamic` + `ssr: false`）；表单动态增删组使用唯一 `_key` 作 React key，避免状态复用错位；错误边界仅在开发环境输出 error 详情

### 后端
- **框架与语言**：Go `1.25` + GoFrame `v2.10`
- **分层设计**：`api -> Router -> Middleware -> Controller -> Service -> Logic -> DAO`
- **数据访问**：GoFrame ORM + 自动生成的 `internal/model/{entity,do}` 与 `internal/dao`
- **核心能力**：
  - JWT 鉴权与刷新（Access/Refresh 独立密钥，含 type claim 与会话版本号 `session_version` 吊销机制）
  - 权限校验（RBAC 细粒度权限码，读/写/启停独立；用户权限 30s 内存缓存，角色写操作即时失效）
  - 审计日志中间件（写入前统一脱敏敏感字段）
  - 统一错误响应、安全头与真滑动窗口分级限流中间件（含可信代理 CIDR 校验，防 XFF 伪造绕过限流）
  - Excel 导出（Excelize）
  - 持久化加密：`servers.ip_address` 等敏感字段 AES-256-GCM 可逆加密存储，密钥由 `security.customKey` 通过 SHA-256 派生
  - 应用层加密中间件：后端保留 RSA+AES-GCM 传输加密中间件，当前无前端协商时透传（方案 B，详见安全体系）
  - 登录反自动化：蜜罐字段 + HMAC 时间戳 Challenge（一次性消费防重放）+ PoW 工作量证明
  - 超级密码生产红线：`GF_MODE=product` 时除非显式开启 `security.superPasswordEnabled`，否则禁用万能后门

### 关键调用链（以列表页为例）
1. 前端页面通过 `features/*` 发起请求到 `api/*.ts`
2. 后端 `router` 挂载中间件并分发到 `controller`
3. `controller` 解析参数并调用 `service` 接口
4. `logic` 执行业务规则与联表查询
5. `dao/model` 完成持久化访问并返回标准响应


## 核心特性

### 前端特性
- **响应式业务界面**：桌面/移动端分别定义列模型与详情交互（再议）
- **打印模板体系**：更新、备份、巡检三类工单独立模板，支持 A4 打印；模板通过 `next/dynamic` 按需加载，不随主 bundle 打包
- **路由驱动状态**：筛选与详情状态同步 URL，便于分享和回溯
- **富文本工作流**：编辑、展示、打印链路统一使用 HTML 内容，渲染前经 DOMPurify 清洗
- **主题一致性**：全局 MUI 主题 `createTheme` 统一管理颜色、排版与组件覆写，业务代码一律通过 `theme.palette.*` 引用颜色
- **可测试性**：Jest + Testing Library 覆盖 API 适配层与关键组件

### 后端特性
- **规范化分层**：API、控制器、业务、数据访问职责清晰
- **统一中间件链**：安全头、全局限流、鉴权、权限、审计、错误处理
- **可运维发布**：跨平台构建脚本（shell + PowerShell）自动产出 `release` 目录，支持前台/静默/服务三种运行模式
- **资源路由兼容**：后端可同时服务 API 与前端静态资源，并处理 SPA 404 回退

## 安全体系 (Security Hardening)

本项目将安全性视为核心设计目标，在多个维度构建了纵深防御体系：

### 1. 数据安全与一致性
- **并发写保护**：关键更新流程使用 `updated_at` 做并发冲突检测
- **富文本清洗**：后端使用 `bluemonday` 清洗高风险 HTML 输入
- **持久化加密**：`servers.ip_address` 等敏感字段可逆加密存储，密钥由 SHA-256 派生到 32 字节（AES-256，替代原 MD5/AES-128）；涉及存量旧密文时需在变更密钥派生前完成重加密

### 2. 通信与身份安全
- **传输加密策略（方案 B）**：经审计确认，后端 RSA 密钥对为开发期占位假密钥（`utility/crypto.go:22`），前端 JSEncrypt 无法正常加密，应用层加密链路从未实际工作。生产环境依赖 TLS（HTTPS）提供传输层加密，直接部署的内网环境更应部署 HTTPS 而非依赖应用层加密。因此前端已移除全部传输加密逻辑（`fetchPublicKey`、`rsaEncrypt`、`aesEncrypt` 调用及请求/响应加解密），后端加密中间件保留——无前端协商时进入透传分支，零影响。如未来后端配好正式 RSA 密钥对，可按需恢复前端加密链路。
- **JWT 鉴权**：Access/Refresh 使用独立密钥签名并携带 `type` claim（access/refresh 不可混用），统一在鉴权中间件完成令牌校验与上下文注入
- **刷新令牌可吊销**：`session_version` 机制使登录/续接后旧 Refresh Token 立即失效，并提供 `/auth/reauth`（密码+限流续接）与 `/auth/lock`（主动锁定）接口
- **CORS 策略**：默认禁用跨域凭证（`AllowCredentials=false`），生产按 `server.corsAllowOrigins` 白名单收紧来源，减少基于 Cookie 的跨站风险
- **CSRF**：采用纯 JWT Header 认证 + CORS 禁用 Cookie 凭据，天然免疫传统跨站请求伪造，故基于 Origin hostname 的 CSRF 中间件当前停用（代码保留），实现详见 `internal/middleware/csrf.go`
- **审计脱敏**：操作日志写入前对 password / token / secret 等敏感字段统一脱敏

### 3. 前端安全实践
- **XSS 防御**：所有 `dangerouslySetInnerHTML` 渲染前经 `DOMPurify.sanitize()` 清洗（`TooltipCell`、`UpdateTicketTemplate`）；TipTap Link 扩展配置 `protocols` 白名单，禁止 `javascript:` 协议注入
- **主题规范**：全局 MUI 主题统一管理语义色（`theme.palette.error.main` 等），业务代码禁止硬编码色值（如 `#d32f2f`），确保深色模式切换与视觉一致性
- **组件状态正确性**：表单动态增删组使用唯一 `_key: number`（`Date.now()` 或递增计数器）作 React key，避免 `key={index}` 导致的状态复用错位
- **错误边界**：`ErrorBoundary.componentDidCatch` 仅在开发环境输出 error 详情，生产环境静默更新 state，避免堆栈信息泄露
- **无障碍**：Modal 补充 `role="dialog"` + `aria-modal="true"` + Tab 键 focus trap；SideNav 折叠按钮补充 `role="button"` + `tabIndex={0}` + 动态 `aria-label` + 键盘事件；关键 IconButton 补充 `aria-label`
- **按需加载**：工单打印模板通过 `next/dynamic(() => import(...), { ssr: false })` 按需加载，不随主 bundle 打包，减小首屏体积

### 4. 稳健性与反滥用
- **账号锁定**：登录失败计数与锁定窗口防暴力尝试
- **分级限流**：静态资源、全局 API、登录、刷新、导出接口使用不同阈值；基于即时滑动窗口（`middleware/rate_limit.go`），并按配置的 `security.trustedProxies` 网段校验 `X-Forwarded-For`，防伪造 XFF 绕过限流
- **权限校验**：路由级细粒度 RBAC 权限（读 / 写 / 启停独立权限码），由 `middleware/RequiresPermission` 统一拦截
- **超级密码红线**：`GF_MODE=product` 时万能后门默认禁用，需显式开启 `security.superPasswordEnabled` 且使用非占位密钥，否则不可用

### 5. 登录反自动化 (Bot Mitigation)
本地化的多重机器人验证机制，无需依赖外部验证码服务，对真实用户完全透明：
- **蜜罐字段 (Honeypot)**：Challenge 下发动态生成的隐藏字段（每次随机无语义命名），正常用户不可见不会填写，自动化脚本遍历填充或篡改后即被拦截
- **HMAC 时间戳 (Challenge)**：页面加载时由后端签发含时间戳、盐与随机指令集的 `HMAC-SHA256` 令牌，提交时校验签名完整性、最小耗时阈值（300ms）与有效期（10 分钟），自动化脚本因提交过快或无法伪造签名而被过滤
- **PoW 工作量证明**：后端下发随机种子与难度，客户端需在本地计算满足 SHA-256 前导零条件的 nonce 才能通过，批量脚本成本被抬高
- **安全设计**：验证失败时返回与正常登录失败相同的错误信息，不暴露检测机制；所有拦截事件写入审计日志

## 功能模块

### 已实现模块
1. **仪表盘 (Dashboard)**: 数据概览与快捷操作入口。
2. **服务器管理 (Server Management)**: 资产列表、分页搜索、详情查阅与编辑、Excel 导出。
3. **更新日志 (Changelog)**: 记录系统变更，支持富文本录入与完成状态流转。
4. **任务管理 (Maintenance)**: 巡检、备份等运维任务的生命周期管理。
5. **工单系统 (Tickets)**: 故障跟进与流程流转。
6. **客户管理 (Customer)**: 维保单位与关联联系人信息维护。
7. **项目管理 (Project)**: 关联业务项目的基础信息维护。
8. **系统字典 (SysCode)**: 动态配置系统状态值、字典项与区域数据。
9. **权限管理 (Permission)**: 基于角色 (RBAC) 的细粒度访问控制（读 / 写 / 启停独立权限码），支持角色分配与权限树管理。
10. **版本日志 (Version Log)**: 系统版本变更记录维护。
11. **审计日志 (Audit Log)**: 操作行为审计留痕与查询。
12. **安全运维 (Security)**: 密钥轮转等开发期/运维期安全操作。

> 注：`统计分析 (Stats)` 与 `实验室 (Labs)` 已具备独立页面入口，仍在迭代完善中，尚未列为正式交付模块。

## 技术栈

### 前端
```
├── Next.js 15.1          # 核心框架（静态导出）
├── React 19.0            # UI 引擎
├── MUI 5.15              # 组件库（含 X DatePicker / TreeView）
├── TailwindCSS 4.0       # 样式工具
├── TanStack Query 5.x    # 异步状态管理与缓存
├── TanStack Virtual 3.x  # 大列表虚拟滚动
├── Tiptap 3.18           # 富文本引擎
├── Framer Motion 11.x    # 动画引擎
├── DOMPurify 3.x         # HTML 清洗（XSS 防御）
├── CryptoJS 4.x          # SHA-256（PoW 工作量证明）
├── react-to-print 3.x    # 打印模板输出
├── react-hook-form 7.x   # 表单状态管理
├── dayjs 1.x             # 日期处理
└── TypeScript 5.7        # 开发语言
```

### 后端
```
├── Go 1.25               # 编程语言
├── GoFrame v2.10.x       # 核心框架（ORM / CLI / 服务管理）
├── Excelize v2.10.x      # Excel 处理
├── JWT v5                # 安全认证（Access/Refresh 双密钥）
├── Bluemonday v1.0       # 富文本 XSS 防御
├── golang.org/x/crypto   # 密码哈希 / AES-GCM 加密
├── kardianos/service     # 系统服务注册与管理
└── MySQL 8.0             # 数据存储
```

## 项目结构

```
opsboard-web/
├── api/                       # HTTP 接口请求/响应结构定义（按模块分组，含 g.Meta 路由声明）
├── internal/
│   ├── cmd/                   # CLI 入口：前台启动 / --silent / --stop / 服务注册卸载
│   ├── router/                # 路由注册与中间件装配
│   ├── controller/            # 请求分发与入参解析
│   ├── service/               # 业务接口契约（含 middleware：鉴权 / 加解密 / 错误处理）
│   ├── logic/                 # 业务逻辑具体实现（auth / server / ticket / excel ...）
│   ├── middleware/            # 通用中间件（安全头 / 限流 / 权限 / 操作日志；CSRF 已实现但当前停用）
│   ├── dao/                   # 数据库访问对象（含 auto 内部生成层）
│   ├── model/                 # 实体定义 (entity / do)
│   ├── response/              # 统一响应封装
│   └── codes/                 # 业务错误码与错误处理
├── utility/                   # 通用工具（JWT / 加解密 / 校验 / Challenge 验证）
├── scripts/
│   ├── build/                 # 跨平台构建脚本 (sh / ps1，按 linux / macos / windows)
│   ├── sql/                   # 库表结构与初始数据
│   └── tools/                 # 运维小工具（如安全密钥生成 security_tool.go）
├── web/                       # 前端项目 (Next.js + TypeScript)
├── manifest/config/           # 后端运行配置模板 (example.config.yaml)
└── main.go                    # 后端启动主函数
```

## 快速开始

### 环境依赖
- **Node.js**: 18.x +
- **Go**: 1.25 +
- **MySQL**: 8.0 +

### 开发与构建

1. **环境准备**:
   ```bash
   git clone <repository_url>
   cd opsboard-web
   ```

2. **数据库初始化**:
   ```bash
   # 按顺序执行：
   # 1) schema.sql      建表 + 超级管理员 + RBAC 角色/权限主数据
   # 2) regions.sql     全国行政区划数据（省级/地级/区县）
   # 3) test_data.sql   （可选）仅追加只读演示账号与业务演示数据，依赖 schema
   ```
   即依次导入 `scripts/sql/` 下的 `schema.sql`、`regions.sql`（`test_data.sql` 可选）。

3. **配置文件准备**:
   ```bash
   cp manifest/config/example.config.yaml manifest/config/config.yaml
   ```
   然后按本地环境修改数据库连接、JWT 密钥与安全配置。

4. **前端启动**:
   ```bash
   cd web
   npm i && npm run dev
   ```

5. **后端启动**:
   ```bash
   # 根目录下
   go run main.go
   ```

6. **测试与检查**:
   ```bash
   # 前端
   cd web
   npm test
   npm run lint
   ```

7. **生产构建**:
   按宿主系统选择脚本（示例）：
   - macOS 交叉编译 Linux amd64：`./scripts/build/macos/build_amd64_linux.sh`
   - Linux 本机构建 Linux amd64：`./scripts/build/linux/build_amd64_linux.sh`
   - Windows 构建 Windows 10 amd64：`./scripts/build/windows/build_amd64_windows10.ps1`

   构建完成后，产物位于 `release/`：
   - `release/bin/`：后端可执行文件
   - `release/resource/`：前端静态站点
   - `release/manifest/config/`：运行配置
   - `release/logs/`：日志目录

### 运行参数

构建产物 `opsboard`（或 `opsboard.exe`）支持以下参数：

| 参数 | 说明 | 平台 |
|------|------|------|
| _(无参数)_ | 默认前台启动 HTTP 服务 | 全部 |
| `--silent` | 静默运行：后台守护进程方式，启动后立即释放终端，控制台不再占用输入；日志仍写入文件 | 全部 |
| `--stop` | 停止当前运行实例（基于 PID 文件） | 全部 |
| `--install-service` | 注册为系统服务 | Windows / Linux |
| `--uninstall-service` | 卸载系统服务 | Windows / Linux |
| `--help` | 显示帮助信息 | 全部 |

> **macOS 注意**：macOS 不提供服务注册/卸载功能。在 macOS 上使用 `--install-service` 或 `--uninstall-service` 会返回明确错误提示（退出码 2）。

**退出码约定**：

| 退出码 | 含义 |
|--------|------|
| 0 | 成功 |
| 1 | 参数错误 |
| 2 | 当前平台不支持所请求的操作 |
| 3 | 操作失败 |

## 设计特色

### Material Design 3 设计原则
- **光影层次**: 通过阴影变化区分UI元素层级
- **动态高程**: 交互元素的状态反馈
- **有意义动画**: 引导用户注意力的过渡效果
- **语义化色彩**: 一致的视觉语言系统

### 用户体验优化
- **响应式布局**: 适配各种设备屏幕，提供移动端专属视图
- **静态导出**: 生产环境使用 Next.js `output: 'export'`，由后端统一托管静态资源
- **加载状态**: 优雅的加载动画和骨架屏
- **错误处理**: 友好的错误提示和恢复机制
- **无障碍访问**: 支持键盘导航和屏幕阅读器
- **无感刷新**: 列表页与详情页切换采用 Query Params 驱动，避免页面重载

## 开发规范

### 代码规范
- **TypeScript**：严格类型检查，禁止使用 `any`（`no-explicit-any: error`）；API 适配层使用明确接口定义
- **组件设计**：遵循单一职责原则；客户端交互组件标记 `'use client'`
- **命名约定**：使用语义化的变量和函数名；文件名与组件名保持一致
- **代码格式**：使用 ESLint（`no-explicit-any:error` + `next/core-web-vitals`）统一代码风格
- **颜色规范**：业务组件一律通过 `theme.palette.*` 引用颜色，禁止硬编码 hex/rgb 值（打印模板和 Canvas 绘制除外）

### Git提交规范
- **feat**: 新功能
- **fix**: 修复Bug
- **docs**: 文档更新
- **style**: 代码格式调整
- **refactor**: 代码重构
- **test**: 测试相关
- **chore**: 构建过程或辅助工具的变动

## 贡献指南

我们欢迎任何形式的贡献！在提交 Pull Request 之前，请确保：

1. Fork 本项目
2. 创建您的特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交您的更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启一个 Pull Request

## 许可证

本项目 `不知道用什么` 许可证。

## 联系方式

项目维护者: `jianghe`

如有任何问题或建议，请通过以下方式联系我们：
- 提交 Issue
- 漂流瓶

## 致谢
### [Gemini](https://deepmind.google/models/gemini/)
特别感谢 `Gemini 模型` 对于本项目的贡献。  
本项目是人机协作的一次深度探索，旨在验证现代大语言模型在软件工程领域的巨大潜力`(主要还是因为我完全不会写代码)`。  
整个项目的代码库，从最初的架构设计、组件实现，到后期的复杂逻辑重构、错误处理机制的建立、自动化测试的集成。  
Gemini 不仅是代码的生产者，更是整个开发过程中的设计伙伴和问题解决者，其强大的代码理解、生成和迭代能力驱动了本项目的实现。

### [Clarrycy](https://x.com/Clarrycy)
感谢 `Clarrycy` 同学在 AI 使用技巧方面的无私分享。  
正是他所倡导的、与 AI 进行结构化、上下文感知和迭代式沟通的理念，极大地提升了本项目与大语言模型协作的效率和产出质量。  
他所分享的工作流和思维方式，是将一个模糊的想法转化为精确、高质量代码的关键桥梁。  

### Reed Zhen
感谢 `Reed Zhen` 同学在高级 Prompt 工程方面的无私分享。  
他所提供的高级 Prompt 方案，帮助我在代码变得复杂后仍能保持代码的质量和可维护性。  
这使得本项目的开发过程更加高效，同时也为未来的维护和扩展提供了坚实的基础。
