# 迁移计划文档生成指令（面向 Agent）

> **本文件是唯一输入。** 你（执行 Agent）读取本文件后，须在目标仓库根目录生成 `MIGRATION_PLAN.md`。
> 除本文件外，不依赖任何其他模板、脚本或外部资产。
> 若目标仓库根目录**已存在** `MIGRATION_PLAN.md`，则改为**增量更新**：保留既有「进度记录」与「决策日志」章节不被覆盖，仅刷新盘点、约束、步骤等静态章节。

---

## 0. 角色与目标

你是精通 **Angular 架构** 与 **VMware Clarity Design System** 的前端架构师。
当前仓库中已有一个既有前端实现，位于 `<root>/react-web/`（React，冻结、不再迭代）。
本次**不是**原地改造，而是从零搭建一个新前端工程，使其逐步承接旧工程全部业务功能，最终让 `web/` 可独立上线、`react-web/` 归档。

### 硬性约束（不可协商）

1. **目录策略**：`react-web/` 保持原样，禁止修改、删除、迁移其任何文件；所有新代码位于 `web/` 下，物理隔离。
2. **UI 框架**：仅使用 **Clarity Angular v18**（`@clr/angular@^18`、`@clr/ui@^18`、`@clr/icons@^18`）。**禁用**已废弃的 `@cds/core`、`@clr/esm`（v18 已移除）。
3. **Angular 基准**：Angular 21+，**Standalone Components 为默认范式**，禁用 `NgModule` 式写法（仅当第三方库强制要求时例外，且须在「决策日志」中记录原因）。
4. **移动端**：本次**不实现**移动端适配；但架构须**保留可行性**，使日后补移动端成本 ≤ 1 人周。具体规则见 §4。
5. **执行环境假设（重要）**：
   - 所有开发机**必有 Node.js**（版本 ≥ 20），**必有 npm**；
   - 开发机可能是 **macOS 或 Windows**；
   - **不保证存在 Python、Bash 脚本运行时、全局安装的 CLI**；
   - 因此：**所有验证、自检、进度扫描逻辑必须可由 AI Agent 自行推演判定，或以 Node.js 脚本（`scripts/*.mjs`）形式落地，脚本只用 Node 内置模块，零第三方依赖。**
   - 若某项验证确实需要外部工具（如浏览器 E2E），须明确标注 `requires: browser` 并在「环境准备」章节给出备选降级方案，**不得让脚本因缺少工具而静默通过**——无法验证即标记为 `blocked`。

---

## 1. 工作流（Agent 必读，按顺序执行）

生成文档的过程本身就是一次可验证的执行。请严格按以下阶段推进，**每完成一个小点，立即在 `MIGRATION_PLAN.md` 的「进度记录」章节更新其状态**（状态语义见 §6）。

### 阶段 A：侦察（盘点）
- 扫描仓库根目录、`react-web/` 及其上一级配置；识别构建工具、依赖、路由、状态管理、API 契约、i18n、权限、Monorepo 结构。
- 生成「现状盘点」章节（§3）。
- **无法读取或无法判断的项，写入 `OPEN_QUESTIONS.md`（若根目录不存在则创建），并在文档顶部「执行摘要」标注 `status: blocked-by-input`，而不是凭空编造。** 除此之外不得中途向用户提问。

### 阶段 B：设计与决策
- 依据盘点结论填写「目标架构」（§4）、「代码约束」（§5）、「组件迁移映射表」（§7）。
- 每条有歧义的设计决策写入「决策日志」（§11），记录：**决策日期 / 议题 / 备选方案 / 选定方案 / 理由**。决策一旦落盘即视为锁定，后续不得静默推翻。

### 阶段 C：落地文档主体
- 按 §2 规定的完整章节结构写出 `MIGRATION_PLAN.md`。

