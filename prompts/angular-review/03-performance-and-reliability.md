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

- [ ] **现代化 Zoneless 体系（Angular 21+ 核心方向）**：
  - 应用配置应优先采用 `provideZonelessChangeDetection()`；
  - 彻底移除 `zone.js` 依赖及其补丁，检查 `package.json`、`angular.json`（`polyfills` 数组）以及入口文件中是否残留 `import 'zone.js'`；
  - 检查代码库是否残留 Zone.js 专属 API（如 `NgZone.run`、`NgZone.runOutsideAngular`），需平滑迁移至微任务、原生定时器或 Signal 响应模型。
- [ ] **Signal 驱动的细粒度局部更新 + `ChangeDetectionStrategy.OnPush` 组合**：
  - 组件均推荐显式声明 `changeDetection: ChangeDetectionStrategy.OnPush`；
  - 状态与视图绑定优先由 Signal（`signal()`、`computed()`、`input()`）驱动，利用细粒度响应通知机制触发视图局部刷新；
  - 消除手动调用 `ChangeDetectorRef.markForCheck()` 或 `detectChanges()` 的命令式反模式。
- [ ] **`detach` / `reattach`**：极高频数据流或长周期离屏组件按需手动分离变更检测树，避免高频无意义脏检查。
- [ ] **不可变输入**：配合 `OnPush` 使用不可变更新（不可变对象/数组），确保引用变化可被稳定感知与追踪。

### J-2 懒加载与延迟渲染

- [ ] **路由级懒加载**：特性模块 / 页面统一通过 `loadChildren` / `loadComponent` 懒加载，严禁在主路由中同步导入页面组件，控制首屏 bundle 体积。
- [ ] **`@defer` 延迟渲染规范（v17+ 声明式延迟加载）**：
  - **合理配置触发器**：根据组件业务优先级明确配置触发条件，如 `on idle`（浏览器空闲）、`on viewport`（进入视口，如长页面底部图表）、`on interaction`（用户交互点击/聚焦）、`on timer`（延时渲染）或 `when condition`（显式逻辑条件）；
  - **结合预加载策略（`prefetch`）**：关键交互模块应搭配 `prefetch on idle` 或 `prefetch on viewport`，在空闲时提前拉取资源包，缩短用户触发交互时的加载等待时间；
  - **必备 `@placeholder` 与 `@loading`（CLS 控制）**：`@defer` 块必须配置 `@placeholder`（骨架屏/占位容器）与 `@loading`（加载指示态），并指定最小展示时长（如 `@loading (minimum 500ms)`）防止闪烁；占位容器必须保持与最终渲染内容相当的几何尺寸，杜绝 Cumulative Layout Shift (CLS) 布局跳变；
  - **SSR 与 Hydration 兼容性**：在服务端渲染（SSR）与 Client Hydration 环境下，`@defer` 块在服务端默认仅渲染 `@placeholder` 内容，直到客户端满足触发条件后才触发加载与水合；必须确保 `@placeholder` 内容结构稳定，不依赖仅客户端存在的浏览器 API，防止水合不匹配（Hydration Mismatch）。
- [ ] **重型库按需加载**：重型第三方依赖（富文本编辑器、复杂图表库、导出解析工具）一律采用动态 `import()` 异步加载，不得同步打包进主 bundle。
- [ ] **Tree-shaking 与二级入口**：Clarity 与第三方 UI 库必须采用模块化 ESM 二级入口（如 `@clr/angular/button`、`@clr/angular/icon`），禁止全量导入根模块。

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

- [ ] **优先声明式 Signal（规避手动订阅）**：
  - 异步数据获取优先采用 `resource()` / `httpResource()`（Angular 19+ / 21 原生原语）或 `toSignal()`，将异步操作转化为声明式 Signal，框架底层自动管理取消与刷新，无需手动介入生命周期管理；
  - 派生状态优先使用 `computed()`，替代手动在 `subscribe` 回调中赋值。
- [ ] **RxJS 场景严格自动销毁**：
  - 必须使用 RxJS 场景时，优先采用 `takeUntilDestroyed()`；
  - ⚠️ **上下文约束**：`takeUntilDestroyed()` 必须在构造函数或属性初始化注入上下文（Injection Context）中调用；若在 `ngOnInit`、生命周期钩子或异步回调中调用，**必须显式注入并传入 `DestroyRef`**（如 `takeUntilDestroyed(this.destroyRef)`），否则运行时抛出 `NG0203` 异常；
  - 🚫 禁止未管理退订的长期订阅（如无解绑的 WebSocket、`router.events`、定时轮询等）。
- [ ] **模板订阅规范**：模板消费流优先使用 `async` 管道（自动订阅与退订）；v19+ 配合 `@let` 语法与 Signal 派生简化模板。
- [ ] **禁止 `new Promise` 包装 `subscribe`**：将 Observable 转为 Promise 时统一使用 `firstValueFrom`，严禁自建回调包装。

