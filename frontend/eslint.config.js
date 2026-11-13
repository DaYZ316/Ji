import { readdirSync } from 'node:fs'
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier/flat'
import { defineConfig, globalIgnores } from 'eslint/config'

const sourcePatterns = [
  { regex: '(^|/)\\.\\.(/|$)', message: '跨目录使用 @/ 别名；相对导入仅用于当前目录或子目录。' },
]
const restrictedImports = (...patterns) => ['error', { patterns: [...sourcePatterns, ...patterns] }]
const sourceSyntax = [
  {
    selector: "JSXAttribute[name.name='style']",
    message: '视觉样式放入 CSS Module；动态动效通过 CSS 变量更新。',
  },
  {
    selector: 'ImportDeclaration[source.value=/\\.css$/]:not([source.value=/\\.module\\.css$/])',
    message: '全局 CSS 只能由 main.tsx 加载一次，组件使用 CSS Modules。',
  },
]
const pageGroups = readdirSync(new URL('./src/pages', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

export default defineConfig([
  globalIgnores(['dist', 'public']),
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictedImports(),
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: '请求统一通过 shared/api/client.ts。' },
      ],
      'no-restricted-properties': [
        'error',
        ...['window', 'globalThis', 'self'].map((object) => ({
          object,
          property: 'fetch',
          message: '请求统一通过 shared/api/client.ts。',
        })),
      ],
      'no-restricted-syntax': ['error', ...sourceSyntax],
    },
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrictedImports({
        regex: '^@/(app|pages)(/|$)',
        message: 'shared 不得反向依赖 app 或 pages。',
      }),
    },
  },
  ...pageGroups.map((group) => ({
    files: [`src/pages/${group}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': restrictedImports(
        { regex: '^@/app(/|$)', message: '页面不得反向依赖 app。' },
        {
          regex: `^@/pages/(?!${group}(?:/|$))`,
          message: '页面路由组之间不得直接依赖；真实复用的内容放入 shared。',
        },
      ),
    },
  })),
  {
    files: ['src/main.tsx'],
    rules: { 'no-restricted-syntax': ['error', sourceSyntax[0]] },
  },
  {
    files: ['src/shared/api/client.ts'],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
  },
  prettier,
])
