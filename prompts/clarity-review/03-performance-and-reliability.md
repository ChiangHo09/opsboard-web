# 03-性能与可靠性（性能优化 / 安全 / 错误处理与日志）

> **所属**：`00-main` 调度域之一　**维度**：J K P
> **铁律摘要（本域最高优先级）**：
> 4. 禁止安全隐患：XSS、`DomSanitizer` 滥用、硬编码密钥凭证、依赖已知 CVE、订阅泄漏。
> 7. 资源可释放：所有长期订阅 / 定时器必须在销毁时清理。
>
> 本文件可被单独加载独立工作；与主文档冲突时以主文档铁律为准。

---

## J. 性能优化

### J-1 变更检测

- [ ] **`OnPush` 策略**：对纯展示组件（`@Input` 为不可变数据）使用 `ChangeDetectionStrategy.OnPush`，减少检查次数。
- [ ] **zoneless（v18+，v21 常见）**：若使用 `provideZonelessChangeDetection()`，检查是否还残留 Zone.js 依赖的 API（如 `NgZone.run`、`zone.js` 全局补丁）；Signal 驱动渲染时无需手动标记 dirty；OnPush + signal 绑定是 zoneless 下的推荐组合。
- [ ] **`detach` / `reattach`**：长周期或高频场景按需手动控制，避免不必要的全树检查。
- [ ] **不可变输入**：配合 `OnPush` 使用不可变更新，确保引用变化可被检测到。

### J-2 懒加载

- [ ] **路由懒加载**：feature module 通过 `loadChildren` / `loadComponent` 懒加载，避免首屏体积过大。
- [ ] **`@defer` 块（v17+ 优先）**：非关键区域用 `@defer` + `placeholder` / `loading`，配合 `prefetch` / `when` / `on idle` 触发，🚫 不用则说明理由。
- [ ] **按需加载**：重型依赖（图表、编辑器）动态 `import()`，不在主包内同步引入。
- [ ] **tree-shaking**：使用 ESM + secondary entry points（如 Clarity），避免全量导入。

### J-3 列表渲染跟踪（v17+ 新控制流优先）

- [ ] 🔴 **`@for` 必用 `track`**（v17+）：提供稳定 key，减少 DOM 重建与状态错乱。
- [ ] 旧 `*ngFor`（legacy）如仍存在，**必用 `trackBy`** 并提供稳定 `trackByFn`。

**正例**

```html
<!-- ✅ v17+ 新控制流：track 减少 DOM diff -->
@for (item of items; track item.id) {
  <li>{{ item.name }}</li>
} @empty {
  <li>暂无数据</li>
}
```

```ts
// 旧 *ngFor 的等价写法（如需兼容 legacy）
trackById = (_: number, item: Item) => item.id;
```

**反例**

```html
<!-- 🔴 缺 track，列表重渲染时全量重建 DOM -->
@for (item of items) {
  <li>{{ item.name }}</li>
}
```

### J-4 订阅管理（防内存泄漏）

- [ ] **自动销毁**：使用 `takeUntilDestroyed()`（Angular ≥ 16）或 `takeUntil(destroy$)`，🚫 禁止长期订阅无人取消。
- [ ] **`async` 管道 / `signal` 管道**：模板订阅优先用 `async` 管道（Angular 自动取消）；v19+ 可用 `@let` + signal 派生简化模板。
- [ ] **避免手动 `subscribe`**：能转 Observable 链就用操作符组合。

**正例**

```ts
// ✅ takeUntilDestroyed 自动取消
this.user$.pipe(takeUntilDestroyed()).subscribe(u => this.user = u);
```

**反例**

```ts
// 🔴 组件销毁后订阅仍存活 → 内存泄漏 + 报错
this.service.getData().subscribe(data => this.data = data);
```

### J-5 大对象 / 列表渲染

- [ ] **虚拟滚动**：长列表用 `@angular/cdk/scrolling` 的 `*cdkVirtualFor`。
- [ ] **分页 / 无限滚动**：服务端分页或按需加载，避免一次渲染万级节点。
- [ ] **高频事件优化**：`runOutsideAngular`、`debounceTime`、`throttleTime` 处理 scroll / resize / input。
- [ ] **Core Web Vitals**：关注 LCP / INP / CLS，避免阻塞渲染与布局抖动。

---

## K. 安全性

### K-1 XSS 防护

- [ ] 🚫 **避免 `innerHTML`**：优先用插值 `{{ }}`（自动转义）。
- [ ] 🚫 **慎用 `bypassSecurityTrust*`**：必须来自**可信源**，并加注释说明可信边界；禁止对用户输入放行。
- [ ] **SafeUrl / SafeHtml**：仅用于真正需要，且经消毒（DOMPurify 等）后赋值。

**正例**

```ts
// ✅ 插值自动转义
<div>{{ userContent }}</div>
```

**反例**

```ts
// 🔴 直接绑定 innerHTML，用户输入可致 XSS
<div [innerHTML]="userContent"></div>
```

### K-2 CSRF / XSSI

- [ ] **HTTP 拦截器**：统一注入 CSRF Token / `Authorization`；后端配合 SameSite Cookie。
- [ ] **Token 处理**：Access Token 优先 httpOnly Cookie；localStorage 存 token 需评估 XSS 风险；🚫 不把 token 暴露在 URL / 日志。
- [ ] **JSON 前缀防护（XSSI）**：老式 API 加 `)]}',\n` 前缀，拦截器统一剥离。

### K-3 敏感信息

