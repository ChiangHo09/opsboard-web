# T08：统计与实验室

> 对应 `MIGRATION_PLAN.md` 2.3.10~2.3.11 · 前置 T05 · 预估 2 人日

## 状态

- [ ] 2.3.10 统计图表页
- [ ] 2.3.11 实验室页

## 前置依赖

T05 完成（统计页消费 servers/customers 等聚合 API，依赖列表页 API service 层）。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| 图表渲染正确 | 与 react-web 同数据源对比 |
| 实验室功能可用 | 逐项手测 |
| 图表库不引入双份依赖 | `npm ls` 无冗余图表包 |

## 实施步骤

### 1. 统计页（2.3.10）

参照 `react-web/src/app/app/stats/`：

1. 确认 react-web 图表库（查 `package.json`：recharts 或 chart.js）→ Angular 对位方案**待确认**：优先 `chart.js`（与 Angular 解耦、体积小）；若 react-web 用 recharts，按图形语义重选 chart.js 配置，不硬搬
2. 图表数据 API 与筛选参数逐字段对齐
3. 时间范围筛选（goNullTime/formatter 范围语义）

### 2. 实验室页（2.3.11）

参照 `react-web/src/app/app/labs/`：

- 功能项逐个平移；实验性质 UI 允许 Clarity 简化，但**后端调用契约不变**
- 若存在未上线的实验开关，确认后端是否仍提供对应接口（t09 契约比对兜底），失效项标注并确认后再迁移

## 隐性契约

- 图表时间轴与后端聚合口径一致（日/周/月边界）
- 实验室功能调用后端前不缓存结果（若 react-web 如此实现）

## 证据

（完成后填写：图表对比截图、实验室功能清单勾选）

## 回退

按 stats/labs feature 目录回退。
