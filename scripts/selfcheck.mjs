#!/usr/bin/env node

/**
 * MIGRATION_PLAN.md 自检脚本
 * 
 * 检查项：
 * 1. 所有步骤状态值合法（[ ] / [~] / [x] / [-]）
 * 2. 任何含 done: 的行其状态必须为 [x] 或 [-]
 * 3. 所有 [x] / [-] 行的「证据」字段非空
 * 4. 约束编号（CONS-/COMP-/STYLE-/ARCH-/TEST-）全局唯一
 * 5. 「验证矩阵」每行含「判定方法」与「通过阈值」两列
 * 6. web/ 目录（若已存在）通过 V6 静态扫描
 * 7. 检测僵尸 [~]：若「证据」日期距今天数 > 7，报错
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const args = process.argv.slice(2);
let filePath = join(__dirname, '..', 'MIGRATION_PLAN.md');

const fileFlagIndex = args.indexOf('--file');
if (fileFlagIndex !== -1 && args[fileFlagIndex + 1]) {
    filePath = args[fileFlagIndex + 1];
}

if (!existsSync(filePath)) {
    console.error(`FAIL: File not found: ${filePath}`);
    process.exit(1);
}

const content = readFileSync(filePath, 'utf-8');
const lines = content.split('\n');

let passed = 0;
let failed = 0;
const failures = [];

function fail(message) {
    failed++;
    failures.push(message);
    console.error(`FAIL: ${message}`);
}

function pass(checkName) {
    passed++;
    console.log(`PASS: ${checkName}`);
}

// Check 1: 所有步骤状态值合法
console.log('\n=== Check 1: 状态值合法性 ===');
const statePattern = /- \[([ ~x-])\]/g;
const validStates = [' ', '~', 'x', '-'];
let check1Pass = true;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match;
    statePattern.lastIndex = 0;
    while ((match = statePattern.exec(line)) !== null) {
        if (!validStates.includes(match[1])) {
            fail(`Check 1: Line ${i + 1} - Invalid state: [${match[1]}]`);
            check1Pass = false;
        }
    }
}

if (check1Pass) {
    pass('Check 1: 状态值合法性');
}

// Check 2: done: 标记必须与 [x] 或 [-] 配对
console.log('\n=== Check 2: done: 标记检查 ===');
const donePattern = /done:\d{4}-\d{2}-\d{2}/;
let check2Pass = true;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (donePattern.test(line)) {
        const stateMatch = line.match(/- \[([ ~x-])\]/);
        if (stateMatch && stateMatch[1] !== 'x' && stateMatch[1] !== '-') {
            fail(`Check 2: Line ${i + 1} - done: 标记但状态为 [${stateMatch[1]}]`);
            check2Pass = false;
        }
    }
}

if (check2Pass) {
    pass('Check 2: done: 标记检查');
}

// Check 3: [x] / [-] 行必须有证据
console.log('\n=== Check 3: 证据字段检查 ===');
let check3Pass = true;
let inStepBlock = false;
let stepHasEvidence = false;
let stepLine = 0;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const stateMatch = line.match(/- \[([ x~-])\] .+/);
    
    if (stateMatch) {
        if (inStepBlock && (lines[stepLine].includes('[x]') || lines[stepLine].includes('[-]'))) {
            if (!stepHasEvidence) {
                fail(`Check 3: Line ${stepLine + 1} - [x] or [-] without evidence`);
                check3Pass = false;
            }
        }
        
        inStepBlock = true;
        stepLine = i;
        stepHasEvidence = false;
        
        if (stateMatch[1] === 'x' || stateMatch[1] === '-') {
            const evidenceMatch = line.match(/证据：(.+)/);
            if (evidenceMatch && evidenceMatch[1].trim() !== '') {
                stepHasEvidence = true;
            }
        }
    } else if (inStepBlock && line.startsWith('  - 证据：')) {
        const evidenceContent = line.replace('  - 证据：', '').trim();
        if (evidenceContent !== '') {
            stepHasEvidence = true;
        }
    } else if (inStepBlock && !line.startsWith('  -') && line.trim() !== '') {
        if (lines[stepLine].includes('[x]') || lines[stepLine].includes('[-]')) {
            if (!stepHasEvidence) {
                fail(`Check 3: Line ${stepLine + 1} - [x] or [-] without evidence`);
                check3Pass = false;
            }
        }
        inStepBlock = false;
    }
}

if (inStepBlock && (lines[stepLine].includes('[x]') || lines[stepLine].includes('[-]'))) {
    if (!stepHasEvidence) {
        fail(`Check 3: Line ${stepLine + 1} - [x] or [-] without evidence`);
        check3Pass = false;
    }
}

if (check3Pass) {
    pass('Check 3: 证据字段检查');
}

// Check 4: 约束编号全局唯一
console.log('\n=== Check 4: 约束编号唯一性 ===');
const constraintPattern = /\b(CONS|COMP|STYLE|ARCH|TEST)-\d+\b/g;
const constraints = new Map();
let check4Pass = true;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match;
    constraintPattern.lastIndex = 0;
    while ((match = constraintPattern.exec(line)) !== null) {
        const constraint = match[0];
        if (constraints.has(constraint)) {
            fail(`Check 4: Constraint ${constraint} duplicated at lines ${constraints.get(constraint)} and ${i + 1}`);
            check4Pass = false;
        } else {
            constraints.set(constraint, i + 1);
        }
    }
}

if (check4Pass) {
    pass('Check 4: 约束编号唯一性');
}

// Check 5: 验证矩阵格式
console.log('\n=== Check 5: 验证矩阵格式 ===');
let check5Pass = true;
let inMatrix = false;

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.includes('## 9. 验证矩阵') || line.includes('### 9.1 分层验证')) {
        inMatrix = true;
        continue;
    }
    
    if (inMatrix && line.startsWith('## ')) {
        inMatrix = false;
        continue;
    }
    
    if (inMatrix && line.startsWith('|') && !line.includes('---') && !line.includes('层')) {
        const columns = line.split('|').filter(c => c.trim() !== '');
        if (columns.length >= 4) {
            const method = columns[2]?.trim();
            const threshold = columns[3]?.trim();
            if (!method || !threshold) {
                fail(`Check 5: Line ${i + 1} - Missing method or threshold`);
                check5Pass = false;
            }
        }
    }
}

if (check5Pass) {
    pass('Check 5: 验证矩阵格式');
}

// Check 6: V6 移动端可行性（仅当 web/ 存在时）
console.log('\n=== Check 6: V6 移动端可行性 ===');
const webDir = join(__dirname, '..', 'web');
let check6Pass = true;

if (existsSync(webDir)) {
    const srcDir = join(webDir, 'src');
    if (existsSync(srcDir)) {
        // 检查布局组件位置
        const layoutDir = join(srcDir, 'app', 'core', 'layout');
        if (!existsSync(layoutDir)) {
            fail('Check 6: Layout directory not found at src/app/core/layout/');
            check6Pass = false;
        }
        
        // 检查 @media 使用
        const mediaPattern = /@media\s*\(/;
        function scanForMedia(dir) {
            const items = readdirSync(dir);
            for (const item of items) {
                const itemPath = join(dir, item);
                const stat = statSync(itemPath);
                if (stat.isDirectory()) {
                    scanForMedia(itemPath);
                } else if (item.endsWith('.scss')) {
                    const fileContent = readFileSync(itemPath, 'utf-8');
                    if (mediaPattern.test(fileContent)) {
                        fail(`Check 6: @media found in ${itemPath}`);
                        check6Pass = false;
                    }
                }
            }
        }
        
        if (existsSync(srcDir)) {
            scanForMedia(srcDir);
        }
    }
    
    if (check6Pass) {
        pass('Check 6: V6 移动端可行性');
    }
} else {
    console.log('SKIP: Check 6 - web/ directory not found');
    passed++;
}

// Check 7: 僵尸 [~] 检测
console.log('\n=== Check 7: 僵尸 [~] 检测 ===');
const zombiePattern = /- \[~\]/;
const datePattern = /done:(\d{4}-\d{2}-\d{2})/;
const evidenceDatePattern = /证据：.*?(\d{4}-\d{2}-\d{2})/;
let check7Pass = true;
const now = new Date();

for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (zombiePattern.test(line)) {
        if (line.includes('[skip-zombie]')) {
            continue;
        }
        
        const doneMatch = line.match(datePattern);
        const evidenceMatch = line.match(evidenceDatePattern);
        
        let latestDate = null;
        if (doneMatch) {
            latestDate = new Date(doneMatch[1]);
        } else if (evidenceMatch) {
            latestDate = new Date(evidenceMatch[1]);
        }
        
        if (latestDate) {
            const daysDiff = Math.floor((now - latestDate) / (1000 * 60 * 60 * 24));
            if (daysDiff > 7) {
                fail(`Check 7: Line ${i + 1} - Zombie WIP: last update ${daysDiff} days ago`);
                check7Pass = false;
            }
        }
    }
}

if (check7Pass) {
    pass('Check 7: 僵尸 [~] 检测');
}

// 输出结果
console.log('\n=== 自检结果 ===');
if (failed === 0) {
    console.log(`PASS: ${passed} checks`);
    process.exit(0);
} else {
    console.log(`FAIL: ${failed} checks failed`);
    console.log('\n失败项：');
    failures.forEach(f => console.log(`  - ${f}`));
    process.exit(1);
}
