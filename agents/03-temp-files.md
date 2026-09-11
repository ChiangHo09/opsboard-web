# 临时文件与生成产物

> 涉及临时文件/目录的创建、校验、清理、归档等操作时，**优先使用 JavaScript 脚本**（Node.js）实现，而非零散的 Bash 命令或手动操作。

## 目录约定

- 任务临时文件统一放入项目根目录下的 `.tmp/<task-slug>/`，**禁止**散落在业务目录。
  - `<task-slug>` 建议使用 kebab-case 的任务标识，如 `.tmp/2026-04-15-build-report/`。
- `.tmp/` **必须**加入 `.gitignore`；正式项目**不得**依赖 `.tmp/` 中的任何内容。
- 仅当工具、操作系统或单进程临时数据明确需要时，才使用系统临时目录（如 `os.tmpdir()`、`$TMPDIR`），其中**不得**存放交付物或需要跨会话复用的内容。

## 脚本能力优先（JavaScript）

- 脚本统一放置于 `scripts/tmp/`，命名清晰、职责单一，例如：
  - `scripts/tmp/ensure-tmp-dir.js` -- 确保 `.tmp/<task-slug>` 存在并返回路径
  - `scripts/tmp/clean-task-tmp.js` -- 清理指定任务的临时目录
  - `scripts/tmp/archive-deliverable.js` -- 将临时产物归档为可交付文件
- 脚本必须具备**幂等性**：重复执行不产生副作用、不误删非目标文件。
- 优先使用 Node.js 内置模块（`fs`、`path`、`os`、`crypto` 等），避免引入非必要的第三方依赖；如需新增依赖，须说明标准库/现有依赖为何不适用。

## 自动清理规则

- 任务完成后，可自动清理：
  - 本次会话创建的任务临时目录（`.tmp/<task-slug>/`）
  - 本次任务生成的、可重建的编译产物、缓存、中间文件
- **严禁**清空整个 `.tmp/` 目录，**严禁**删除任务开始前已存在、来源不明或属于其他任务的内容。
- 清理操作若删除超过 10 个文件或大于 10MB 数据，应先打印受影响清单，并在交付报告中说明范围。
- 调用 `scripts/tmp/clean-task-tmp.js` 属于**低风险操作**，在任务上下文中可直接执行，无需额外确认。
- 脚本行为若超出「清理本次任务产物」范围（如删除 `.tmp/` 本身、删除非临时文件），则视为红线操作（见入口 `AGENTS.md`），必须获得明确授权。

## 使用边界

临时文件仅用于：

- 中间计算、格式转换、预览生成
- 大文件分片处理
- 调试与诊断输出

**不得**用于：

- 持久化配置
- 生产数据缓存
- 跨任务状态传递

任何写入 `.tmp/` 的内容均视为**可随时销毁**，不提供恢复保证。

## 配套脚本：scripts/tmp/clean-task-tmp.js

```javascript
// scripts/tmp/clean-task-tmp.js
// 清理指定任务的临时目录 .tmp/<task-slug>/
// 用法: node scripts/tmp/clean-task-tmp.js <task-slug>
//   或: TASK_SLUG=xxx node scripts/tmp/clean-task-tmp.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const tmpDir = path.join(root, '.tmp');

function cleanCurrentTask(taskSlug) {
  if (!taskSlug) {
    console.error('Error: task-slug is required');
    process.exit(1);
  }
  const target = path.join(tmpDir, taskSlug);
  // 防逃逸：确保目标仍在 .tmp/ 之内
  if (!target.startsWith(tmpDir + path.sep) && target !== tmpDir) {
    console.error('Error: task-slug must not escape .tmp/');
    process.exit(1);
  }
  if (!fs.existsSync(target)) {
    console.log(`No tmp dir found for task: ${taskSlug}`);
    return;
  }
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`Cleaned .tmp/${taskSlug}`);
}

const taskSlug = process.env.TASK_SLUG || process.argv[2];
cleanCurrentTask(taskSlug);
```

## 配套 .gitignore 规则

```
# 临时文件与生成产物
/.tmp/
*.log
.DS_Store

# 依赖 / 构建产物（按需启用）
# node_modules/
# dist/
# build/

# 真实环境配置（禁止提交）
# .env
# .env.local

# 不含密钥的配置模板（允许提交）
!.env.example
!.env.*.example
```

- `.tmp/` 必须排除；交付物（如最终报告、构建产物）应落到正式目录，而非留在 `.tmp/`。
- `.env.example`、`.env.*.example` 等不含密钥的配置模板**允许**提交。

## 验证方式

脚本改动后须验证四项：正常清理、幂等（重复执行不报错）、防路径逃逸（`../` 被拒绝）、不误删其他任务目录。参考 `scripts/tmp/clean-task-tmp.test.js`。

## 文档与可追溯性

- 若临时文件处理逻辑被复用，应在「项目特有红线」或「实现原则」中记录关键约束。
- 临时文件逻辑发生变更时，应在 `ROADMAP.md` 的「最近验证」记录验证方式与结果。
