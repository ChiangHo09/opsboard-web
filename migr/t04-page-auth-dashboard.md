# T04：登录页与仪表盘

> 对应 `MIGRATION_PLAN.md` 2.3.1~2.3.2 · 前置 T03 · 预估 2 人日

## 状态

- [ ] 2.3.1 登录页（含 challenge/PoW/Honeypot/ReAuth）
- [ ] 2.3.2 仪表盘（StatsOverview + MaintenanceCalendar + RecentActivities）

## 前置依赖

T03 完成。登录页依赖 T01 的 AuthService 与拦截器联调。

## 目标与验收

| 目标 | 验收标准 |
|---|---|
| 登录全链路可用（challenge → PoW → 提交 → token 入库 → 跳 dashboard） | 真实后端联调通过 |
| **登录失败后二次登录成功** | 输错密码一次，再用正确密码登录成功 |
| 蜜罐字段不外显 | 视觉走查 |
| 会话过期覆盖层 | 手动清除 token 触发 401 → 覆盖层出现、原树卸载 |
| 仪表盘三卡片数据渲染 | 与 react-web 同账号数据一致 |

## 实施步骤

### 1. 登录页（2.3.1）

参照 `react-web/src/app/login/`（含 `HoneypotInfo.tsx`），按以下顺序实现：

1. **Challenge 流程**：进页面即 `GET /auth/challenge`；**challenge 一次性消费——任何失败（密码错、PoW 错）后必须重新拉取**，否则出现「第二次登录永远报密码错误」（历史 bug，已修复，迁移不得回退）
2. **PoW**：sha256Hex 计算逻辑平移（对照 `utils/crypto.ts` 或登录页内实现），与后端难度校验对齐
3. **Honeypot**：隐藏表单字段（`HoneypotInfo`），提交原样携带，字段名与后端一致
4. **提交**：`POST /auth/login`，成功后 AuthService 存 user/permissions（保持与 react-web `AuthContext` 相同的存储字段），跳转 `/app/dashboard`
5. **ReAuthModal**：对应 react-web `components/ReAuthModal.tsx`，601/reauth 错误码触发；确认后端错误码与响应结构（t09 契约比对兜底）
6. 会话锁定：`isSessionLocked` 时渲染锁屏（`POST /auth/lock` / unlock 链路）

### 2. 仪表盘（2.3.2）

参照 `react-web/src/app/app/dashboard/`：

- `StatsOverview`：三张统计卡片（API：dashboard 相关 v1 路由）
- `MaintenanceCalendar`：日历卡片；第三方日历库（react 版用了什么就用什么对位，未定则先用简单月历自实现，标注待确认）
- `RecentActivities`：状态 Chip + 日期 `YYYY/MM/DD`；**复刻状态→颜色映射**（对照 `components/ui/Chip.tsx`）

## 隐性契约

- challenge 一次性消费 + 失败重拉（上表验收第 2 条是回归测试点）
- 登录请求与 challenge 请求必须被拦截器跳过 Bearer 注入（未登录态）
- 生产环境不打印任何 token/凭据到 console（M3/M9）

## 证据

（完成后填写：登录成功/失败/PoW/重拉 challenge 的 curl 记录、仪表盘对比截图）

## 回退

新增文件按文件回退；若 PoW/challenge 联调失败，先比对后端 `api/auth/v1` 处理函数逐字段核对，禁止凭猜测改前端逻辑（调试纪律见根 AGENTS.md）。
