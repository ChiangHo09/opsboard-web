# 04-测试与兼容验证（测试覆盖 / 响应式 / 跨浏览器 / 无障碍）

> **所属**：`00-main` 调度域之一　**维度**：M N（+H 的 a11y 实现层）
> **铁律摘要（本域最高优先级）**：
> 8. 关键链路必须有自动化测试覆盖，断言真实有效。
> 9. 应用必须对主流浏览器、设备尺寸与辅助技术可用。
>
> 本文件可被单独加载独立工作；与主文档冲突时以主文档铁律为准。
> **说明**：a11y 的**设计令牌层**（对比度 / focus 环 / reduced-motion）在 `01-H`；本文件的 **N-4** 负责**实现层**（ARIA / 键盘 / 语义标签），允许少量重叠，避免漏检。

---

## M. 测试覆盖

### M-1 单元测试

- [ ] **测试运行器**：⚠️ **Karma + Jasmine 已进入废弃与维护期**，存量项目应制定迁移计划；新项目首选 **Vitest**（Angular 官方与现代工程推荐）或 **Web Test Runner**。
- [ ] **组件测试**：渲染 + 交互 + `@Input` / `@Output` 验证，用 `TestBed` + `ComponentFixture`。
- [ ] **服务测试**：Mock HTTP（保留 `provideHttpClientTesting()` + `HttpTestingController` 标准，`HttpClientTestingModule` 已弃用），覆盖正常 / 异常 / 边界。
- [ ] **管道 / 指令 / 工具函数**：纯函数逻辑全覆盖，含边界与异常分支。
- [ ] **Store 测试**：Reducer 纯函数、Selector、Effect（含成功 / 失败 / 重试）。
- [ ] **断言质量**：断言**真实有效**（校验结果而非「调用过」）；Mock 隔离依赖；🚫 空断言 / 恒真断言凑覆盖率。
- [ ] **覆盖率**：达到团队阈值（如行覆盖 ≥ 80%），且不注水（不测无意义 getter）。
- [ ] **Zoneless 异步测试规范**：
  - 🚫 **禁止**使用 `fixture.detectChanges()` 手动同步触发变更检测（Zoneless 下无效且掩盖异步调度问题）；
  - ✅ 必须采用 **"Act → `await fixture.whenStable()` → Assert"** 异步测试模式，等待框架异步调度与信号渲染稳定；
  - 模板断言前确保 `await fixture.whenStable()` 已返回，信号与 DOM 已同步。

**正例（Zoneless）**

```ts
it('should emit when clicked', async () => {
  fixture.nativeElement.querySelector('button').click(); // Act
  await fixture.whenStable();                          // 等待异步调度与渲染稳定
  expect(component.selected.emit).toHaveBeenCalledWith(expected); // Assert ✅
});
```

**反例**

```ts
it('should work', () => {
  expect(true).toBe(true); // 🔴 恒真，无效断言
});

it('should update view', () => {
  component.doSomething();
  fixture.detectChanges(); // 🔴 Zoneless 下禁止手动 detectChanges
  expect(el.textContent).toBe('x');
});
```

### M-2 端到端测试（E2E）

- [ ] **关键流程覆盖**：登录、主业务链路、支付 / 提交等核心路径有 E2E。
- [ ] **工具选型**：首选 **Playwright**（或 **Cypress**）；⚠️ **Protractor 已彻底废弃**，如使用必须迁移。
- [ ] **组件测试健壮性**：推荐使用 **Component Harnesses**（`@angular/cdk/testing`）封装组件交互，与 DOM 结构解耦，避免测试因样式 / 结构微调而脆弱。
- [ ] **稳定性**：测试无 flaky，独立可重复；合理 `data-testid` 定位，不依赖易变的 class。
- [ ] **数据隔离**：测试前后清理状态，不互相污染。

### M-3 测试质量

- [ ] **边界与异常**：空值、极值、并发、超时、网络失败均有用例。
- [ ] **可读与维护**：`describe` / `it` 命名清晰，AAA 结构（Arrange-Act-Assert），复用 fixture。
- [ ] **运行效率**：并行、选择性运行，CI 耗时可控。

---

## N. 响应式与兼容性

### N-1 跨浏览器 / 设备

- [ ] **兼容性处理**：支持目标浏览器矩阵（Chrome / Edge / Firefox / Safari）；用特性检测（`@supports`）而非 UA 嗅探。
- [ ] **无私有 API**：🚫 依赖浏览器私有前缀 / 实验性 API 而无降级。
- [ ] **Polyfill 策略**：按需引入，避免全量 polyfill 增大体积。

### N-2 响应式布局

- [ ] **断点设计**：基于 Clarity / 自定义断点的移动优先媒体查询。
- [ ] **移动适配**：视口 meta、触摸目标 ≥ 44×44px、无横向滚动。
- [ ] **流体布局**：用语义令牌 / Clarity `cds-layout` 微语法 / Grid / Flex，避免固定 `px` 宽高。
- [ ] **高密度 / 密度**：配合 `01-E/F` 的密度令牌切换。

