# 前端工程规范

本文是前端目录、代码和样式工程的主要维护位置。[前端 AI 入口](../frontend/AGENTS.md)
提供日常短规则；颜色、构图和动效参数由[视觉设计](visual-design.md)维护，资源轮廓与许可由[品牌规范](brand.md)维护。本文不重复维护这些值。

## 选择依据

项目保留 React、TypeScript、Vite、React Router、CSS Modules 与原生 Fetch。采用 app / pages / shared 三层，让 AI
按业务路由组定位代码，并用可执行检查限制容易漂移的边界。

| 选择       | 采用方式与权衡                                                                        |
|------------|---------------------------------------------------------------------------------------|
| 目录分层   | 按业务路由组聚合页面，真实跨组复用才下沉 shared；当前不增加更多架构层或空业务模块     |
| 样式体系   | 延续原生 CSS Modules 和语义变量，保留现有品牌、双主题、布局及交互                     |
| 格式与质量 | Prettier 负责格式，ESLint 负责 JS/TS 质量，Stylelint 负责 CSS；相互冲突的格式规则关闭 |
| AI 协作    | 短版 AGENTS.md、主题 Markdown 和统一检查命令；不依赖编辑器专属规则或会话记忆          |
| 状态与请求 | 延续现有本地状态、Context、外部会话订阅和 Fetch 内核；不引入新的状态或请求框架        |