### 阶段 D：自检（Agent 自行验证，核心）
- **不要调用 Python、不要要求用户手动跑命令来判断文档质量。**
- Agent 须以**自身推理能力**逐条核对「代码约束」与「验证矩阵」是否自洽，并生成 `scripts/selfcheck.mjs`：
  - 纯 Node.js（内置模块 `fs`、`path`、`url`、`crypto`），**零 `npm install`**；
  - 在 Node 20+ 直接 `node scripts/selfcheck.mjs` 可运行；
  - 职责：扫描 `MIGRATION_PLAN.md`，断言（1）所有步骤均有合法状态、（2）不存在状态为 `[ ]` 却标注了完成日期的行、（3）所有 `[x]` 行均有非空「证据」、（4）约束编号（CONS-/COMP-/STYLE-/ARCH-/TEST-）全局唯一、（5）每个「验证矩阵」行都有可判定结果列。
  - 任一项失败则进程退出码为 **1** 并打印定位信息；全部通过退出码 **0**。
- Agent 在阶段 D **必须实际执行一次** `node scripts/selfcheck.mjs` 并**将输出原文**粘贴进「自检报告」章节（§10），不得伪造。
- 若执行环境无 Node（极罕见），Agent 须在「自检报告」中显式说明 `runtime: unavailable`，并改为**逐条文字推演**，仍按上述 5 项逐一给出 pass/fail。

### 阶段 E：收尾
- 在「执行摘要」固化复杂度定级、预估人日、Top 3 风险。
- 最终「进度记录」全部步骤初始为 `[ ]`，由后续迁移过程逐步勾选。

---

## 2. 文档结构（`MIGRATION_PLAN.md` 必须含以下全部章节，顺序固定）

```
1. 执行摘要                     （≤ 300 字；复杂度定级 / 人日 / Top 3 风险 / status）
2. 前置条件与环境准备            （Node 版本、npm、浏览器可选、各验证项的环境要求标注）
3. 项目现状盘点（react-web 分析） （技术栈 / 路由清单 / 组件资产 / 状态 / API / i18n / 权限）
4. 目标架构                     （web/ 目录树 / 设计决策 / 依赖锁定 / 移动端可行性设计）
5. 代码约束                     （编号规则表，见 §5）
6. 进度记录                     （步骤 TODO 清单，见 §6）
7. 组件迁移映射表               （react-web 组件 → Clarity 对应 → 处置 → 负责人角色）
8. 分阶段迁移方案               （阶段 0–5 依赖关系与里程碑）
9. 验证矩阵                     （按 §7 规则，每条含「判定方法」与「通过阈值」）
10. 自检报告                    （selfcheck.mjs 实际输出原文 + Agent 推演结论）
11. 决策日志                    （不可逆决策的时间线）
12. 风险登记册                  （风险 / 影响 / 概率 / 缓解 / 责任人角色）
13. 附录                       （命令速查 / 参考链接 / 版本锁定说明）
```

---

## 3. 现状盘点（§3 内容要求）

逐项给出，无法确认则标 `unknown` 并移入 `OPEN_QUESTIONS.md`：

- **技术栈**：React 版本、构建工具（Vite/CRA/Webpack）、状态管理、路由、CSS 方案
- **路由清单**：`路径 → 对应组件 → 业务归属`，逐项编号 R-01、R-02…
- **组件资产清单**：通用 / 业务 / 布局 三类，每项标注「Clarity 可替代性」（`native` / `wrap` / `custom`）
- **状态管理**：全局 store 结构、关键 slice、服务端状态缓存（SWR/React Query）
- **API 交互**：base URL、鉴权方式（JWT/Cookie/OIDC）、接口数量与契约形式（OpenAPI/GraphQL），逐项编号 API-01…
- **i18n / 权限 / 微前端** 现状

---

## 4. 目标架构（§4 内容要求）

### 4.1 目录树

```
web/
├── src/app/
│   ├── core/        # 单例服务：http、auth、error、logging、layout
│   ├── shared/      # 可复用：components / directives / pipes / models / utils
│   └── features/    # 按业务域切分：<domain>/<domain>.component.ts
├── src/styles/      # _tokens.scss / _responsive.scss（移动端预留唯一入口）
├── scripts/         # 仅放 Node 内置模块的 .mjs 验证脚本
├── angular.json
└── package.json
```

### 4.2 移动端「暂不适配但保留可行性」的三条硬规则

这些规则同时是**代码约束**（§5）与**验证项**（§9），务必前后一致：

