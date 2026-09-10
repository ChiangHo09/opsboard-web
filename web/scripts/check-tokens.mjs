import fs from 'node:fs';
import path from 'node:path';

const __fileUrl = new URL(import.meta.url);
const __filePath = process.platform === 'win32'
  ? __fileUrl.pathname.replace(/^\/([A-Za-z]:)/, '$1')
  : __fileUrl.pathname;
const webRoot = path.resolve(path.dirname(__filePath), '..');
const srcRoot = path.join(webRoot, 'src');
const clrCss = path.join(webRoot, 'node_modules', '@clr', 'ui', 'clr-ui.min.css');

const refs = new Map();
const defined = new Set();

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(ts|scss|css|html)$/.test(e.name)) yield p;
  }
}

for (const file of walk(srcRoot)) {
  const s = fs.readFileSync(file, 'utf8');
  for (const m of s.matchAll(/var\((--[a-zA-Z0-9-]+)/g)) {
    refs.set(m[1], (refs.get(m[1]) || 0) + 1);
  }
  for (const m of s.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) defined.add(m[1]);
}

for (const m of fs.readFileSync(clrCss, 'utf8').matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) {
  defined.add(m[1]);
}

const missing = [...refs.entries()].filter(([k]) => !defined.has(k));

if (missing.length > 0) {
  console.error('FAIL: 未登记的自定义属性引用（须先在 src/styles/_tokens.scss 定义）:');
  for (const [token, count] of missing.sort((a, b) => b[1] - a[1])) {
    console.error(`  ${token} ×${count}`);
  }
  process.exit(1);
}

console.log(`PASS: ${refs.size} 个 var() 自定义属性引用全部有定义`);
