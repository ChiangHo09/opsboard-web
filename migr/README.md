# migr/ — 迁移子任务文档目录

本目录是 `MIGRATION_PLAN.md`（总纲）的执行层拆分。总纲定义架构、约束与验证矩阵；本目录的每个 `tNN-*.md` 是一个可独立执行、可独立验收的施工任务。

## 结构约定

- 命名：`tNN-<slug>.md`，`NN` 为执行顺序

- 每个任务文档固定章节：`状态` / `前置依赖` / `目标与验收` / `实施步骤` / `证据` / `回退`

- 每个文档头部标注对应的 `MIGRATION_PLAN.md` 任务编号（2.x.x），保证双向可追溯

- 状态标记语义沿用总纲 6.1 节：`[ ]` 未开始、`[~]` 进行中、`[x]` 已完成、`[-]` 已阻塞（阻塞原因必填）

- 红线操作（删除文件、改 CI/CD、公开发布等）遵循仓库根 `AGENTS.md`，执行前必须确认

## 任务清单与依赖

```
t00 脚手架 ──► t01 基础设施 ──┬─► t02 基础件（models/utils/directives/pipes） ──► t03 共享组件
                              │                                                       │
                              └──────────────────────────────────────────────────────► t04 登录+仪表盘
                                                                                      │
t05 标准列表页 ◄───────────────────────────────────────────────────────────────────────┘
t06 工单+打印 ◄── t03
t07 设置 7 Tab ◄── t03
t08 统计+实验室 ◄── t05

t05/t06/t07/t08 全部完成 ──► t09 联调对齐 ──► t10 灰度切换收尾
```

| 文件                                                       | 内容                                                    | 覆盖总纲编号                    |
| -------------------------------------------------------- | ----------------------------------------------------- | ------------------------- |
| [t00-scaffold.md](t00-scaffold.md)                       | Angular 21 工作区、Clarity 依赖、工具链                         | 2.0.1\~2.0.5              |
| [t01-foundation-core.md](t01-foundation-core.md)         | 路由表、HTTP 拦截器、环境注入、Auth 状态、错误边界、日志                     | 2.1.1\~2.1.6              |
| [t02-shared-primitives.md](t02-shared-primitives.md)     | models 类型、utils 工具、directives、pipes                   | 2.2.4\~2.2.7              |
| [t03-shared-components.md](t03-shared-components.md)     | native/wrap/custom 三层组件                               | 2.2.1\~2.2.3              |
| [t04-page-auth-dashboard.md](t04-page-auth-dashboard.md) | 登录（challenge/PoW/Honeypot）、仪表盘                        | 2.3.1\~2.3.2              |
| [t05-page-lists-standard.md](t05-page-lists-standard.md) | servers 打样 + customers/projects/maintenance/changelog | 2.3.3~~2.3.5、2.3.7~~2.3.8 |
| [t06-page-tickets.md](t06-page-tickets.md)               | 工单详情 + 三个打印模板                                         | 2.3.6                     |
| [t07-page-settings.md](t07-page-settings.md)             | 设置模块 7 个 Tab                                          | 2.3.9                     |
| [t08-page-stats-labs.md](t08-page-stats-labs.md)         | 统计图表、实验室                                              | 2.3.10\~2.3.11            |
| [t09-integration.md](t09-integration.md)                 | 契约比对、视觉走查、性能基线                                        | 2.4.1\~2.4.3              |
| [t10-cutover.md](t10-cutover.md)                         | 灰度切换、react-web 归档、监控                                  | 2.5.1\~2.5.3              |

## 执行纪律

1. 严格按依赖顺序执行；`t04~t08` 之间可并行，但均依赖 `t03`
2. 每个任务完成后立即更新该文档「状态」章节并填写「证据」，禁止事后批量补写
3. 完成后同步更新 `MIGRATION_PLAN.md` 第 6 章对应条目与 `ROADMAP.md`
4. 迁移中发现的隐性契约追加到对应任务文档的「隐性契约」小节，禁止只写在 commit 里
5. `npx ng build` 全量通过 + `npx ng test --coverage` 达标 + `node scripts/selfcheck.mjs` PASS 是每个任务收尾的固定动作