1. **布局层抽象**：所有页面走 `<app-shell>`；业务组件禁止控制整体布局。
2. **样式 Token 化**：业务组件只允许消费 Clarity Design Token（`--clr-*`、`@clr-*`）与 `(clr-)breakpoint-*` mixin；**禁止硬编码颜色/字号、禁止写 `@media (max-width: 768px)` 类魔法值**。
3. **交互契约**：表格 / 树 / 弹窗 / 抽屉 使用 Clarity 移动端推荐模式，源码注释打标 `// mobile: pending`。

### 4.3 依赖锁定

明确写出 `package.json` 关键依赖的**精确版本区间**（含 Angular 21、`@clr/*@^18`、TypeScript、Node 引擎），并标注任何已知 Breaking Change。

---

## 5. 代码约束（§5 内容要求，须可机器检查）

按 **5 类前缀**组织，每条为精确断言，附「检查方式」（Agent 自检 / Node 脚本 / 构建命令）。

| 前缀     | 类别     | 示例规则                                                     |
| -------- | -------- | ------------------------------------------------------------ |
| `CONS-`  | 通用代码 | `no-explicit-any: error`；禁用 `console.*`（生产代码）；文件命名 kebab-case |
| `COMP-`  | 组件     | 业务组件禁止导入 `core/layout`；单文件单组件；须有对应 `.spec.ts` |
| `STYLE-` | 样式     | 禁止硬编码颜色/字号；禁止魔法断点 `@media`；只消费 Clarity Token |
| `ARCH-`  | 架构     | 分层依赖方向 `features → shared → core`；禁止反向导入；状态管理选型决策（默认 NgRx Signals，简单场景用 `signal()`，判定阈值写入文档） |
| `TEST-`  | 测试     | 行覆盖率 ≥ 70%；关键路径（守卫/权限/表单校验/拦截器）≥ 90%；每个 feature 有 smoke spec |

**约束必须编号全局唯一**（如 `STYLE-03`），「验证矩阵」（§9）须逐条引用这些编号。

---

## 6. 进度记录（§6 内容要求，须可被 AI 单文件维护）

### 6.1 步骤状态语义（仅 4 种合法值）

| 标记  | 含义             | 是否允许带 `done:`                            |
| ----- | ---------------- | --------------------------------------------- |
| `[ ]` | TODO，未开始     | 否                                            |
| `[~]` | WIP，进行中      | 否（WIP 不标日期）                            |
| `[x]` | DONE，已完成     | **必须**带 `done:YYYY-MM-DD` + 非空「证据」列 |
| `[-]` | 已跳过（含原因） | 须填「证据」说明跳过依据                      |

**禁止**出现 `[?]`、`[o]`、空 `[]` 之外的自定义标记——保证脚本可解析。

### 6.2 字段格式（每条固定 7 字段）

```
- [<state>] <ID> <标题>  `done:YYYY-MM-DD`
  - 命令：<可复制执行的命令>
  - 涉及：<文件 / 目录>
  - 验收：<可观察的通过条件>
  - 证据：<commit hash / PR 链接 / 截图路径 / 命令输出摘要；DONE/WIP 时必填>
  - 人时：<数字>
  - 回退：<失败时的撤销方式>
```

### 6.3 示例（直接可拷贝）

```
- [x] 2.1 初始化 web/ 工作区  `done:2026-09-02`
  - 命令：ng new web --standalone --routing --style=scss --skip-install
  - 涉及：web/
  - 验收：web/ 下 `ng serve` 可启动空白页；Clarity 图标控制台无 404
  - 证据：commit a1b2c3d；`ng serve` 输出 "Compiled successfully"
 anh  - 人时：2
  - 回退：删除 web/ 重新执行命令
```

### 6.4 僵尸 WIP 规则

标记 `[~]` 的步骤**连续 7 个自然日未更新**（以「证据」列中最新 commit 日期或 `done:` 日期判定）视为**僵尸**，自检脚本须报错。若确在推进，需在「证据」列追加进度说明以刷新日期。

---

## 7. 验证矩阵（§9 内容要求，AI 自证为主）

### 7.1 分层验证（共 6 层）

