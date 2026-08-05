/**
 * @file jest.setup.js
 * @description Jest 的全局设置脚本，在所有测试运行之前执行。
 * @modification
 *   - [修复]: 使用 require 语法（Jest 以 CJS 模式运行，不支持顶层 import）。
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
require('@testing-library/jest-dom');
