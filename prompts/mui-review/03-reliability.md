# 03-性能与可靠性（Next.js 性能 / 安全 / 错误处理与日志）

> **所属**：`00-main` 调度域之一　**维度**：J K P
> **铁律摘要（本域最高优先级）**：遵循主文档铁律 #4（安全）、#5（副作用可追踪）。本文件可被单独加载独立工作；与主文档冲突时以主文档为准。

---

## J. 性能优化（Next.js + MUI）

- [ ] **渲染策略得当**：按路由选择 RSC（默认）/ SSR（`dynamic` + `ssr:true`）/ SSG / ISR；非交互区块保持为 Server Component，**避免为用 MUI 而把整页标 `'use client'`**。
- [ ] **客户端组件最小化**：交互边界下沉到叶子组件，父级尽量 RSC；减少客户端 JS 体积（MUI/Emotion 运行时仅随客户端组件打包）。
- [ ] **代码分割 / 懒加载**：重型组件用 `next/dynamic`（如 Dialog、富文本、图表）；路由按 segment 自动拆分；避免首屏体积过大。
- [ ] **`key` / `trackBy`**：列表渲染稳定 `key`（用唯一 id，🔴 禁止数组下标作 key）；MUI `Autocomplete`/`List` 等数据列表同理。
- [ ] **订阅/定时器清理**：`useEffect` 返回的清理函数须取消监听、`clearInterval`、abort fetch（`AbortController`）；🔴 禁止遗忘清理导致内存泄漏。
- [ ] **大列表渲染**：虚拟滚动（`react-window` / `@tanstack/react-virtual`）、分页、按需加载；MUI DataGrid 用服务端分页/行虚拟化。
- [ ] **Memoization 适度**：`React.memo`、`useMemo`、`useCallback` 用于确有性能瓶颈的昂贵计算/引用稳定场景；🔴 禁止无脑包裹。
- [ ] **图片 / 字体优化**：`next/image`（尺寸、格式、lazy）、`next/font`（自托管、swap）、避免布局偏移（CLS）。
- [ ] **数据获取**：RSC 并行 `fetch`、缓存/再验证（`revalidate`、`tags`）；避免客户端 `useEffect` 瀑布请求；TanStack Query 的 `staleTime` / 预取。
- [ ] **MUI 专属**：`sx` 性能（v9 已优化，重度使用仍建议提取 `styled`）；避免运行时频繁重建 `createTheme`（模块级单例）；`AppRouterCacheProvider` 正确配置避免 FOUC / hydration 警告。
- [ ] **Core Web Vitals**：LCP / INP / CLS 达标；避免阻塞脚本、巨型同步布局。

---

## K. 安全性

- [ ] 🚫 **XSS**：禁止 `dangerouslySetInnerHTML`（须可信源 + 注释 + 消毒）；MUI `Tooltip`/`Popper` 内容走正规 props；🔴 禁止把用户输入拼进 `href="javascript:"` / `data:`。
- [ ] 🚫 **`dangerouslySetInnerHTML` / `DOMPurify`**：确需渲染 HTML 时必须用 DOMPurify 等消毒并标注可信来源。
- [ ] **CSRF / XSSI**：同源 API 携带凭据策略正确；`fetch` 默认 `credentials`；Token 刷新与存储安全。
- [ ] 🚫 **敏感信息硬编码**：🔴 禁止在仓库 / 前端代码硬编码 API Key、Secret、私钥；`NEXT_PUBLIC_*` **仅用于可公开的运行时变量**（会被打入客户端包），🔴 禁止放机密；服务端密钥用 `.env.local`（不上传、不在客户端 import）。
- [ ] **环境变量分层**：`NEXT_PUBLIC_*`（公开、客户端）vs 无前缀（仅服务端）；审查 `.env*` 是否误提交、`next.config` 是否泄漏。

### K-3.5 Token 存储与会话安全

- [ ] **Token 存储方案审计**：核对 token 存储位置——access token 是否在 `sessionStorage`、refresh token 是否在 `sessionStorage`。评估 `sessionStorage` 不能跨标签页共享的问题（多标签登录态不一致）和 `localStorage` 持久化可能被 XSS 读取的风险。
- [ ] **更安全方案评估**：access token 内存存储 + refresh token httpOnly cookie 是否可行（需评估 CORS cookie 与静态导出架构的兼容性）。
- [ ] **登出清理**：登出时是否彻底清理——`sessionStorage.clear()` + `localStorage` 指定 key 清理 + `queryClient.clear()` + `clearApiState()`。
- [ ] **会话锁定**：`sessionLocked` 标记在 `sessionStorage`，刷新后恢复锁定态——确认无法被 DevTools 删除绕过。

### K-3.6 权限前端控制