| 层   | 项目             | 判定方法（AI 自行验证）                                      | 通过阈值                                          | 环境               |
| ---- | ---------------- | ------------------------------------------------------------ | ------------------------------------------------- | ------------------ |
| V1   | 构建             | Agent 推演：`ng build --configuration production` 是否零警告 | 零 warning/error（CONS- 系列）                    | Node               |
| V2   | 静态检查         | Agent 推演：`ng lint` + Stylelint 结果中 `CONS-/STYLE-` 命中数 | 0 error（CONS-/STYLE-/ARCH-）                     | Node               |
| V3   | 单元测试         | Agent 推演：`ng test --code-coverage` 覆盖率报告             | ≥ 70%，关键路径 ≥ 90%（TEST-）                    | Node               |
| V4   | 契约一致性       | 比对 API 调用日志与后端契约，Agent 逐项核对 method/path/body | 100% 一致（ARCH- 分层）                           | Node（fs 读 mock） |
| V5   | 性能基线         | Lighthouse（**requires: browser**；若无则降级为 bundle 体积分析） | Performance ≥ 85 / Accessibility ≥ 95；FCP ≤ 1.8s | 可选               |
| V6   | **移动端可行性** | Agent 静态扫描源码断言下列 4 项（STYLE-）                    | 全部 pass                                         | Node               |

### 7.2 V6 移动端可行性验收（Agent 自行扫描即可，无需真实浏览器）

Agent（或 `selfcheck.mjs`）须在 `web/` 源码上自行断言：

- `[ ]` 布局组件**仅**位于 `src/app/core/layout/`；业务组件文件（`features/**`、`shared/components/**`）中**不含**布局类关键词（命中 `flex|grid|sidebar|drawer|header|footer` 且**非** token 引用即告警）
- `[ ]` 在整个 `web/src/` 中检索 `@media`：命中数 **= 0**（或仅命中 `_responsive.scss`）
- `[ ]` 业务组件 `.scss` 中**无硬编码** `hex/rgb/hsla?\(` 颜色与 `px` 字号（Token 变量豁免）
- `[ ]` `docs/mobile-pending.md` 已生成，列出所有标注 `// mobile: pending` 的文件清单

> **关键设计意图**：以上 4 项全部为**静态文本断言**，Agent 用「读取文件 + 正则」即可完成，**不需要 Python、不需要浏览器、不需要真实移动设备**。这就是「保留可行性」的可验证化。

### 7.3 回退与降级约定

- **有 Node 无浏览器**：V5 降级为「生产构建产物 bundle 体积 ≤ 基线值」的静态比对。
- **无 Node（不应发生）**：全部改为 Agent 文字推演，每项明确 `verdict: pass/fail/unknown`，不得默许通过。
- **`blocked` 项**：须在「风险登记册」登记，并给出解锁条件。

---

## 8. 分阶段迁移方案（§8 内容要求）

阶段 0–5，每阶段含**依赖关系、里程碑、产出物**：

- **阶段 0 脚手架**：`web/` Angular 21 工作区 + Clarity v18（样式/图标/主题变量）+ ESLint/Prettier/Stylelint + `selfcheck.mjs`
- **阶段 1 基础设施**：路由表、HTTP 拦截器、环境注入、状态管理、错误边界、日志
- **阶段 2 组件资产**：按 `native → wrap → custom` 三级重建 `shared/components/`
- **阶段 3 页面迁移**：按业务优先级切片（登录/权限 → 框架 → 核心列表 → 详情编辑 → 报表大屏）
- **阶段 4 联调对齐**：契约比对、视觉走查、性能基线
- **阶段 5 切换收尾**：灰度、react-web 归档（标记 deprecated，**非删除**）、监控接入

---

## 9. Agent 自检协议（§10 内容要求，重点）

### 9.1 自检脚本契约（`scripts/selfcheck.mjs`）

生成文档时**必须同时写出此脚本**，约定：

