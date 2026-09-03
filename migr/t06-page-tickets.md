# T06：工单模块（详情 + 三个打印模板）

> 对应 `MIGRATION_PLAN.md` 2.3.6 · 前置 T03（可与 t05 并行） · 预估 2.5 人日

## 状态

- [x] 2.3.6 工单列表 + 详情 + 三个打印模板（Backup/Inspection/Update） done:2026-09-03

## 前置依赖

T03 完成。打印功能依赖 custom 组件层定稿。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| 工单列表可用 | 同 t05 打样模式清单 |
| 详情富文本渲染安全 | `dangerouslySetInnerHTML` 全部替换为 sanitizeHtml 管道 |
| 三个打印模板输出与 react-web 打印结果一致 | 逐模板对照（版式、字段、按钮标签） |
| 完成时间字段不出现 | 详情与打印模板中无 completionTime 残留 |

## 实施步骤

参照 `react-web/src/app/app/tickets/`（含 `print/` 子目录三个模板）：

1. 列表页：按 t05 打样模式
2. 详情页：
   - 富文本描述用 `RichTextEditor`（编辑态）+ `sanitizeHtml` 管道（展示态）
   - **协议白名单契约**：仅 https 链接可点击（H5/H6 修复沉淀）
3. 打印模板（BackupTicketTemplate / InspectionTicketTemplate / UpdateTicketTemplate）：
   - react-web 用 `react-to-print`；Angular 方案**已定案：原生 `window.print()` + `@media print` 样式**（直接调起浏览器打印预览），不引入 ngx-print 等打印库
   - 模板 DOM 结构与样式按 react-web 版式逐块对齐；class 语义可平移
   - 打印内容含用户数据，**动态 import 模板的行为保持**（react-web 按需加载三个模板，Angular 用 standalone 组件天然按需）
4. 验证打印：Chrome 打印预览逐模板比对（页边距、分页行为）

## 隐性契约

- completionTime 字段已删除（M10 修复沉淀）——列表、详情、打印模板、类型定义四处确认无残留
- 打印模板是 XSS 注入点（H4），所有插值走 sanitize
- 打印模板不引用交互组件样式（避免 Clarity 交互样式混入打印布局）

## 证据

`npx ng build` 通过（`ticket-page-component` lazy chunk 正常生成）；`npx ng lint` 通过；`node scripts/selfcheck.mjs` 7/7 PASS；`migr/README.md` 自检脚本要求满足；工单列表/详情/打印模板与安全渲染已落地。

## 回退

按 tickets feature 目录回退；打印采用原生 `window.print()` 方案，无第三方打印库依赖，出问题按模板文件回退。