依据：[FSD 最小结构及渐进采用](https://feature-sliced.design/docs/get-started/overview)、[Vite CSS Modules](https://vite.dev/guide/features.html#css-modules)、[Prettier 与检查工具分工](https://prettier.io/docs/integrating-with-linters)、[typescript-eslint 类型感知检查](https://typescript-eslint.io/getting-started/typed-linting/)、[Stylelint 标准配置](https://stylelint.io/user-guide/get-started/)
。这些资料支持工程能力，项目具体目录和例外由本文件规定。

## 目录与依赖

```text
frontend/src/
  main.tsx             首屏加载屏与动态启动
  vite-env.d.ts
  app/                 路由、Provider、访问守卫
  pages/
    home/              独立公开首页
    account/           应用主页、认证、个人中心、会员及组内共享逻辑和样式
    users/             管理员用户列表、权限展示和列表请求
    not-found/         404
  shared/
    api/               请求内核、跨页面 API 与 DTO
    auth/              会话订阅、当前用户 Context 与 Hook
    account/           跨路由组复用的会员展示映射
    layout/            Shell、PublicHeader 及其 CSS Module
    ui/                Brand 等共享展示组件
    lib/               已复用的日期工具、外观偏好
  styles/              全局入口、变量、基础元素和通用控件
```

- `main.tsx` 先展示首屏加载屏，再动态导入 `app/mountApp.tsx` 完成外观、国际化和 React 挂载；全局样式仍仅由 main.tsx
  引入。加载屏与页面的状态衔接见[加载动画](loading-animation.md#首次进入与语言切换2026-10-26)。
- app 可以依赖 pages、shared；pages 可以依赖 shared；shared 不得依赖 app、pages。
- pages 的业务路由组互不依赖。同一组内的多个页面可共享 Hook、组件和样式，例如账号与会员页面共用账号数据读取逻辑。
- 共享层可以有明确业务语义，例如会话、会员标签；不把所有逻辑塞进 utils、common 或一个超大组件。
- 页面私有请求、类型、状态及样式留在本组。只有已经跨组使用的 API 和 DTO 才进入 shared/api。
- 路由组目录使用小写短横线名称。组件文件与导出使用 PascalCase；普通 TS 文件使用 camelCase；Hook 使用 useXxx；组件旁放同名
  CSS Module，组内共用样式用主题名称。
- 跨目录使用 `@/`，同目录和子目录使用 `./`；禁止父级相对路径。Vite 与 TypeScript 使用同一个 src 别名，不引入全站 barrel
  export。
- ESLint 根据现有 pages 子目录生成静态导入边界配置；新增路由组自动纳入。动态模块加载也必须遵守相同方向，由评审核对。
- 当前不设 features/entities/widgets 等空层。新业务先放入对应路由组，出现真实复用再调整归属，不预建训练、饮食或 AI 的占位代码。

## React、TypeScript 与请求

- 一个组件承担一个明确职责；共用相同行为和内容的界面保留一个组件，例如认证页面通过 mode 区分登录和注册。不要只因文件行数增加而机械拆分。
- 组件使用具名导出。Props 使用明确类型；可局部推断的返回值不强制重复标注。保持 strict、未使用变量和参数检查，类型使用 type
  导入。
- 外部数据从 unknown 或明确 DTO 边界进入；不得用 any、双重断言或整文件规则豁免掩盖类型问题。现有 JSON
  泛型请求是接口类型边界，不等同于运行时数据校验。
- 账号表单的 FormData 字段由声明的文本/密码控件提供，字符串断言限于该边界；引入文件输入时必须重新缩窄类型。
- 状态放在最近共同使用者处，派生值在渲染时计算。Effect 仅同步外部系统；取消过期请求，清理事件、计时器和动画帧，保持 StrictMode
  下可清理、可重复执行。
- 自定义 Hook 接收 DOM Ref 时，参数使用 `xxxRef` 或 `ref` 命名，保留明确的 `RefObject` 类型。当前 React Hooks 检查器按名称辅助识别
  Ref；2026-11-09 阅读页的 `track` 参数在 Effect 中测量 DOM 时被误判为修改 Hook 入参，改为 `trackRef` 后定向 ESLint
  通过，无需禁用不可变性规则或改变动画行为。
- 自定义 Hook 返回给调用方合并或转发使用的 Ref 时，返回稳定的回调 Ref 而非内部 `RefObject`；调用方不要在渲染或回调中直接写 `hook.ref.current`，否则会触发 `react-hooks/immutability` / `react-hooks/refs`（2026-12-15 `useCircleHover` 排查）。
- 分步表单以 `key` 按步骤重新挂载时，原触发按钮随旧表单卸载，焦点会落回页面开头；切步后应主动聚焦新步骤的首个字段。若导航发生在提交仍忙碌期间，
  `fieldset disabled` 会让聚焦静默失败，需等忙碌状态结束后再聚焦（2026-10-30 Welcome 资料步骤排查结论）。
- `react-hooks/purity` 也会检查组件体内定义、由事件处理器调用的嵌套函数：`performance.now()`、`Date.now()`
  等非纯调用会报错。把计时与轮询等待抽成模块级函数，组件内只调用，不添加规则豁免（2026-11-13
  `JioTrustMenu` 确认选择后等待新值绘制）。
- Promise 使用 await 或明确的失败处理。只有被调用函数内部已经处理失败时才使用 void；不要用 void
  作为忽略错误的修复手段。参考 [React Effect 清理](https://react.dev/reference/react/useEffect)。
- 使用 `queryCache` 的数据 Hook 可以在渲染期同步读取 `readQuery` 避免首帧骨架闪烁，但不要在 `useEffect` 中因 `readQuery(key)?.fresh` 提前 `return` 而跳过写入组件本地状态；直接调用 `fetchQuery`（未传 `force` 时新鲜命中会零网络返回）把结果水合进本地 state，并在失败回退时优先保留同路径已加载的 `previous.data`，防止页面静置超过 `maxAgeMs` 后因重新渲染（如窗口重新聚焦）丢失数据并永久卡在骨架加载态（2026-12-15 排查）。
- 原生 fetch 仅允许出现在[请求内核](../frontend/src/shared/api/client.ts)。页面调用语义明确的 API 函数，传递
  AbortSignal，不复制基础地址、授权、CSRF、刷新、超时和 ProblemDetail 解析。
- 保留现有路由、API 路径、DTO、浏览器存储键和品牌地址。认证请求内核当前同时承担会话协调，目录整理不重写该机制；前端权限展示不能代替后端授权。
- VITE_* 是公开构建配置，只能放可公开值。已使用变量在 vite-env.d.ts 声明；访问令牌保留内存中，不写入 localStorage、日志或验收文件。
- 文案描述真实状态，保留加载、失败、空数据、无权限、禁用和重试。优先使用 button、a、label 等原生语义，保证键盘操作、焦点、表单反馈和辅助说明。

## 样式工程

- [全局入口](../frontend/src/styles/index.css)只在 main.tsx 加载，顺序为本地字体、tokens、base、controls。组件只导入相邻 CSS
  Module，防止任意页面加载全局样式。
- [变量文件](../frontend/src/styles/tokens.css)集中维护主题、字体层级、间距、圆角、公共尺寸、公共缓动和响应式覆盖；基础定义及主题覆盖保留现有变量名。
- base 管理根元素、基础排版、字体继承和基础元素；controls 管理现有按钮、输入框、品牌类、标签、状态与少量工具类。避免新增跨页面的无归属全局选择器。
- CSS Module 类名 camelCase，自定义属性 kebab-case。局部变量可组合或覆盖已有变量；局部列宽、特殊转角、断点、隐藏辅助内容和局部动效不要求全部提升为全局
  Token。
- 普通控件的颜色、尺寸、圆角与位移过渡遵循[系统过渡标准](visual-design.md#系统过渡标准)，分别复用
  motion-feedback、motion-resize、motion-move、motion-press 和
  ease-out；通用变量集中维护，按钮颜色和位移参数由对应变量共享，不为新增控件另写时长和缓动。已确认的专用动画、等待时间与显隐停留继续按对应主题规范维护。
- 普通样式引用语义颜色，不写十六进制、命名色或 rgb/hsl 等字面颜色函数。允许 currentColor、transparent 和基于变量的
  color-mix；新增颜色在 tokens 中定义，并核对明暗主题。
- 组件通过 :global 引用现有全局品牌、主题和通用控件是有意的兼容边界，不借此定义新的全局通用参数。注册属性和局部动画保留在所属组件模块。
- JSX 不使用 style 属性。运行时指针动效可通过 style.setProperty 更新明确命名的动态 CSS 变量；页面固定样式仍归 CSS。
- 共享 `Button` 的 `.button[data-button-motion]` 用 `position: relative`
  建立填色动画容器；输入框内的显隐等按钮需要绝对定位时，由外层局部容器负责定位，保留按钮自身的相对定位。仅给按钮追加单一页面类的
  `position: absolute` 会被更高优先级的共享规则覆盖，导致按钮落入文档流（2026-11-12 密钥显隐按钮截图与源码定位）。
- `styles/controls.css` 已将基础 `button` / `.button` 及其交互态降权为 `:where(button, .button)` 零优先级默认规则，使页面自定义的单一类名可直接覆盖圆角、内边距与交互背景；既有 `.container .cardButton` 等复合选择器继续兼容保留，若自定义按钮使用原生 `<button>` 仍需显式覆盖不需要的默认状态（2026-12-02 优化，更新 2026-11-24 记录）。
- 普通声明禁止 !important。controls 中减少动态偏好的既有覆盖是有说明且局部关闭规则的例外；其他新增豁免必须说明实际原因并保持最小范围。
- 公共动画规则用 animation 简写、再由逐项规则覆盖 animation-delay 等长属性时，公共选择器列表用 `:where()` 而非 `:is()`。
  `:is()` 取列表中最高优先级，会让公共简写压过逐项长属性，使延迟归零（2026-11-04 头像菜单退出登录与身份行因此失去错拍入场）。
- 保留现有媒体查询写法。Stylelint 关闭与 Prettier 重叠的空行规则、对组件变体易误报的降序优先级检查及强制缩写，不强制重排声明。
- 单列 `display: grid`（隐式 `auto` 轨道）与响应式切回单列时的 `grid-template-columns: 1fr`（等价 `minmax(auto, 1fr)`）都会按子项 `min-content` 撑宽容器；当内部包含 `SegmentedControl`（自然宽度由 `max-content` 决定且依赖真实父宽触发 `data-compact`）或 `white-space: nowrap` 行时，会把手机端整页撑出横向溢出。页面与卡片的主网格及移动端单列媒体查询应显式写 `grid-template-columns: minmax(0, 1fr)` 与 `min-width: 0`，避免仅靠外层裁切掩盖问题（2026-11-30 宣传页手机端过宽排查）。
- 修改样式须核对深浅主题、320px 手机至桌面、键盘焦点、触摸、减少动态及已有页头交互；不要将本次结构整理变为视觉重设计。

## 格式与检查

Prettier 固定两空格、单引号、无分号、100 列目标宽度、LF，配合前端 EditorConfig 和文本 Git 属性。100 列是排版目标，不是内容必须截断的长度限制。

格式化覆盖前端源码、检查配置、测试与前端 Markdown。public 下字体、许可和品牌资源、原有 index.html
入口元信息、锁文件和构建产物不参与批量格式化，避免机械修改现有资源或生成内容。

测试替身与回归脚本也受 Prettier 检查。排查 CI 时先确认最早失败的步骤；单独回归用例通过不代表 `format:check` 通过。2026-10-27
OAuth 测试替身曾因返回对象换行不符合格式要求阻断 CI，可用 `pnpm exec prettier --check tests/oauth.test.mjs`
定向复现，再只格式化该文件。

排查 CI 的 CSS 检查失败时，注意 Stylelint 要求普通注释前留空行；Prettier 和生产构建通过不代表满足该规则。2026-10-27
的登录动效与内层滚动条注释均曾触发此检查，修复时保留规则，仅调整对应空行。

`length-zero-no-unit` 同样检查 `var()` 的回退值，定位属性应写 `var(--validation-x, 0)`，不能写 `0px`。2026-10-27 字段气泡的
top / left 回退值曾导致 CI 失败；排查此类问题时只修正零值单位，不放宽检查规则。

删除选择器列表中的一项（如 `.identity, .section` 只剩 `.section`）后，剩余选择器可能与文件后部的同名规则重复，触发
`no-duplicate-selectors`；2026-10-30 个人主页重构曾因此留下错误，Prettier 与 `git diff --check` 都不会发现。修改 CSS 后可用
`pnpm exec stylelint "src/**/*.css"` 快速复核，修复时合并两条规则，保持计算样式不变。

前端页面小改动默认不运行编译、构建或测试，完成后只做本地提交、不自动推送；用户本地验证，出现问题再修复。推送等待用户明确指令，推送目标与版本同步分别遵循[Git 协作](git-workflow.md)
和[版本管理](versioning.md)。以下是需要构建时可用的命令，不是小改动的默认步骤：

```sh
pnpm build
```

| 命令                | 用途                                                 |
|---------------------|------------------------------------------------------|
| pnpm format:check   | 只检查格式                                           |
| pnpm typecheck      | 开发中快速检查类型                                   |
| pnpm lint           | 类型感知 ESLint、Hooks、导入边界和请求/样式入口      |
| pnpm lint:css       | CSS 标准、颜色来源及 important 规则                  |
| pnpm test:standards | 使用 Node 原生测试调用真实 ESLint/Stylelint 的正反例 |
| pnpm build          | 类型检查与生产构建                                   |
| pnpm check          | 格式 → ESLint → Stylelint → 规范测试 → 构建          |

推送后 CI 执行完整 pnpm
check；明确要求本地检查或排查失败时复用同一组命令，不把它们作为每次页面小改动的前置流程。规范测试验证工具确实拒绝反例，不以字符串匹配假装架构检查。当前无障碍检查依靠语义代码评审与浏览器验收；eslint-plugin-jsx-a11y
当前发布包的 peer 范围未声明支持项目 ESLint 10，不强装、不绕过兼容约束。

## AI 工作与验证

每次任务先读入口及相关主题文档，核对代码、配置和脏工作区；明确最小修改与成功标准，再执行并验证。优先维护已有实现，不为未来需求添加抽象或配置。

修改检查配置时补充有意义的正反例；修改业务行为时建立复现与相应行为验证。结构和格式修改以导入检查、构建及浏览器前后回归为依据，不为纯搬迁添加镜像实现的测试或虚构覆盖率目标。

浏览器验收由用户进行，AI
仅在用户明确要求时执行，覆盖受影响路由及桌面/手机、深浅主题、键盘和减少动态。受控响应验证只说明前端状态与交互；真实后端检查须核对代理、响应及数据来源。真实写操作使用独立测试账号和隔离环境，无法执行时明确记录，不把历史成功当作当前结果。

发布前的真实账号、数据库、Cookie 与部署验收仍遵循[测试说明](testing.md)。

## 国际化

语言状态、资源归属、类型、错误渲染和渐进迁移统一见[国际化架构](internationalization.md)。新增页面按其实际迁移状态标记内容语言；前端
check 包含 test:i18n，翻译资源与工程规范一起检查。