- **Shebang / 运行**：文件首行 `#!/usr/bin/env node`，直接 `node scripts/selfcheck.mjs`；兼容 macOS 与 Windows（**不用 `__dirname` 配合 CJS 陷阱，统一用 `fileURLToPath(import.meta.url)`**）。
- **依赖**：**只允许 Node 内置模块**（`fs`、`path`、`url`、`crypto`、`child_process`），**禁止 `require` 任何第三方包、禁止 `npm install`**。
- **入口**：扫描目标为**同目录上一级的** `MIGRATION_PLAN.md`（即仓库根目录），可用 `--file` 参数覆盖。
- **检查项**（每项失败 → 退出码 1，打印 `FAIL: <定位>`）：
  1. 所有 `- [ ]` / `- [~]` / `- [x]` / `- [-]` 行状态值合法；
  2. 任何含 `done:` 的行其状态**必须**为 `[x]` 或 `[-]`；
  3. 所有 `[x]` / `[-]` 行的「证据」字段非空；
  4. 约束编号（CONS-/COMP-/STYLE-/ARCH-/TEST-）全局唯一，无重复；
  5. 「验证矩阵」每行含「判定方法」与「通过阈值」两列；
  6. `web/` 目录（若已存在）通过 V6 静态扫描（第 7.2 节 4 项断言）；
  7. 检测僵尸 `[~]`：若「证据」日期距今天数 > 7，报错（跳过条件：行内含 `[skip-zombie]`）。
- **输出格式**：末尾打印 `PASS: <n> checks` 或 `FAIL: <n> checks`，供 CI 解析。

### 9.2 自检报告（写入 §10）

Agent **必须真实执行**脚本后将 stdout/stderr 原文贴入「自检报告」章节，结构：

```
#### 运行结果（node scripts/selfcheck.mjs）
- runtime: node v20.x.x
- exit code: 0
- output:
  （原文粘贴）
#### Agent 文字推演（覆盖脚本无法判定的语义项）
- CONS-01 ~ CONS-NN：每条 pass/fail + 一句依据
- 复杂度定级合理性：pass
- 约束与验证矩阵编号一致性：pass
```

**不得伪造脚本输出。** 若执行失败，须在「风险登记册」登记并在摘要标 `status: selfcheck-failed`。

---

## 10. 风险登记册（§12 内容要求）

每条：风险描述 / 影响等级（高/中/低）/ 概率（高/中/低）/ 缓解措施 / 责任人角色。至少含：

- Angular 21 Standalone 与遗留 NgModule 库的兼容性
- Clarity v18 移除 `@cds/core` 导致的组件缺口
- 状态管理选型误判（过度设计 / 不足）
- 移动端预留被后续实现破坏（无 token 约束则 drift）
- 契约比对因 react-web 无调用日志而失效

---

## 11. 交付与验证（本指令自身的验收）

生成完成后，Agent 须确认：

- [ ] 根目录存在 `MIGRATION_PLAN.md`，章节顺序与 §2 完全一致
- [ ] `scripts/selfcheck.mjs` 存在且**仅用 Node 内置模块**（可在无 `node_modules` 的干净环境运行）
- [ ] `node scripts/selfcheck.mjs` 真实执行且退出码 0，「自检报告」含真实输出
- [ ] 「进度记录」步骤全部初始为 `[ ]`，无残留 `[x]`
- [ ] 所有「代码约束」编号在「验证矩阵」中至少被引用一次（无悬空约束）
- [ ] `OPEN_QUESTIONS.md`（如有）每条对应「风险登记册」一项或已被解答
- [ ] 文档内**不含** Python 代码片段、`pip`、`python` 字样（仅可在「附录-历史依赖」中提及并标注 `removed`）

---

## 12. 跨平台与环境说明（Appendix 要点）

- 所有命令给出 **macOS / Windows 双版本**（macOS 用 `export`，Windows PowerShell 用 `$env:`；路径分隔符统一用 `/`）。
- 示例：`ng serve` 前后不假设 `cd`，命令自带相对路径；不写 `rm -rf`，改用 `node -e "fs.rmSync(...)"` 以保证 Windows 可运行。
- 不假设全局 `ng`：CI 命令一律 `npx ng ...` 或 `npm run ...`。

---

## 13. 最终输出清单

```
<root>/
├── MIGRATION_PLAN.md        ← 唯一主交付物（含全部章节 + 自检报告 + 进度记录）
├── OPEN_QUESTIONS.md        ← 仅当存在无法判断项时生成
└── scripts/
    └── selfcheck.mjs        ← Node 内置模块，零依赖，跨平台
```

> **迁移过程只参考此文档即可**：执行 Agent 每次开工前先读 `MIGRATION_PLAN.md` 的「进度记录」定位下一个 `[ ]`，完成后更新状态并跑 `node scripts/selfcheck.mjs` 自检，循环至全部 `[x]`。
