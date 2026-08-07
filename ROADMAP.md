# ROADMAP —— OpsBoard 运维看板

> 本文件记录项目真实进度。已完成项必须经过实现并验证；未确认信息标「待确认」，不猜测。

## 当前阶段

后端核心 + 前端核心功能开发中，多平台构建脚本可用（Windows 版已修复编码问题）。

## 项目结构概览

- 后端：Go + GoFrame（gogf/v2），MySQL，入口 [main.go](main.go)
- 前端：Next.js（Vite 构建），位于 `web/`
- 构建脚本：`scripts/build/` 下按平台（linux / macos / windows）分类，含 shell 与 PowerShell 版本

## 已完成

- 后端分层架构：controller → service → logic → dao → model，含 auth / ticket / customer / server / project / maintenance / audit / permission / sys_code / version_log / changelog / dashboard 等模块。
- 安全相关：JWT 授权、密码加密、CSRF、限流、操作日志、权限校验中间件，及对应测试。
- 前端核心页面：登录、仪表盘、工单、客户、服务器、项目、维保、变更日志、设置（用户 / 权限 / 系统代码 / 版本日志 / 审计日志）等，含响应式详情视图与移动端布局。
- 前端测试：jest 单测覆盖 API client、部分业务 hook 与工单模板组件。
- 后端测试：codes、response、jwt、validate、以及 maintenance / server / user 事务相关测试。
- 构建脚本骨架：`scripts/build/` 下覆盖 linux / macos / windows 三平台、arm64 与 amd64 架构共 10 个脚本（5 个 shell + 5 个 PowerShell）。
- 构建脚本配置处理：全部构建脚本不再把项目内 `manifest/config/` 下的配置文件复制进发布产物，仅负责创建 `release/manifest/config` 目录，配置文件由部署侧发布后手动放入；避免把本地环境配置带入构建产物。

## 进行中

- 跨平台构建脚本的 Windows PowerShell 版本：已为 5 个 `.ps1` 文件补充 UTF-8 BOM 头，修复 Windows PowerShell 5.1 下中文乱码导致的「语句块缺少右 }」解析错误；语法已通过 AST 校验。
- 安全锁定（会话超时）功能修复：加固前存在「刷新绕过锁定」「锁定后 API 仍可静默续命」「后台标签页切回延迟锁定」「F12 删除 Overlay DOM 绕过锁定」等问题，已修复并通过前后端编译 / lint / go vet 验证。锁定界面（SessionExpiredOverlay）进一步对齐项目规范：错误解析与登录页一致（优先取 err.data 展示后端 WithDetail 具体原因），样式移除硬编码 boxShadow / 50px 圆角 / 装饰性英文 banner，复用 theme 默认值；状态码不新增（reauth 场景失败原因有限，Unauthorized + WithDetail 已覆盖）。锁定渲染改为卸载整个应用树（`isSessionExpired ? <Overlay/> : children`），删除 Overlay DOM 后仅剩空白页，无任何可交互 UI；服务端 access token 过期（401）作为最终安全边界。
- refreshToken 可吊销机制（session_version 方案）：数据库 users 表新增 `session_version` 字段（INT NOT NULL DEFAULT 0），通过 GoFrame CLI 重新映射 entity/dao/do。`GenerateRefreshToken` 增加 sessionVersion 参数，写入 `sv` claim；登录/Reauth 成功后递增 session_version 使旧 refresh token 失效；refresh/reauth 接口校验 token 中 `sv` 与用户当前版本是否一致。新增 `POST /api/auth/lock` 接口（幂等），前端 triggerSessionTimeout 超时锁定时调用，服务端递增 session_version，彻底阻断有 Console 权限的攻击者使用旧 refresh token 续命。已通过 go build / go vet / JWT 单测 / tsc / eslint 验证。

## 待办 / 阻塞

- 待确认：Windows 版各构建脚本的完整端到端构建（npm build + go build）尚未在真实 release 流程中回归验证。
- 待确认：其他平台（linux / macos）shell 脚本的端到端可运行性。
- 数据脚本 `scripts/sql/`（schema、regions、test_data、version_test_data）与后端模型的同步完整性待回归。
- 待确认（上线前按后端已标注 TODO 处理）：refresh token 与 access token 共用 `jwt.secret`，需配置独立 `jwt.refresh_secret` 加固。

## 最近验证

- 2026-08-07：构建脚本配置处理改动。全部 5 个 `.ps1` 移除配置复制逻辑后，用 PowerShell AST Parser 重新校验通过；因编辑工具重写丢失 UTF-8 BOM，已为 5 个 `.ps1` 全部补回 UTF-8 BOM（`EF BB BF`）规避 PS 5.1 中文乱码解析报错。5 个 `.sh` 由于当前环境无 bash，仅人工核验语法结构（仅删除了自闭合的 `if/elif/else/fi` 块，替换为两条 `echo`），未做 `bash -n` 校验。
- 2026-08-06：`scripts/build/windows/*.ps1` 共 5 个脚本，在 Windows PowerShell 5.1 下用 AST Parser 解析全部通过，无语法错误；修复项为 UTF-8 BOM。
- 2026-08-06：安全锁定修复验证。后端 `go build ./...` 与 `go vet ./...`、前端 `tsc --noEmit` 与 `next lint --dir src` 全部通过。新增 `POST /api/auth/reauth` 会话续接接口（controller/logic/router/api），前端 `web/src` 下 AuthContext、SessionExpiredOverlay、api/client.ts、api/auth.ts 完成加固。注：续接联调用例（真实 reauth + 密码验证流程）尚未在运行中的前后端环境端到端回归，标待确认。
- 2026-08-06：Linux 与 Windows 服务名区分。原 service.go 共享常量拆分为平台文件：service_linux.go 定义 `opsboard-web`，service_windows.go 保持 `OpsBoardService`，service.go 移除共享常量。linux / windows / darwin 三平台 `go build` 与 `go vet` 全部通过。
- 2026-08-06：README 自述文档按代码实际修订。修正定位（去掉 Design Prototype）、后端分层与项目结构图（补齐 router/middleware/response/codes/utility）、登录反自动化（补充 PoW 工作量证明、修正 Challenge 阈值为 300ms、补充 RSA 公钥交换与刷新令牌吊销）、扩充功能模块清单（项目/版本日志/审计日志/安全运维）。纯文档任务，未改动代码。

## 规范说明

- 变更规律：本文件遵循项目 AGENTS.md，完成开发 / 修复 / 文档补齐或重要调研后同步。