- [ ] **权限组件仅为 UX 层**：前端权限控制（PermissionGate / ProtectedRoute）仅是 UX 层，不得作为唯一安全边界（后端 RBAC 才是权威）。
- [ ] **路由守卫**：未授权用户访问受保护路由时必须重定向到登录页或 403 页，不得泄漏受保护组件的任何内容（即使是 loading 态）。
- [ ] **权限后门检测**：核对 AuthContext 中的 `hasPermission` 逻辑，确认是否存在 `system:manage` 后门或其他万能权限。

### K-3.7 加密与通信安全

- [ ] **RSA + AES 加密流程**：核对 API 加密模块——RSA 公钥是否缓存（缓存是否有时效）、AES 密钥是否每次请求随机生成、加密失败是否降级为明文（评估降级是否可被中间人利用）。
- [ ] **CSRF**：纯 JWT Header 认证天然免疫 CSRF，但需确认没有意外用 Cookie 传 token。
- [ ] **CORS**：后端 `AllowCredentials` 为 false，前端不得启用 `credentials: 'include'`。
- [ ] **依赖漏洞**：`npm audit` / `pnpm audit` / `yarn audit` 无高危 CVE；MUI / Emotion / Next 版本及时更新，无已知漏洞。
- [ ] **CSP / 安全头**：`next.config` 的 `headers`（CSP、HSTS、X-Frame-Options、Referrer-Policy）；CSP 与 Emotion 的 `unsafe-inline` 样式兼容处理。
- [ ] **认证态**：Token 存储优先 httpOnly Cookie（服务端可读、防 XSS）；避免 localStorage 存敏感 token；中间件（`middleware.ts`）做路由保护。
- [ ] **open redirect / prototype pollution / zip slip**：依赖与自定义逻辑规避常见 Web 漏洞。

---

## P. 错误处理与日志

- [ ] **全局错误捕获**：
  - App Router：`error.tsx`（客户端 React 错误边界）、`global-error.tsx`（根布局错误）、`not-found.tsx`、`loading.tsx`；
  - `app/api/**/route.ts` 统一 try/catch + 结构化错误响应；
  - `window.onerror` / `window.addEventListener('unhandledrejection')` 兜底（客户端）。
- [ ] **错误边界**：关键子树用 `error.tsx` 隔离，避免整页白屏；提供 `reset` 重试。
- [ ] **友好提示**：用户可见错误用 MUI `Snackbar` / `Alert` 展示，🔴 禁止暴露堆栈 / 内部信息。
- [ ] **日志规范**：
  - 统一 Logger（封装 `console`，区分 `debug/info/warn/error`）；
  - 🔴 生产环境关闭 `debug`、不打敏感信息（PII、token、请求体）；
  - 接入错误监控（Sentry / Bugsnag / ELK）；附带 requestId / userId（脱敏）。
- [ ] **错误分类**：业务错误（可恢复、友好提示）vs 系统错误（上报 + 降级）；区分 `ErrorBoundary` 与异步错误。
- [ ] **数据获取容错**：`fetch` 超时 / 重试 / 降级数据；Suspense + `error.tsx` 协同。

---

## 扫描信号（自动化优先）

| 信号 | 模式（示意） | 对应规则 |
|---|---|---|
| XSS 风险 | `dangerouslySetInnerHTML`、`.innerHTML` | K |
| 硬编码密钥 | `(api[_-]?key\|secret\|token\|password)\s*[:=]\s*['"][^'"]+` 于前端代码 | K（🔴 BLOCKER） |
| `NEXT_PUBLIC_` 疑似机密 | `NEXT_PUBLIC_(SECRET\|PRIVATE\|DB_)` | K |
| 订阅泄漏 | `addEventListener`/`setInterval`/`subscribe` 在 useEffect 无返回清理 | J |
| 缺 `key` | 数组 `.map(` 无 `key=` | J |
| `any` | `as any` | 02-I |
| 敏感文件提交 | `.env.local`、`.env.production` 在仓库（需结合 .gitignore 复核） | K |
| `console.log` 残留 | `console\.(log\|debug)`（生产代码） | P |
| Token 存储风险 | `sessionStorage\|localStorage` 存 token/secret | K-3.5 |
| 加密降级 | RSA/AES 加密失败 fallback 明文 | K-3.7 |
| 权限后门 | `system:manage\|admin\|superadmin` 在 hasPermission | K-3.6 |

---

## 参考资料

- **性能**：Next.js App Router 渲染策略、`next/dynamic`、`next/image`、`next/font`、Core Web Vitals、`React.memo`/`useMemo`/`useCallback`、虚拟滚动、`AppRouterCacheProvider`、MUI `sx` 性能
- **安全**：OWASP Top 10（XSS / CSRF / Secrets / CVE）、`dangerouslySetInnerHTML`、CSP、`next.config` 安全头、Next.js 环境变量、`httpOnly` Cookie、Auth.js / NextAuth
- **错误**：Next.js `error.tsx` / `global-error.tsx` / `not-found.tsx` / `loading.tsx`、React Error Boundary、Sentry

官方文档与本文件冲突时**以官方为准**。