**正例**

```ts
// ✅ 注入上下文内使用 takeUntilDestroyed
@Component({...})
export class UserComponent {
  private userService = inject(UserService);
  user = toSignal(this.userService.user$); // 优先声明式 Signal

  // 或在字段初始化中调用 takeUntilDestroyed
  private userSub = this.userService.user$.pipe(
    takeUntilDestroyed()
  ).subscribe(u => ...);
}

// ✅ 在非注入上下文中显式传递 DestroyRef
@Component({...})
export class OrderComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private orderService = inject(OrderService);

  ngOnInit() {
    this.orderService.pollOrders().pipe(
      takeUntilDestroyed(this.destroyRef) // 显式传递 DestroyRef
    ).subscribe(data => ...);
  }
}
```

**反例**

```ts
// 🔴 组件销毁后订阅仍存活 → 内存泄漏 + 报错
this.service.getData().subscribe(data => this.data = data);

// 🔴 在 ngOnInit 中未传 DestroyRef 调用 takeUntilDestroyed → 运行时抛出 NG0203 错误
ngOnInit() {
  this.service.getData().pipe(takeUntilDestroyed()).subscribe();
}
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

- [ ] **现代函数式 HTTP 拦截器（`HttpInterceptorFn`）**：
  - 推荐采用 Angular 现代化函数式拦截器（`HttpInterceptorFn`，配合 `provideHttpClient(withInterceptors([...]))`），替代传统基于类的 `HTTP_INTERCEPTORS` 多重提供者；
  - 拦截器内统一注入 CSRF Token 与 `Authorization` Bearer 凭据；
  - 后端配合 SameSite Cookie 与跨域安全策略。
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

- [ ] **Token 存储方案审计**：核对 token 存储位置--access token 是否在 `sessionStorage`/`localStorage`、refresh token 是否在 httpOnly Cookie。评估 `localStorage` 持久化可能被 XSS 读取的风险。
- [ ] **更安全方案评估**：access token 内存存储 + refresh token httpOnly cookie 是否已实现或可行。
- [ ] **登出清理**：登出时是否彻底清理所有存储的 token、权限数据、缓存状态。

### K-3.6 权限前端控制

- [ ] **权限组件仅为 UX 层**：前端权限控制仅是 UX 层，不得作为唯一安全边界（后端 RBAC 才是权威）。
- [ ] **路由守卫**：未授权用户访问受保护路由时必须重定向到登录页或 403 页，不得泄漏受保护组件的任何内容。
- [ ] **权限后门检测**：核对权限服务中的 `hasPermission` 逻辑，确认是否存在万能权限后门。

### K-3.7 CSRF 与通信安全

- [ ] **CSRF Token 注入**：基于 `HttpInterceptorFn` 的拦截器链是否统一注入 CSRF Token；后端配合 SameSite Cookie。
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
| takeUntilDestroyed 越出注入上下文 | 在 `ngOnInit` / 回调中调用 `takeUntilDestroyed()` 且未传入 `destroyRef` 参数 |
| Zone 依赖残留（Zoneless 下） | `NgZone\.run`、`import\s+['"]zone\.js['"]`、`polyfills` 含 `zone\.js` |
| `@defer` 缺 placeholder / loading | `@defer\s*\{[^}]*\}(?!\s*@placeholder)`、缺 `@loading` 导致 CLS 跳变 |
| effect 中无守卫修改 signal | `effect\(\s*\(\)\s*=>\s*\{[^}]*\b[a-zA-Z0-9_$]+\.(set\|update)\(`、未设 `allowSignalWrites` 或递归触发 |
| 缺 track / trackBy | `@for` 无 `track`、`*ngFor` 无 `trackBy` |
| 硬编码密钥 | `(api[_-]?key\|secret\|password\|token)\s*[:=]\s*['"][^'"]+` |
| 敏感入日志 | `console\.log.*(token\|password\|secret)` |
| 依赖漏洞 | `npm audit` 输出 HIGH / CRITICAL |
| Token 存储风险 | `localStorage\|sessionStorage` 存 token/secret |
| 权限后门 | `isAdmin\|superadmin\|manageAll` 在 hasPermission |

---

## 参考资料

- **性能**：Angular Change Detection、Zoneless、Signals（`resource` / `httpResource`）、`@defer`、`OnPush`、`*ngFor` `trackBy`、`cdk-virtual-scroll`、Core Web Vitals
- **安全**：[OWASP XSS](https://owasp.org/www-community/attacks/xss/)、CSRF、Secrets Management、CVE / `npm audit`、`DomSanitizer`、CSP、`HttpInterceptorFn`
- **错误**：Angular `ErrorHandler`、HTTP Interceptor、RxJS `catchError` / `retry`

官方文档与本文件冲突时**以官方为准**。