### N-3 国际化（i18y / RTL）

- [ ] **文案走 i18n**：用 `@angular/localize` / `ngx-translate`，🚫 硬编码中文 / 英文到模板。
- [ ] **RTL 支持**：布局用 logical properties（`margin-inline-start`），适配阿拉伯语等 RTL 场景。
- [ ] **locale 感知**：日期 / 数字 / 货币管道随 locale 格式化。

### N-4 无障碍（a11y，实现层）

> 与 `01-H`（设计令牌层）互补，本域聚焦实现。

- [ ] **语义化标签**：正确使用 `<main>` / `<nav>` / `<button>` / `<label>` / `<table>` 等，🚫 用 `<div>` 冒充按钮。
- [ ] **ARIA 属性**：`aria-label`、`aria-labelledby`、`aria-describedby`、`role` 在自定义控件上正确设置；🚫 冗余 / 冲突 ARIA。
- [ ] **键盘导航**：所有交互可 Tab 到达，Enter / Space 激活；模态框 **focus trap**、Esc 关闭；`tabindex` 合理（🚫 `tabindex > 0`）。
- [ ] **焦点管理**：focus 可见（配合 `01-H` focus 环令牌）、动态内容 `aria-live` 通知、跳转链接。
- [ ] **替代文本**：装饰图 `alt=""`，信息图有意义 `alt`；图标按钮有可访问名。
- [ ] **Clarity 图标可访问性**：`clr-icon` 默认对屏幕阅读器不可见（inert）——纯图标控件（`.btn-icon` / 图标按钮）必须给**控件本身**加 `aria-label`；有含义的独立状态图标用 `role="img"` + `aria-label`；🚫 仅靠图标 `status` 颜色传达信息（配合形状 / 文字，见 `01-H`）。
- [ ] **表单可访问**：`<label>` 关联、错误信息 `aria-describedby`、必填 `aria-required`。
- [ ] **Clarity v18 语义规范**：遵循 Clarity v18 新规范，如 Stack View 等组件采用 `role` + `aria-level` 等语义化支持，不绕过组件语义结构自行拼装。
- [ ] **自动化 a11y 扫描**：CI 中集成 `axe-playwright` / `cypress-axe` / `axe-core` 自动化扫描；辅以 Lighthouse / WAVE 人工复查。

**正例**

```html
<!-- ✅ 语义 + label 关联 + aria -->
<button aria-label="关闭对话框" (click)="close()">×</button>
<input id="email" type="email" aria-describedby="email-err" required>
<span id="email-err" role="alert">{{ error }}</span>
```

**反例**

```html
<!-- 🔴 div 冒充按钮 + 无键盘可达 + 无 accessible name -->
<div class="btn" (click)="submit()">提交</div>
```

---

## 扫描信号（自动化优先）

| 信号 | 模式（示意） |
|---|---|
| 测试缺失 | 组件 / 服务无同名 `.spec.ts` |
| 无效断言 | `expect(true).toBe(true)`、`toHaveBeenCalled`（无结果校验） |
| `detectChanges` 滥用 | `fixture.detectChanges()` 出现在 Zoneless 测试中 |
| Karma 未迁移 | `karma.conf.js`、`karma-jasmine` 存在于新项目 |
| Protractor 残留 | `protractor`、`browser.`、`./e2e/` 旧配置 |
| 硬编码文案 | 模板中裸中文 / 英文（疑似未走 i18n） |
| a11y 隐患 | `div (click)` 无 `role` / `tabindex`、缺 `alt`、缺 `<label>`、无 axe 扫描集成 |
| 图标按钮无名 | `btn-icon` / 图标按钮内 `clr-icon` 但按钮无 `aria-label`（N-4） |

---

## 参考资料

- **测试**：**Vitest** / **Web Test Runner**（替代 Karma + Jasmine，`provideHttpClientTesting()` 标准保留）、[Playwright](https://playwright.dev/) / [Cypress](https://www.cypress.io/)、Component Harnesses（`@angular/cdk/testing`）、Angular Testing Guide；⚠️ Protractor 已停止维护，Karma + Jasmine 已进入废弃与维护期
- **响应式**：Clarity Layout / `cds-layout`、CSS Grid / Flexbox、Mobile First、Container Queries
- **i18n**：`@angular/localize`、ngx-translate、RTL / logical properties
- **a11y**：[WCAG 2.2](https://www.w3.org/WAI/WCAG22/quickref/)、WAI-ARIA、[axe-core](https://github.com/dequelabs/axe-core)、`axe-playwright` / `cypress-axe`、Lighthouse、WAVE、`prefers-reduced-motion`、Clarity v18 语义规范

官方文档与本文件冲突时**以官方为准**。
