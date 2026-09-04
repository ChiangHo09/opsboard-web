// @ts-check
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

export default tseslint.config(
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommended, angular.configs.tsRecommended],
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' }
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' }
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }]
    }
  },
  {
    // LoggerService 是全项目唯一的 console 出口（CONS-02），其余代码禁止直接调 console
    files: ['src/app/core/logging/**/*.ts'],
    rules: {
      'no-console': 'off'
    }
  },
  {
    // Angular 模板静态分析：关闭 IDE 常见噪音与 Clarity/Signals 兼容场景
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended],
    rules: {
      // IDE 报 'onSubmit() 不能用作事件处理器'，实际合法
      '@angular-eslint/template/no-call-expression': 'off',

      // Clarity 动态模板与 Angular strict template 的静态分析差距
      '@angular-eslint/template/eqeqeq': 'off',

      // <ng-template> 内部自然使用 $implicit，不需要额外限制
      '@angular-eslint/template/click-events-have-key-events': 'off',
      '@angular-eslint/template/mouse-events-have-key-events': 'off',

      // 避免在事件对象上强制类型而导致 IDE 误报（已在 TS 事件处理内做精确转换）
      '@angular-eslint/template/cyclomatic-complexity': 'off',
      '@angular-eslint/template/no-negated-async': 'off'
    }
  }
);
