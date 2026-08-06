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

## 进行中

- 跨平台构建脚本的 Windows PowerShell 版本：已为 5 个 `.ps1` 文件补充 UTF-8 BOM 头，修复 Windows PowerShell 5.1 下中文乱码导致的「语句块缺少右 }」解析错误；语法已通过 AST 校验。
- 安全锁定（会话超时）功能修复：加固前存在「刷新绕过锁定」「锁定后 API 仍可静默续命」「后台标签页切回延迟锁定」等问题，已修复并通过前后端编译 / lint / go vet 验证。

## 待办 / 阻塞

- 待确认：Windows 版各构建脚本的完整端到端构建（npm build + go build）尚未在真实 release 流程中回归验证。
- 待确认：其他平台（linux / macos）shell 脚本的端到端可运行性。
- 数据脚本 `scripts/sql/`（schema、regions、test_data、version_test_data）与后端模型的同步完整性待回归。
- 待确认（上线前按后端已标注 TODO 处理）：refresh token 与 access token 共用 `jwt.secret`，需配置独立 `jwt.refresh_secret` 加固。

## 最近验证

- 2026-08-06：`scripts/build/windows/*.ps1` 共 5 个脚本，在 Windows PowerShell 5.1 下用 AST Parser 解析全部通过，无语法错误；修复项为 UTF-8 BOM。
- 2026-08-06：安全锁定修复验证。后端 `go build ./...` 与 `go vet ./...`、前端 `tsc --noEmit` 与 `next lint --dir src` 全部通过。新增 `POST /api/auth/reauth` 会话续接接口（controller/logic/router/api），前端 `web/src` 下 AuthContext、SessionExpiredOverlay、api/client.ts、api/auth.ts 完成加固。注：续接联调用例（真实 reauth + 密码验证流程）尚未在运行中的前后端环境端到端回归，标待确认。
- 2026-08-06：Linux 与 Windows 服务名区分。原 service.go 共享常量拆分为平台文件：service_linux.go 定义 `opsboard-web`，service_windows.go 保持 `OpsBoardService`，service.go 移除共享常量。linux / windows / darwin 三平台 `go build` 与 `go vet` 全部通过。

## 规范说明

- 变更规律：本文件遵循项目 AGENTS.md，完成开发 / 修复 / 文档补齐或重要调研后同步。