- [ ] 🚫 **禁止硬编码密钥 / 凭证**：API Key、Secret、数据库口令不得出现在源码 / 仓库历史。
- [ ] **环境变量**：用 `environment.ts` / `.env`（构建期注入），生产值走 CI Secret。
- [ ] **日志脱敏**：🚫 不打 token / 密码 / 身份证等敏感字段。

**正例**

```ts
// ✅ 从环境变量读取
apiKey = environment.apiKey; // 构建期注入，不入仓
```

**反例**

```ts
// 🔴 硬编码密钥
const apiKey = 'sk-1234567890abcdef'; // 泄露风险
```

### K-3.5 Token 存储与会话安全

- [ ] **Token 存储方案审计**：核对 token 存储位置——access token 是否在 `sessionStorage`/`localStorage`、refresh token 是否在 httpOnly Cookie。评估 `localStorage` 持久化可能被 XSS 读取的风险。
- [ ] **更安全方案评估**：access token 内存存储 + refresh token httpOnly cookie 是否已实现或可行。
- [ ] **登出清理**：登出时是否彻底清理所有存储的 token、权限数据、缓存状态。

### K-3.6 权限前端控制

- [ ] **权限组件仅为 UX 层**：前端权限控制仅是 UX 层，不得作为唯一安全边界（后端 RBAC 才是权威）。
- [ ] **路由守卫**：未授权用户访问受保护路由时必须重定向到登录页或 403 页，不得泄漏受保护组件的任何内容。
- [ ] **权限后门检测**：核对权限服务中的 `hasPermission` 逻辑，确认是否存在万能权限后门。

### K-3.7 CSRF 与通信安全

- [ ] **CSRF Token 注入**：HTTP 拦截器是否统一注入 CSRF Token；后端配合 SameSite Cookie。
- [ ] **Token 刷新安全**：Refresh Token 使用一次后是否吊销（旋转或版本递增），防止重放。
- [ ] **XSSI 防护**：老式 API 响应是否加 `)]}'\n` 前缀，拦截器统一剥离。

### K-4 依赖漏洞

- [ ] **定期审计**：`npm audit` / `npm audit fix`；CI 阻断高危 CVE。
- [ ] **锁定版本**：`package-lock.json` 提交入库；及时升级 Clarity / Angular 等核心依赖。
- [ ] **已知 CVE**：出现高危漏洞立即升级或加临时缓解；🚫 忽略 `audit` 警告合入主干。

### K-5 其他安全项

- [ ] **不安全绑定**：🚫 `javascript:` / `data:` URI 绑定到 `href` / `src`。
- [ ] **CSP**：部署内容安全策略，限制 inline script / 外部源。
- [ ] **模板表达式**：🚫 在模板里调用危险函数或产生副作用。

---

## P. 错误处理与日志

### P-1 全局错误捕获

- [ ] **`ErrorHandler`**：自定义全局错误处理器，捕获未处理异常，上报监控（Sentry / ELK）。
- [ ] **HTTP 拦截器**：统一处理 `4xx` / `5xx`，区分业务错误与网络错误，弹出友好提示。
- [ ] **RxJS 错误算子**：`catchError` / `retry` / `finalize` 在流内妥善处理。

### P-2 友好提示

- [ ] **用户可见反馈**：错误以用户语言展示，🚫 不暴露堆栈 / 内部路径给前端用户。
- [ ] **降级体验**：关键功能出错有兜底（重试、缓存、空态），防止整页白屏。

### P-3 日志规范

- [ ] **Logger Service**：封装日志，统一格式 / 上下文 / 上报。
- [ ] **生产级别控制**：生产环境关闭 `debug` / `trace`，只留 `warn` / `error`。
- [ ] **敏感信息**：日志不打 token / 密码 / 个人信息。
- [ ] **错误边界**：顶层捕获 + 区域降级，避免单点崩溃扩散。

**正例**

```ts
// ✅ 全局错误处理 + 上报
@Injectable()
export class AppErrorHandler implements ErrorHandler {
  handleError(err: unknown): void {
    // 脱敏后上报
    monitoring.captureException(err);
    console.error('[Global]', err);
  }
}
```

---

## 扫描信号（自动化优先）

| 信号 | 模式（示意） |
|---|---|
| XSS 风险 | `innerHTML`、`bypassSecurityTrust` |
| 订阅泄漏 | `subscribe(` 未接 `takeUntil` / `takeUntilDestroyed` / `async` |
| Zone 依赖残留（zoneless 下） | `NgZone.run`、`zone.js` 全局补丁使用 |
| 缺 track / trackBy | `@for` 无 `track`、`*ngFor` 无 `trackBy` |
| 硬编码密钥 | `(api[_-]?key\|secret\|password\|token)\s*[:=]\s*['"][^'"]+` |
| 敏感入日志 | `console\.log.*(token\|password\|secret)` |
| 依赖漏洞 | `npm audit` 输出 HIGH / CRITICAL |
| Token 存储风险 | `localStorage\|sessionStorage` 存 token/secret |
| 权限后门 | `isAdmin\|superadmin\|manageAll` 在 hasPermission |

---

## 参考资料

- **性能**：Angular Change Detection、`OnPush`、`*ngFor` `trackBy`、`cdk-virtual-scroll`、Core Web Vitals
- **安全**：[OWASP XSS](https://owasp.org/www-community/attacks/xss/)、CSRF、Secrets Management、CVE / `npm audit`、`DomSanitizer`、CSP
- **错误**：Angular `ErrorHandler`、HTTP Interceptor、RxJS `catchError` / `retry`

官方文档与本文件冲突时**以官方为准**。
