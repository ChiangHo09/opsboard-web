# CLAUDE.md — web/ 项目速查（面向 AI 协作）

## 项目定位

opsboard 管理前端，从 `react-web/`（React 19 + Next.js 15 + MUI）整体迁移至 Angular 21 + Clarity v18。react-web 是行为/视觉参照，Go 后端（仓库根 `api/*/v1/*.go`）是 API 契约事实标准。

## 命令

```bash
npx ng build                # 构建
npx ng serve --proxy-config proxy.conf.json   # 开发（代理 /api → localhost:8080）
npx ng test                 # Vitest 单测
npx ng test --coverage      # 覆盖率
npx ng lint                 # ESLint
npm run lint:scss           # Stylelint
npm run format:check        # Prettier
node scripts/selfcheck.mjs  # 迁移文档自检
```

## 硬约束（编号见 MIGRATION_PLAN.md 第 5 章）

- CONS-01 禁 `any`；CONS-02 生产禁 `console.*`（eslint no-console，warn/error 放行）；CONS-03 文件 kebab-case；CONS-04 组件 `.component.ts`；CONS-05 服务 `.service.ts`；CONS-06 每组件/服务配 `.spec.ts`
- COMP-03 standalone；COMP-04 OnPush；COMP-05 `input()` signal 输入
- STYLE-01~05 禁硬编码颜色/字号/魔法断点，只消费 Clarity token；`@media` 只进 `styles/_responsive.scss`
- ARCH-01/02 分层方向 features → shared → core；ARCH-03 signals 优先；ARCH-04 拦截器统一处理 token/错误；ARCH-05 函数式守卫
- TEST-01 行覆盖 ≥70%；TEST-02 守卫/权限/校验/拦截器 ≥90%

## 关键契约（违反即回归，禁止“顺手优化”）

1. token 存 sessionStorage（accessToken/refreshToken/permissions/sessionLocked），多标签页隔离（M7）
2. 401 → `POST /auth/refresh` 单飞（并发只发一次）→ 重放原请求；刷新失败清 storage 跳 `/login`
3. `/auth/login`、`/auth/challenge` 请求不注入 Bearer、不触发刷新
4. 权限通配符只认 `*:*`；权限字符串与 react-web `constants/permissions.ts` 逐字一致（`menu:*` / `settings:*` / `version_log:*`）
5. GoNullTime：时间字段可能是 `{Time, Valid}` 序列化结果/空串/`0001-01-01`，显示统一走 goNullTime 逻辑，格式 `YYYY/MM/DD`
6. 所有 HTML 注入点必须过 DOMPurify（sanitizeHtml 管道），禁用 `bypassSecurityTrustHtml` 裸穿
7. 乐观锁：保存成功后用响应数据（含 version）覆盖列表缓存与表单
8. 错误码分流：409000 乐观锁 warning；20000~~99999 业务 warning；10000~~19999 系统 error
9. 会话锁定：`POST /auth/lock`（幂等）+ `sessionLocked` 标记持久化，锁定时卸载整棵应用树
10. 生产环境不打印 token/凭据到 console（M3/M9）

## 迁移协作

- 任务文档在仓库根 `migr/`（t00~t10），双向对应 `MIGRATION_PLAN.md` 2.x.x 编号；执行纪律见 `migr/README.md`
- 完成任务后回填对应 tNN 文档「状态/证据」，同步 `ROADMAP.md`
- react-web 对应源码仅作参照；发现文档与实际代码不一致时，以实际代码为准并回改文档
