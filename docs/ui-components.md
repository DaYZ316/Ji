# 全局基础组件

## 手机端下拉刷新（2026-12-08）

手机端（`< 768px`）统一在 [Shell](../frontend/src/shared/layout/Shell.tsx) 内 `<main id="main-content">` 首子节点挂载共享 `@/shared/ui/PullToRefresh`（[PullToRefresh](../frontend/src/shared/ui/PullToRefresh.tsx)），样式集中在相邻 CSS Module，在不包壳 `<main>`、不对 `<main>` 施加 `transform`（保留内部 `position: fixed` / `position: sticky` 控件及 `header:has(+ #main-content)`、`#main-content ~ footer` 兄弟选择器）的前提下为所有数据浏览与展示页提供原生式下拉刷新节点：

- **结构与布局（2026-12-10 优化；2026-12-18 改用圆形轨道环）**：改为锚定页头下方的 `position: fixed` `44px` 纯圆形浮标（`flush` 模式锚定 `--safe-top`，使用纯色 `--surface`、`1px --border` 与 `--shadow`，不显示文本标签，保留无障碍 `role="status"` 状态播报），通过 GPU 合成层 `translate3d` 跟手滑出（`MAX_PULL = 80px`、`THRESHOLD = 56px`）并随 `--ptr-progress` 旋转展开与 `CircleOrbitLoader` 同源的轨道环弧段，彻底消除下拉期间逐帧修改高度导致的整页重排；到达阈值点亮品牌橙并触发轻触觉提示（`navigator.vibrate(8)`，安全降级），松手保持 `HOLD_OFFSET = 56px` 播放 1800ms「一慢两快」节奏旋转（慢转 1 圈品牌橙 + 快转 2 圈主题墨色，衔接伸缩弧段，减少动态时显示静止品牌橙弧段），完成后闭合圆环并淡显对勾再弹性收起。
- **手势与触发边界**：仅在 `useIsMobile()` 成立、未由 Android 外壳提供原生下拉刷新（`window.JiShell?.hasNativePullToRefresh?.() !== true`）且页面未通过 `Shell.disablePullToRefresh` 或 `hideHeader` 关闭时激活；`touchstart` 先走零布局开销快路径，手指向上或横向滑动首帧立即卸载非 passive `touchmove` 监听交还合成线程滚动，通过 `requestAnimationFrame` 合批更新变量。页面滚动位于顶部（`scrollY <= 1`）、无打开中的对话框 / 交互式 Popover（排除常驻顶层的 `Toast.Viewport` `[data-toast-viewport]` 与覆盖滚动条 `[data-scrollbar-overlay]`，避免常驻 `:popover-open` 永久拦截全部页面手势）/ 小迹侧栏 / 页头展开浮层 / 软键盘、且触摸起点不在输入控件、底栏或可向下滚动的子容器内时才接管纵向下拉。认证、引导、骨架加载与编辑页（登录注册、Welcome、OAuth 补全、模型渠道配置、训练计划 / AI 规划、动作编辑、路由加载及守卫态）传入 `disablePullToRefresh`，`Shell` 会在 `<main>` 标记 `data-no-pull-refresh` 同步通知 Android 壳避免打断表单草稿；Android 壳内由原生 `PullToRefreshLayout` 接管顶部下拉并执行整页重载。
- **原地无闪烁刷新**：协调器 [pageRefresh](../frontend/src/shared/lib/pageRefresh.ts) 通过 `triggerPageRefresh()` 串联 [queryCache](../frontend/src/shared/api/queryCache.ts) 的 `invalidateAllQueries()` / `waitForInFlightQueries()`、`announceAiPlanRefresh()`、`ji:agent-data-updated` 与 `ji:pull-refresh`（`PULL_REFRESH_EVENT` / `usePullRefresh`），让已挂载的页面与全局用户状态在不重载文档、不清空现有视图的前提下原地刷新；桌面端（`>= 768px`）不挂载监听，`prefers-reduced-motion: reduce` 下取消过渡与循环旋转。

## 贴底抽屉弹窗（2026-12-07）

手机端或需要从视口底边贴边滑出的模态内容统一复用 `@/shared/ui/BottomSheet`（[BottomSheet](../frontend/src/shared/ui/BottomSheet.tsx)），样式集中在相邻 CSS Module：

- **结构与尺寸**：基于原生 `<dialog>` + `showModal()` 门户至 `document.body`，锁定背景滚动并保留退出过渡期内容；铺满视口宽度的贴底布局（`margin: auto 0 0`、`border-radius: var(--radius-large) var(--radius-large) 0 0`、`background: var(--surface)`、`box-shadow: var(--shadow-lg)`），最大高度受 `--mobile-keyboard-inset` 与顶部留白约束，默认顶部展示 `36×4px` 居中拖条（`--border-strong`，可通过 `showHandle={false}` 关闭），正文区支持纵向滚动与底部安全区留白（`--safe-bottom`）。
- **交互与动效（2026-12-10 增强跟手拖拽）**：沿用全局 `controls.css` 的 `dialog` / `dialog::backdrop` 遮罩淡入淡出与 `@starting-style` 离散过渡，抽屉位移采用 `--ease-sprint`；支持在顶部拖条、标题区及正文区顶部（`scrollTop <= 0`）向下 1:1 跟手拖拽并联动 `--sheet-backdrop-opacity`（向上反拉带最大 12px 阻尼；正文未滚到顶或向上滚动内容时自动让出原生滚动），松手拖拽超过高度 28% 或向下快甩（`> 0.55px/ms`）即顺势滑出关闭，否则以 `--motion-move` / `--ease-sprint` 弹性回弹原位；点击遮罩或按 `Escape` 触发 `onClose`，关闭后自动将焦点恢复到 `returnFocusTo`（默认打开前聚焦元素）；`prefers-reduced-motion: reduce` 下取消过渡。

## 术语解释与动作快速浏览浮层（2026-12-07 / 2026-12-10 扩展）

全站专业训练与营养指标（`RPE`、`RIR`、`1RM / e1RM`、`TDEE / 自适应 TDEE`、`EMA / EMA 趋势体重`、`PR`、`BMI`、`BMR`、`减载周 / Deload`、`有效容量 / 有效组`、`渐进超负荷`）及**动作名称**统一通过 `@/shared/ui/glossary` 接入斜体可点击触发与轻量解释/快速浏览浮层：

- **模块构成**：[词库与切分器](../frontend/src/shared/ui/glossary/terms.ts) 维护 11 项术语词库及最长匹配优先、带 ASCII 边界约束的纯函数切分器（`RPE` / `RIR` 支持将紧贴或水平空格分隔的刻度数字及区间如 `RPE9.5`、`RPE 8–9`、`RIR 1-2` 一并纳入高亮，且不跨行、仍拒绝拼接字母/下划线与多段版本号）；[动作名匹配器](../frontend/src/shared/ui/glossary/exerciseMatcher.ts) 基于 `GET /api/v1/exercises/index` 返回的官方与本人活跃动作名/别名（含 `V49` 补齐的高频无歧义别名）构建小写前缀树（官方名称 > 自建名称 > 官方别名 > 自建别名，最长匹配优先、英文单词边界与单英文词首字母大写防误伤），并支持在训练计划/训练/历史/战报/周进阶上下文中通过 `createScopedExerciseMatcher` 对当前已绑定的动作生成确定性语序变体与去修饰简称（仅在同一上下文映射唯一 `exerciseId` 时生效，避免一对多歧义）；由 [ExerciseIndexContext](../frontend/src/shared/ui/glossary/ExerciseIndexContext.ts) 与 [ExerciseIndexProvider](../frontend/src/shared/ui/glossary/ExerciseIndexProvider.tsx) 在登录会话中缓存并提供；双语文案注册在独立 `glossary` namespace（[中文](../frontend/src/shared/ui/glossary/locales/zh-CN.ts)、[英文](../frontend/src/shared/ui/glossary/locales/en.ts)）；全局单例宿主 [GlossaryProvider](../frontend/src/shared/ui/glossary/GlossaryProvider.tsx) 与 `ExerciseIndexProvider` 挂载于 [JioProvider](../frontend/src/app/providers/JioProvider.tsx) 的 `SessionJio` 内（公开与登录路由均有术语宿主，未登录不请求动作索引），并随路由切换自动关闭。
- **视觉与动效**：内联触发器 `GlossaryTerm` 与 `ExerciseTerm` 在「极简黑白 × 品牌燃橙」体系内采用双轨斜体可点击样式（2026-12-10 调整：指标术语 `.term` 使用高对比 `--ink` 粗斜体 `weight-bold`、等宽数字、`6% --ink` 极浅中性微胶囊底与底部 `1.5px` 品牌燃橙虚线刻度轨，悬停/聚焦/展开态收起虚线并切入 `--brand-soft` 暖橙柔底与 `--brand-ink-hover` 燃橙字、按下切入 `--selected` 与 `--brand-ink-active`，实底橙 PR 胶囊内重置为透明底并切换 `--on-primary` 虚线底轨；动作关键字 `.exerciseTerm` 使用品牌燃橙 `--brand-ink` 半粗斜体 `weight-semibold`、透明无底无下线，悬停/聚焦/展开态铺开 `--brand-soft` 柔底、按下铺开 `--selected`）；桌面端（`>= 768px`）基于原生顶层 `popover="manual"`（若触发词位于 `<dialog>` 内则就近门户到该 `<dialog>`）锚定在触发词上方或下方避让视口，使用 `--surface` / `--raised` 纯色层级与无边框浮层阴影（`border: 0`，复用全站浮层双层投影，无边缘高亮色条与左侧圆点）及 `@starting-style` / `allow-discrete` 成对过渡；手机端（`<= 767px`，`useIsMobile()`）直接复用共享 `@/shared/ui/BottomSheet`，带顶部拖条、全站遮罩与贴底边滑入/滑出动画；术语浮层 `.codeBadge` 采用 `--ink` 底 `--surface` 反色墨黑徽章配 `--brand-ink` 刻度标签，点击动作名触发词展示[动作快速浏览](../frontend/src/shared/ui/glossary/ExercisePreviewContent.tsx)（维持纯粹品牌燃橙 `--primary` 类别徽章、轮播进度激活段与主要肌群、`--brand-ink` 操作步骤序号，以及名称与英文副标题、自动轮播帧预览图、中性辅助肌群、器械/记录类型、关键要点与「查看完整详情 ↗」跳转入口，异常静默内联兜底不弹全局报错）；两者均支持 `prefers-reduced-motion: reduce`。
- **接入与边界**：应用业务页面（训练计划预览/阅读、训练执行页笔记与 PR 列表、周进阶卡片、周期工作台、训练历史、进度页 `e1RM` 趋势图、AI 练后战报及工具步骤结果）、公开首页及小迹 AI 对话正文（[JioMarkdown](../frontend/src/shared/jio/JioMarkdown.tsx) 通过 `rehypeGlossaryTerms` 在安全清洗后自动跳过链接、代码与 KaTeX 公式并映射 `<abbr>`）共用同一浮层；禁止将 `GlossaryTerm` / `ExerciseTerm` / `GlossaryText` 嵌套进 `<button>`、`<a>`、`<label>` 或 `<summary>` 等交互控件内部。实际双主题渲染与真机交互待用户本地浏览器验收。

## 服务来源列表（2026-11-17）

个人「大模型服务」与「系统模型服务」统一复用 `@/shared/ui/ServiceList` 的 `ServiceList`、`ServiceListItem` 与 `ServiceIconButton`。服务行以个人大模型服务现有样式为唯一基准：左侧服务标识，中间名称与模型标签同排、地址独占第二行，右侧当前使用状态与图标操作；选中底色、截断 Tooltip、窄屏重排、删除确认的成对切换和图标反馈均由共享组件负责。手机端操作移入整行底栏，当前使用状态或使用入口靠左，编辑与删除靠右；无地址的内置服务行传入 `inline`，保持单行并让使用 / 当前使用留在首行右侧（2026-11-19 用户要求）。页面通过标识、操作和确认插槽接入业务，不在组件内发请求或选择路由。编辑操作继续复用 `EditIconButton`，启用、删除和连接测试复用 `ServiceIconButton`；测试图标中间电波线为品牌橙色。

2026-11-04：动作详情页返回入口复用训练页面的 Back 胶囊，加载中与加载完成使用同一组件；箭头接替和底部填色在悬停或键盘聚焦时进入、离开时恢复。
`BackLink` 及样式位于 `shared/ui`，沿用双主题语义变量和减少动态设置。2026-12-10 起，全站返回按钮（共享 `BackLink`、登录/注册返回、动作来源返回、404/无权限返回及编辑页手机端取消返回）统一通过 `@/shared/lib/backNavigation` 优先调用 `navigate(-1)` 返回上一个站内路由页（以 `window.history.state.idx > 0` 判断），仅在无站内上一页历史（如新标签页直接打开）或刚退出登录跳转 `/login` 时回退到 `to` 指定路由，同时保留未保存离开确认（`usePageExitWarning` / `PageExitConfirmHost`）与新标签页打开语义。页面交互由用户本地体验。

## 刷新入口（2026-11-17）

`@/shared/ui/RefreshButton` 由系统渠道额度与 Flyway 迁移记录共用，从原 `pages/account/QuotaRefreshIcon` 迁入
`shared/ui`，避免页面路由组互相引用。属性为必填 `busy` 及其余原生按钮属性，`variant` 默认 `plain`（40px
透明操作区），`header` 复用页头图标按钮的 44px raised 圆底与橙色扩散填色；忙碌时禁用并设置
`aria-busy`，卸载时取消原生动画并移除监听，页面隐藏暂停，减少动态保持静止。Tooltip 文案与无障碍名称由调用方提供，图标姿态与视觉规范见[视觉设计](visual-design.md#大模型服务添加与编辑2026-11-12)。

## Tooltip 定位兼容（2026-11-17）

Radix Tooltip 的公开类型排除了 Popper 的 `onPlaced`，不能直接传该回调。共享 Tooltip 通过定位包裹层的样式变化更新动画原点，初次挂载安排一帧测量，卸载时清理观察器与帧回调；不修改依赖类型或通过断言绕过检查。

## 输入框说明与错误（2026-11-17）

输入框和文本域的填写说明统一放入 placeholder，聚焦后显示，失焦后隐藏。`FloatingField` 标签（含边框缺口）统一使用 `weight-bold` 与 `font-style: italic; font-synthesis: style;`，右侧内边距多留 `0.1em` 补偿斜体倾斜（2026-12-07 用户要求）。全局输入框、文本域与下拉入口的已输入文字统一使用 `weight-bold`（700，2026-11-25 用户要求）；全局输入框、文本域（含 `FloatingField`）与可搜索下拉展开后的 `searchPlaceholder` 占位文字统一使用二级文字颜色 `muted`（2026-11-22 用户要求）和 `weight-semibold`（600）。移除说明节点时同步清理 `aria-describedby` 引用及专属样式。

必填、格式和服务端字段错误同样显示在框内：`FieldFeedback` 与登录注册的校验通过共享 `FieldMessage` 放入对应 `FloatingField` 的反馈层，保留错误 ID、alert 与字段关联；未接入自定义校验的字段由 FloatingField 接管原生校验提示。报错触发不自动聚焦或转移当前焦点；需要时仅展开字段所在步骤或折叠区。有错时即使未聚焦，标题也保持上浮，边框及框内提示使用 negative；未聚焦时用错误文案替代可见读数，聚焦有值字段时恢复值以便修正，空字段继续显示错误，输入后清除。按 onetake 的因果和连续性原则，每次校验失败或重新提交都可再次触发轻微位移并回稳，提示淡入、清除反向淡出；减少动态禁用位移和过渡。页面介绍、业务状态和字数计数不作为填写说明处理。实际交互由用户本地验收。

## 文本域高度（2026-11-16）

全站文本域统一禁止拖拽调整尺寸，输入时保持固定高度，超出部分在框内纵向滚动。`styles/controls.css` 统一设置 `resize: none`、`field-sizing: fixed` 与 `overflow-y: auto`；普通表单由 `rows` 与页面的最小高度决定显示高度，不随内容增长。小迹消息输入框固定为两行，历史消息编辑框固定为三行。页面样式不再覆盖为可拖拽或按内容自动增高；保留文字选择、编辑、键盘与触摸滚动。

## 共享按钮动画（2026-11-04）

圆角胶囊与圆形按钮统一使用 `@/shared/ui/Button`，默认 `motion="expand"`：品牌橙从指针进入位置的小圆点扩散至整个按钮，离开时从同一位置收回；键盘可见聚焦以中心为起点。
2026-11-14 用户再次确认此效果为后续普通按钮的默认样式。承担按钮操作入口的路由链接使用同模块的 `ButtonLink`，
保留链接语义并复用相同扩散动画；动作详情的收藏与复制入口已接入。
全局不再为按钮内所有 SVG 叠加统一向右轻移，定向箭头使用下节共享接替动效，其余图标保留各自的交互。
`motion="rise"` 为自下向上填满，`motion="sweep"` 为自左向右填满，`motion="drop"` 为自上向下填满。带 AddIcon 的新增操作自动采用自上向下填充，纯文字添加按钮可显式使用 `motion="drop"`。箭头、加号和关闭图标沿用各自的动效。
`motion="fade"` 用系统颜色过渡让整块背景淡入和淡出，适用于需要整行同时高亮的菜单项。

动画层、双向过渡与明暗主题颜色统一由 `Button.module.css` 维护；`--motion-button-background` 可保留页面按钮的常态底色。禁用、
`aria-disabled` 和忙碌时不扩散，减少动态时直接切换。交互态非 `fade` 按钮宿主背景保持透明，由 `::before` 伪元素以
`@property` 注册的 `--button-fill-progress` 与 `--button-fill-color` 单层渐变（默认 `radial-gradient(circle farthest-corner ...)` 搭配 1px 边缘柔化，精确匹配进入点到最远角的距离）同时绘制常态底色与填充色，消除旧版 `clip-path: circle(150%)` 的超限空跑停顿及双层叠加圆角抗锯齿造成的白边与 `step-end` 跳变。`motion="fade"` 不含扩散层，不参与该切换。
Button 默认 `type="button"`，转发原生属性、ref 与事件；LoadingButton 复用
Button，并保留原生默认提交语义。已接入全站 LoadingButton
和动作大图关闭按钮；页头主题切换的方向填充及其他页面现有专属动画保留，后续普通按钮按此入口接入，不以全局伪元素强行覆盖所有原生按钮。

本轮定向格式、ESLint、Stylelint、前端生产构建、Java 25 跳过测试打包、文档链接与版本一致性检查通过；按用户要求保持
0.3.0，不运行本地测试或浏览器验收。

- 定位覆盖（2026-11-05 排查）：共享 `Button` 以 `.button[data-button-motion]` 设置 `position: relative`（两级选择器）。页面要把按钮改为
  `absolute` 等定位时，须用父级限定（如 `.historyRow .historyDelete`
  ）提高优先级，相应的悬停、触屏和减少动态覆盖也要同级限定；否则按钮会退回文档流另起一行。小迹历史删除按钮曾因此落到条目下方。
- 手机端触控反馈（2026-12-04，2026-12-10 改为即时非阻塞）：由 `shared/ui/touchHoverAction.ts`（在 `app/mountApp.tsx` 挂载）统一协调触控按压反馈。2026-12-10 起不再拦截 `click` 等待悬停动画播完，改为非阻塞生命周期：`pointerdown` 立即添加 `data-touch-hover` 与 `ji-touch-hover` 事件并配合触屏 `--press-scale: 0.97`（120ms `--motion-press`）提供即时按下质感；手指滑动超过 10px 立即取消高亮防止误亮；`pointerup` 放行原生 `click` 即刻触发路由或业务操作，并在约 120ms（或等待路由/主题视图过渡结束）后自动释放 `data-touch-hover`；带 `data-touch-hover-immediate=""`、`aria-expanded="true"` 或 `prefers-reduced-motion: reduce` 控件直接跳过不设置 `data-touch-hover`；各样式模块的纯 `:hover` 规则保持收拢在 `@media (hover: hover)` 内。桌面鼠标与键盘操作保持原样。

### 按钮变体、尺寸与宽度范围（2026-11-22）

`Button`、`ButtonLink` 与 `LoadingButton` 支持统一的语义变体、尺寸、宽度模式与形状属性，页面不再手写 `--button-background` 等变量覆写常见样式；变体和默认/自动宽度约束均放在 `:where()` 中，保留单类页面级变量覆写能力：

- **`variant`（默认 `primary`）**：
  - `primary`：系统反色主按钮（浅色黑底白字 / 深色白底黑字），悬停扩散品牌橙；保留继承 `:root` 变量以兼容存量页面局部覆写。
  - `secondary`：中性 `raised` 实底与 `ink` 文字，悬停扩散品牌橙，适合常规次要动作。
  - `accent`：品牌橙实底与白字，悬停扩散 `primary-pressed`，按下使用明暗主题各自的 `--button-accent-active`。
  - `brand-outline`：透明底 + 柔化橙色细边框 + `brand-ink` 橙字，悬停扩散品牌橙白字。
  - `brand-soft`：`brand-soft` 浅橙底 + `brand-ink` 橙字，悬停扩散品牌橙白字。
  - `outline`：透明底 + `border-strong` 中性细边框 + `ink` 文字，悬停扩散品牌橙白字。
  - `ghost`：透明底 + `ink` 文字，悬停铺开 `raised` 与 `brand-ink`，适合列表或卡片轻操作。
  - `danger` / `danger-soft`：危险实底（红底反色字，悬停与按下使用 `--button-danger-hover` / `--button-danger-active`）与危险次级（`raised` 底红字，悬停扩散红底反色字）；`disabled` 与 `aria-disabled="true"`（非加载中）统一退回禁用中性态，避免误触发品牌或危险描边。
- **`size`（默认 `md`）与宽度范围**：
  - `sm`：高度 `36px`（`--button-height-sm`，搭配 `shape="circle"` 时同样以 `--button-height-sm` 为直径），最小宽度 `4.5rem`（72px），最大宽度 `min(100%, 16rem)`。
  - `md`：高度 `--button-height`（≥44px），最小宽度 `6rem`（96px），最大宽度 `min(100%, 20rem)`。
  - `lg`：高度 `52px`（`--button-height-lg`），最小宽度 `7.5rem`（120px），最大宽度 `min(100%, 24rem)`。
- **`width`（默认 `default`）与 `shape`（默认 `pill`）**：
  - `default` 套用对应尺寸的 `[min-width, max-width]` 约束；`compact` 取消最小宽度限制；`full` 铺满容器宽度；`auto` 保留最小宽度并放开最大宽度至 `100%`。
  - `shape="circle"` 与仅含单个图形子节点的按钮（`:has(> :is(svg, [data-add-icon]):only-child)`）自动豁免胶囊最小宽度。
- **`LoadingButton` 联动**：忙碌态自动保持所属 `variant` 的底色、前景色与边框，`accent` / `danger` 自动切换为 `--loading-dot-on-accent`，`danger-soft` 使用 `negative` 加载点。

## 箭头接替动画（2026-11-16）

方向图形使用 `shared/ui/ArrowIcon`；带文字的左右箭头按钮统一使用 `shared/ui/ArrowButtonContent`，按原 Back 按钮的方式与文字换位：右箭头原先在文字右侧，悬停或键盘可见聚焦时从按钮右边界退出，新箭头从按钮左侧进入并停在文字左侧，文字向右让出图标宽度与间距；左箭头反向，退出左边界，新箭头从右侧进入并停在文字右侧，文字左移。补入箭头不能穿过按钮后又回到原图标位置。整个过程中按钮尺寸和文字宽度保持不变，移开或失焦后反向恢复，快速反向由 CSS 衔接当前进度。

纯图标按钮保留原落点，不移动不存在的文字；上下和斜向箭头继续沿自身方向跨按钮边界进出。按钮或操作链接负责裁切，不能在图标的小视窗内滚动接替。组件测量最近按钮、图标、文字宽度与间距，按 SVG viewBox 换算位移，在尺寸改变和悬停、聚焦时重新计算，卸载清理观察器与监听；可通过 children 保留现有 SVG 路径与线宽。

登录页 OAuth 按钮不使用统一箭头接替动画，保留按钮自身的箭头显隐和位移交互（2026-11-17 用户要求）。

位移复用 motion-move 与 ease-out；disabled（含父 fieldset）、aria-disabled 和 aria-busy 时不触发。减少动态时只显示静止的首枚箭头；图标本身 aria-hidden，按钮与链接保留原名称、焦点和行为。已接入返回、认证与资料提交、动作保存与详情、训练启动与阅读、分页与日历、小迹发送及方向入口。展开、折叠及状态图标继续用旋转或原有状态反馈，不作为方向导航接替。

本轮只做格式、源码和静态检查，未构建、运行测试或浏览器验收；实际视觉节奏由用户本地确认。

## 更多操作图标

训练计划、训练进行页和动作库的三点菜单共用 `MoreIcon`。中心实点默认用 `brand-ink`，触发器可通过 `--more-icon-accent` 适配高亮底色。图标读取按钮的 `aria-expanded` 处理旋转，菜单及按钮布局由调用侧维护。

## 文字按钮（2026-11-14）

普通无底色文字操作统一使用 `@/shared/ui/TextButton`，不再通过覆盖 `Button` 的填色动画实现。`TextButton` 默认
`type="button"`，直接转发原生按钮属性、事件及 ref；表单提交按需显式指定 `type="submit"`。图标作为 children 放在文字旁，颜色随文字继承。

组件统一使用至少 44px 点击高度、中等字重与 `nowrap` 排版；悬停、键盘聚焦及按下仅改变文字颜色（`tone="brand"` 使用高对比 `--brand-ink-hover` / `--brand-ink-active`），不填色、不缩放、不加下划线。
`TextButton`、`TextButtonLink`、`TextButtonAnchor` 支持 `tone`（默认 `muted`，可选 `brand` 品牌橙字、`ink` 深色正文、`danger` 危险红字）与 `size`（默认 `md` 14px，可选 `sm` 12px 紧凑标签字号）。
保留清晰键盘焦点、原生 disabled 及父 fieldset 禁用状态，减少动态时取消颜色过渡。页面的 className 只处理位置、宽度、间距等局部布局，不重复定义交互皮肤。
普通实底操作继续使用 Button / LoadingButton。文字样式的路由导航使用同模块的 `TextButtonLink`，页内锚点使用 `TextButtonAnchor`，两者保留链接语义并复用同一交互皮肤。选项、折叠、菜单及图标专属控件保持各自的状态与反馈。

已接入登录忘记密码、Welcome 跳过资料、训练跳过动作与组、共享动作浏览器清空筛选、AI 回到最新入口及公开首页「探索功能」。

```tsx
<TextButton disabled={busy} onClick={onSkip}>
  跳过
</TextButton>
```

## 折叠手风琴（2026-11-28）

问答与规则类折叠面板统一复用 `@/shared/ui/Accordion`（[Accordion](../frontend/src/shared/ui/Accordion.tsx)），样式集中在相邻 CSS Module，不再在页面各自维护展开状态与局部动画：

- **接口**：接收 `items: readonly AccordionItem[]`（`id`、`title`、`content`）、`defaultOpenIds`（默认 `[]`）、`multiple`（默认 `true`，设 `false` 为单开手风琴）、`headingLevel`（`'h2' | 'h3' | 'h4'`，默认 `'h3'`）、`size`（`'md' | 'lg'`，默认 `'md'`，`'lg'` 用于公开首页等宽松排布并适配 `--raised` 背景上的 `--surface` 切换章）及仅用于宿主布局的 `className`。
- **交互与成对下拉动画**：触发器采用全宽透明按钮与 `32px` 圆形几何 `+` 切换章，悬停与键盘聚焦时仅标题变为 `brand-ink`、右侧圆形切换章填充 `primary` 与白字，按压仅轻缩切换章，不叠加整体按钮底色或位移；展开 / 收起通过 `grid-template-rows`（`0fr ↔ 1fr`，`motion-resize`）、透明度（`motion-feedback`）、正文微位移（`-6px ↔ 0`，`motion-move`）与 `+` 旋转 `45deg` 成对过渡。
- **无障碍与减少动态**：使用 `useId()` 生成唯一 `aria-controls` / `aria-labelledby` 关联与 `role="region"`，收起态设置 `inert` 移出键盘焦点；`prefers-reduced-motion: reduce` 下取消全部过渡并直接呈现终态。已接入公开首页 `#faq`（迁移并移除原局部 `FaqToggle` 与 `.faqBody` 动画）与会员页 `/membership` 积分规则说明。

## 勾选组件（2026-11-14）

全站可交互的复选项统一使用 `@/shared/ui/Checkbox` 的 `Checkbox`，文字通过 `children` 提供，组件自身包含关联的 label，不再外套
label。`className` 用于标签容器的布局；其余原生 input 属性、事件和 ref 直接透传，支持 `checked` / `defaultChecked`、
`disabled`、`required`、`name`、`value` 与 `aria-*`。业务状态和变更回调继续由调用方维护，不增加内部状态。

外观采用 24px 圆形勾选框与至少 44px 高的整行点击区域，参考
[Gooey Checkbox](https://codepen.io/avstorm/pen/LYEobqZ) 的液滴扩散与画勾效果，使用现有主题色，不添加品牌名。
选中时圆心填充、六向液滴散开消隐并画出白色勾形，明暗主题一致；取消时反向收拢并擦除勾形。填充、液滴与勾形由同一个 CSS 注册进度变量驱动，快速反向衔接当前进度，初始选中不重播；
SVG 黏合滤镜按实例生成独立 ID，避免同页多个复选项互相引用。

选项文字统一使用 `ink`、15px 控件字号与 700 字重，避免继承页面的浅色辅助文字样式。参考
[Animated Task Checkbox](https://uiverse.io/MattiaCode-IT/wise-elephant-53) 的划线思路，选中时 1px 笔画从左向右划过文字，浅色主题使用黑色、深色主题使用白色，两端各超出文字 4px，取消时反向收回。
划线使用纯色背景绘制并按换行片段延续；减少动态时直接切换，禁用文字和划线沿用禁用色。

保留清晰的键盘焦点、错误与禁用状态，包括父 fieldset 禁用。颜色和双向过渡复用语义变量，减少动态时直接切换，高对比度模式回退原生复选框。
已接入动作筛选、动作编辑多选、训练提示音、小迹删除选项和加载预览；设置页的 switch 与 Markdown 只读任务列表保留各自语义。

```tsx
<Checkbox
  checked={checked}
  onChange={(event) => setChecked(event.currentTarget.checked)}
>
  显示已归档动作
</Checkbox>
```

## 分页组件（2026-11-03）

全站分页统一从 `@/shared/ui/Pagination` 具名导入 [Pagination](../frontend/src/shared/ui/Pagination.tsx)，样式集中在相邻
CSS Module。已接入动作库、系统动作管理、用户管理和数据库迁移记录，页面不再维护按钮、页码及手机重排的重复规则；页面的
pagination 类仅保留外边距或容器内边距。

组件保持受控：`page` 与接口 / URL 一样从 0 开始；`totalPages` 为总页数，`onPageChange(nextPage)` 将合法目标页交回页面。
`label` 提供当前列表的分页导航名称；`summary` 可选，用于现有总数说明；`disabled` 可同时禁止两个按钮，默认 false；`className`
仅用于宿主布局。请求、筛选重置、URL、滚动恢复及列表翻页动画仍由页面负责，不在组件内复制请求或状态。

首尾页禁用相应方向；总页数为 0 时显示“暂无分页”，第一页的两个按钮均禁用。当前页越界时仍显示真实请求页，下一页禁用，上一页直接返回最后一个合法页；若总页数也变为
0，上一页可回到 0。非法数字按 0 处理，不产生负页码或越界的翻页回调。使用原生 button、`type="button"`
、导航名称及页码变化的礼貌播报，保持键盘操作与焦点。

外观参考动作库现有分页：顶部细线分隔、raised 中性按钮、selected / brand-ink 悬停反馈、tabular-nums 页码、44px 最小命中高度；字重继承全局中文
600 / 英文 700。两端细箭头在悬停 / 聚焦时沿翻页方向轻移，离开反向恢复，减少动态保持静态。所有颜色和时长使用现有语义变量，兼容明暗主题。按组件实际可用宽度使用容器查询：不超过
40rem 时总数另起一行，不超过 24rem 时页码移到按钮上方，避免窄列表及英文文案溢出。

2026-11-03 页码优化（用户要求优化分页组件并应用于动作库）：上一页 / 下一页之间增加可点击页码，总页数不超过 7 时全部列出；超过时固定
7 个槽位，首页与末页常驻，当前页两侧各保留一页，其余以 `…` 省略（例如 `1 … 5 6 7 … 88`），翻页时行宽不变。当前页使用
`aria-current="page"` 与 button-background / button-foreground 主题反色，其他页码 muted 透明底，悬停或聚焦转 raised /
ink，离开还原，按下轻缩至 0.94；每个页码有“第 N 页”读屏名称，省略号对读屏隐藏。宽屏时“第 x / y 页”文字视觉隐藏但保留礼貌播报；组件宽度不超过
36rem（如手机及预览展开后的窄列）时隐藏页码，回到原有箭头加页码文字的布局，24rem 以下仍将页码文字移到按钮上方。点击页码沿用
`onPageChange`，当前页不重复回调，禁用时页码一并禁用。动作库、动作管理、用户管理与迁移记录共用同一组件，动作库翻页仍由页面负责动画与总页数保持。新增
`common.pagination.goTo` 中英文。仅运行 Prettier、Stylelint、ESLint、TypeScript 类型检查与 `git diff --check`，未构建、测试或浏览器验收。

既有分页的中文和英文文案迁移至 `common.pagination`
，路由组仅保留各自导航名称和业务总数；未新增语言。封装时完成格式、静态代码 / 样式、文档链接及差异检查；随后授权推送时修复预览
ref 解构，并通过完整 `pnpm check`（含测试及生产构建），见[测试说明](testing.md)。未运行浏览器验收，实际布局与交互由用户本地确认。

## 共享数据表格（2026-11-12）

管理型列表表格统一从 `@/shared/ui/Table` 具名导入 [Table](../frontend/src/shared/ui/Table.tsx)，样式集中在相邻 CSS
Module。视觉基准为用户指定的动作管理列表：`surface` 面板、`radius-panel` 圆角、52px 表头、64px 数据行、`border-strong`
表头分隔线、行悬停 `raised`、最后一列右对齐，数据行按 35ms 错拍淡入，减少动态时由全局规则关闭。

组件只提供表格框架与可访问名称：`label` 必填，渲染为视觉隐藏的 `caption`；`className` 仅用于宿主布局；`children` 仍是标准
`thead` / `tbody` / `tr` / `th` / `td`
，页面保留自己的链接、按钮、标签与内容样式。表头沿用 [base.css](../frontend/src/styles/base.css) 的原生 `th` 规格，不在页面重复。

767px 及以下隐藏表头，表格折为逐行字段列表；需要字段名的数据单元格提供本地化 `data-label`，组件以 `::before`
显示标签，未提供标签的单元格（身份、操作等）保持整行内容。用户管理与数据库迁移记录已接入，并移除各自重复的表格、手机重排与横向滚动样式；动作库 /
动作管理列表因预览、翻页动画与选择器布局保留自身网格实现，只作为视觉基准。本轮完成定向格式与静态检查，未构建、测试或浏览器验收。

## 对话框开关动画（2026-11-02）

对话框标题统一使用品牌橙色 primary（2026-11-02 用户要求），在全局 `dialog h2` 中维护，兼容明暗主题；资料编辑和退出确认共用此规则。

退出确认打开及退出请求期间，头像下拉菜单的“退出登录”保持 negative 底与 surface 文字高亮，不显示加载点；仅确认框内的退出按钮使用
LoadingButton 显示忙碌动画及读屏状态（2026-11-02 用户要求）。菜单入口在请求中禁用，取消确认后恢复普通交互和悬停反馈。

所有对话框打开和关闭都应有成对动画（用户明确要求）。原生 dialog 在 `styles/controls.css` 统一使用淡入、从下方 space-3 归位及
0.97 → 1 的轻微缩放，关闭时反向淡出、下移和缩小，遮罩同步淡入淡出；复用 motion-move（当前 300ms）与 ease-out。通过
`@starting-style` 与 display / overlay 的 allow-discrete 过渡，在 close ()
后仍保留顶层渲染直到退出完成，快速重新打开可从当前状态反向衔接，无需计时器。退出确认与资料编辑均直接沿用此规则；资料表单在关闭过渡期间保留内容，避免先变空框。新增对话框也应保留退出期间的内容。日期与数值选择浮层已有
popover 打开和关闭时的淡入淡出与位移过渡，继续保留其控件动画。不支持离散过渡的旧浏览器关闭时直接隐藏。

原生 popover 的常驻类应使用 `display: none`，仅在 `:popover-open` 设置 grid / flex；作者样式直接设置
`display: grid` 会覆盖浏览器的关闭隐藏规则，留下透明且可点击的菜单项。关闭态同时设置 `pointer-events: none`，
打开态恢复，避免离散退出过渡期间拦截点击（2026-11-16 动作三点菜单源码定位；实际交互待用户本地确认）。

退出阶段的布局必须保持稳定：`close()` 会立即移除 `[open]`，因此 flex-direction、网格、尺寸与间距等布局声明放在对话框常驻类上，
`[open]` 仅控制显示和动画目标状态。2026-11-02 用户截图反馈资料编辑框关闭时横向错排，源码确认 flex-direction 原本仅在
`[open]` 生效，现已移至常驻类；display 的离散过渡仍让 flex 显示保留到淡出结束。

减少动态时取消位移、缩放及遮罩动画，直接展示最终状态；动画不延迟焦点进入或阻塞按钮操作。此次仅做源码与差异检查，未运行构建、测试或浏览器验收，实际节奏由用户本地体验。

## 新增按钮图标（2026-11-01）

新增、添加内容的按钮在文字右侧复用 AddIcon。悬停和键盘可见聚焦时，品牌橙从上往下填满，离开或失焦时向上收回。原加号向上移出，下方加号向上补入，离开后反向恢复。填色使用系统 motion-feedback，加号使用 motion-move，缓动均为
ease-out。按下使用 primary-pressed。禁用或忙碌时停止动效，减少动态时直接切换底色并保持静态加号。带 AddIcon 的共享按钮、原生按钮及按钮链接均沿用此规则。

## 可搜索下拉选择（2026-11-01）

异步选项（2026-11-17）：`SearchSelect` 支持 `onOpen`、`loading`、`loadingLabel` 与 `loadingStyle?: 'dots' | 'shimmer'`（默认 `dots`），由业务在用户打开时或读取选项期间使用。`dots` 模式加载期间入口保留尺寸、焦点及现有值，中央使用共享三点动画；`shimmer` 模式复用共享 `Skeleton` 在 `--select-radius` 圆角容器内铺满低对比流光占位。加载期间统一设置 `aria-busy` 并播报等待说明，不弹出未就绪的列表，禁止重复打开和选择。Escape / Tab、失焦或外部点击取消展开意图，数据返回后只展开仍等待打开的下拉；普通下拉不传这些属性时沿用原行为。

下拉面板的外层负责圆角与裁切，内层选项列表负责滚动；选项行及高亮背景铺满面板可用宽度，不保留面板外围留白或逐项圆角，文字继续保留内边距。滚动条覆盖在面板内部并贴右边，不占用选项宽度，不另留两端缩进；覆盖层统一按滚动区和外层面板裁切，同边界的圆角框同步圆角，不延伸到选择框之外。

全站单选下拉统一使用 SearchSelect（2026-11-03 用户要求合并普通与可搜索模式），只通过 `searchable` 布尔参数控制搜索，默认
false，不再按选项数量切换实现。两种模式共用箭头、选项面板、键盘导航和开关动画；动作库的肌群与器械筛选显式开启搜索，其余现有入口默认普通选择。

下拉为空且未聚焦时，`FloatingField` 的标题显示在框内的提示位置。聚焦、展开、显示值或报错时标题上浮；清空并失焦后回到框内。禁用的空值选项用于原生表单的空值状态和必填校验；可用的空值选项可用于清除筛选、清空资料或交由 AI 决定。空值无默认选中高亮或键盘定位。业务必需的默认值和已保存的非空值按字段规则展示。

按钮模式可用 `selectedLabel` 缩短收起时的当前值，或显示加载、切换等业务状态。`popupClassName` 可让浮层按内容设置宽度；定位按浮层实际尺寸避让视口，宽于入口时靠入口右端对齐，尺寸变化后重新定位。

2026-11-12 用户确认两种模式只在能否输入搜索上有区别，外观以动作库“记录类型”的标准浮动标签字段为准：共用高度、圆角、描边、背景、字重、内边距与状态反馈；页面不再将可搜索模式单独改成实底标签按钮。“更多器械”复用同一
FloatingField 与字段宽度，`searchable` 不决定视觉样式。普通模式仍可通过键盘聚焦和选择，仅不接受文字输入。

2026-11-11 用户纠正：只有需要输入匹配的下拉才把文字输入作为可见控件，其余下拉不应出现文本光标。SearchSelect 改为由
`searchable` 一个开关决定形态：`true` 时渲染可输入、按选项文字过滤的输入框；默认 `false` 时渲染 `<button role="combobox">`
，点击只打开选项列表，不再显示插入符或允许选中控件文字。两种形态共用弹层、方向键定位、原生 select
表单值、必填校验与重置语义；按钮形态保留键盘焦点、Enter / 空格开合和 Escape 关闭。动作库肌群 /
器械、模型选择等显式开启搜索，其余下拉自动使用按钮形态；FloatingField 的标签上浮、边框高亮与禁用态同时覆盖两种控件。

`/training/plans/ai` 训练规划引导页于 2026-11-22 改为直接可点选的选项胶囊与整行选择卡，个人中心资料编辑中的训练目标与常用场景继续复用 SearchSelect。

2026-11-04 用户纠正：带建议选项的字段同样复用全局 SearchSelect，不用原生 datalist 绕过统一的主题、面板和交互。个人资料中的训练目标与常用场景已改用
SearchSelect；需要自由文本时选择“其他”后显示 FloatingField 输入，已有自定义值编辑时自动回显。本轮仅整理格式并审阅差异，未运行构建、测试或浏览器验收。

选项状态（2026-11-18，2026-11-22 用户调整悬停，2026-11-25 调整入口字重）：普通与可搜索下拉的入口文字使用 `weight-bold`（700），下拉全部选项统一使用 `weight-semibold`（600）。已选项使用 `primary` 橙底和 `button-hover-foreground` 白字，并以白色勾号标记。悬停、键盘定位未选项时背景保持不变，仅文字转为 `primary` 橙色（2026-11-22 用户要求）；已选项的橙底白字不随悬停变化。鼠标悬停只更新高亮。键盘导航或展开时定位已选项，可将对应选项滚入视野。离开列表或进入禁用项时只清除悬停或键盘导航反馈，已选项继续高亮。按压使用系统按压色，释放后恢复。背景与文字颜色共用 `motion-feedback` / `ease-out`，选项文字保持原位；触屏滑动不更新悬停导航，减少动态时即时切换。

开启搜索时，输入按选项显示文字做不区分大小写的包含匹配，仅选择已有选项，不创建自由文本值。关闭或失焦放弃搜索草稿，保留已选值；方向键导航、Enter
确认、Escape 关闭，支持中文输入法。禁用项不可选择，空结果明确提示。本轮调整未运行构建、测试或浏览器验收，实际体验由用户本地验证。

原生 select 仅作为不可见的表单值与校验载体，保留 name、change/input 事件、必填校验和表单重置，不再作为另一套可见下拉。FloatingField
的标签关联可见输入，外层 label 点击和原生校验焦点转交可见输入。方向键选择、Home / End 定位、Enter 确认、Escape / Tab
关闭；普通模式还支持空格打开或确认，搜索模式保留中文输入法。

面板首次打开后保留 DOM，以 data-open、display / overlay 离散过渡与原生 Popover 顶层能力完成淡入展开、淡出收起；关闭立即
inert / aria-hidden 并停止交互，动画结束前不卸载，快速反向操作从当前过渡衔接，减少动态直接切换。不支持 Popover
时使用同一固定定位面板。对话框内沿用最近 dialog 作为 Portal 宿主，窗口、滚动和输入宽度变化时重新定位，卸载清理监听、观察器与重置帧。

下拉动效（2026-11-13）：按 onetake 的因果与连续性原则，面板以靠近控件的一侧为缩放原点，从轻微压缩、向控件回收的位置展开；上翻面板同步反转原点与位移，关闭沿原路径收回。面板与
SVG 箭头共用 motion-move / ease-out，保留离散显隐及顶层退场过渡；选项继续整行铺满，选中勾以
SVG 连续绘制 / 回收。按用户同日纠正，面板不使用光影，外层改用 radius-panel
圆角，内部选项及滚动区沿面板圆角裁切；所有状态色引用双主题语义变量，键盘焦点可见，减少动态时即时切换。实际效果由用户本地体验。

下拉及其他局部滚动区显隐统一由全局 GlobalScrollbar 接管（2026-11-03 用户要求覆盖所有滚动条）：保留 options 的原生内容滚动，由
`nestedScrollbars.ts` 隐藏原生条并覆盖滑块，不再挂载独立
SelectScrollbar。显隐、悬停、拖动、聚焦和减少动态共用同一实现，完整规则统一见[全局滚动条](visual-design.md#全局滚动条)
。普通与可搜索下拉均自动接入，关闭 / inert 后停止交互。

滚动条 div 显式透明；选中、悬停与禁用选项样式均限定 `[role='option']`，避免误匹配滚动条自身的 data-active
状态而画出背景条（2026-11-03 用户纠正）。普通与可搜索模式使用同一滚动区及显隐逻辑。仅整理格式与审阅差异，未运行构建、测试或浏览器验收，实际体验由用户验证。

2026-11-03 器械筛选截图修复：带浮动标签的输入框由 FloatingField 的 fieldset / legend 统一绘制细边框和标签缺口，页面不要再给内部文本输入叠加整圈
focus-visible outline，否则会加粗边框并穿过标签。动作库的额外焦点轮廓仅保留给按钮、复选框及列表链接。错误态优先使用
negative，禁用态不受悬停覆盖；进入与离开沿用系统颜色过渡。2026-11-13
用户纠正：FloatingField 内的 SearchSelect 不再绘制自身 focus-visible 轮廓，聚焦高亮统一由 fieldset
边框与浮动标签承担，避免“更多器械”等字段出现内外两层橙色高亮；单独使用 SearchSelect 时的键盘焦点轮廓不变。此次仅审阅选择器与差异，未运行构建、测试或浏览器验收。

## 横向分段选择（2026-11-01）

页面切换栏统一使用 `font-heading-small`（18px），包括共享 `SegmentedControl`、个人主页与设置切换、设置分类及管理页导航。

分段选项与个人设置切换栏统一使用 700 字重，涵盖所有语言及选中状态。动作库、动作管理和训练动作选择器的筛选控件使用 600 字重。

共享 SegmentedControl 分导航切换与选项切换两种，共用等宽选项、无内边距的
raised 胶囊轨、primary 橙色滑块与白色选中文字。导航切换用于动作库视图、管理状态、编辑分区、页面标签与视图入口，沿用 `font-heading-small`（18px）；选项切换用于周期、统计范围和会员档位等选项，使用 `font-small`（14px）。2026-11-14 新建计划页移除手动 / AI 制定分段后不再使用该控件。完整布局下切换时滑块收为底部短线，移动后展开；首次加载及减少动态直接呈现终态。按用户
2026-11-04 要求，这类分段切换的未选项悬停或键盘可见聚焦时仅文字变为 primary
橙色，背景保持原样，移开或失焦后文字恢复；已选项保持橙底白字。所有选项提供图标时，控件按实际可用宽度与当前语言的标签宽度决定何时收紧。紧凑时选中项显示完整文字，其余项显示图标，切换后两者同步互换，每项保留可访问名称与至少 44px 的触控区。动作库和动作选择器共用官方库、收藏、自建的入口与图标。未提供图标或紧凑后仍超宽时，保留控件内横向滚动。

紧凑布局下，橙色滑块按 `motion-move` 和 `ease-out` 滑到新选项，并过渡到目标宽度。两种布局均在取消未完成的动画前读取滑块当前帧，供连续切换接续。滑块关闭全局形状过渡，位移和宽度由同一段动画控制。尺寸观察测得相同目标时，继续播放当前动画。

本文件维护「迹」共享反馈、滚动与浮层组件的使用规范及后续草案。配色、字体和公共刻度引用[全站视觉](visual-design.md)
，工程边界遵循[前端规范](frontend-standards.md)。

## 实现状态（2026-10-29）

- 身高与体重共用 `NumberField`，保留原生 number 输入与约束，支持点击后弹出的滚轮选择，身高和体重使用整数步长，确定后回填，右侧独立显示单位。接口在原生
  input 属性外提供 label、unit、value、pickerDefaultValue 与 onValueChange；pickerDefaultValue
  只决定空值打开时的滚轮位置，确定前不写入表单；数值变化交给调用页同步资料和清除字段错误。视觉规则见[身体数值控件](visual-design.md#身体数值控件2026-10-29)。
- 表格内的数值编辑使用 `NumberField compact`：表头提供可见标签与单位，组件负责紧凑输入外观，保留关联标签、单位描述、原生约束与字段校验。页面不再通过跨组件子元素选择器隐藏标签、单位或修改输入边框；默认表单外观不变。
- 训练计划编辑中的重量、次数、时长和距离通过 NumberField 的 picker=false 使用原生数字输入与数字 /
  小数键盘，保留标签、单位和约束；小范围休息参数及资料控件继续使用滚轮，不改变既有交互（2026-11-03
  静态审阅）。滚轮只渲染当前值附近的一段选项，用首尾占位维持完整区间可滚动，并在滚动停止后吸附到最近选项，因此可承载数十万量级的训练读数；训练计划编辑仍保留原生输入（2026-11-19）。

- 日期选择器 `DatePicker` 已接入新用户资料及个人中心的生日字段；支持输入日期、年月选择、键盘操作与原生 Popover 浮层，日期以
  `YYYY-MM-DD` 传递。视觉与验收边界见[日期选择](visual-design.md#日期选择2026-10-29)。

- 已实现：Toast、Tooltip、GlobalScrollbar、LoadingState / LoadingButton。Toast
  历史工程检查见[通知验收记录](verification/2026-10-26-notifications.md)，页面效果由用户验收。
- 单选下拉统一接入 SearchSelect，2026-11-03 起两种搜索模式共用 `SearchSelect.module.css` 面板与滚动区；
  `frontend/src/styles/controls.css`
  仅保留原生表单基础样式。具体行为以上文为准，视觉说明见[全局下拉选择](visual-design.md#全局下拉选择2026-10-29)。
- 尚未实现：ScrollArea、Alert、Popover、Dialog、ConfirmDialog、UiProvider、`/components` 演示页及 `pnpm test:ui`
  。下文对应章节保留为设计草案，不是当前接口或验收事实；首页「探索功能」仍进入原有训练区。
- 通知与错误迁移已经实现；2026-10-26 按用户后续要求移除 ErrorNotice 及页面错误操作，不实施其余草案。全局滚动条和 Tooltip
  的当前行为分别以[视觉规范](visual-design.md#全局滚动条)和[Tooltip 规范](visual-design.md#全局悬停提示)为准。

## 设计与选型

- 保留 React 19、TypeScript、CSS Modules、MiSans / Manrope 与 Air Active / Night Pulse 双主题。
- ScrollArea 使用原生 overflow；Tooltip、Toast、Popover、Dialog、ConfirmDialog 分别按需使用 Radix Primitives。Alert
  为本地语义组件，不增加完整 UI 框架。
- 根入口分别挂载 TooltipProvider 和 ToastProvider；会话错误由 App、当前用户错误由 CurrentUserProvider
  通知，页面请求由所属调用方处理，请求内核不统一弹窗。UiProvider 与模态协调仍是后续草案。
- 以 WCAG 2.2 AA 为设计目标；基础库能力、Node 受控测试不等于完整无障碍认证或实际浏览器验收。

## 开关（2026-11-17，2026-11-24 样式与动效优化）

`@/shared/ui/Switch` 基于 [Radix UI Switch](https://www.radix-ui.com/primitives/docs/components/switch)，用于立即生效的布尔设置。通过 `checked` / `onCheckedChange` 受控使用，标签用 `htmlFor` 关联，说明用 `aria-describedby` 关联。可见轨道为 48×26px 胶囊，点击区域为 48×44px，完全采用双主题语义变量；禁用、保存中的 `aria-busy` 和失败恢复由调用方按真实状态传入。

关闭态采用 `raised` 赛道底、`border-strong` 细描边、`ink` 实心滑块（中心嵌 `surface` 锚点）及右侧 `control` 空心圆刻痕；开启态由品牌橙实底（`primary`）随滑块推进铺满轨道，左侧露出沿 `--figure-slant` 倾斜的白色竖线刻痕，滑块转为纯白并点亮橙色核心锚点。状态切换由单个 CSS 注册进度变量 `--switch-progress` 连续驱动：轨道橙底扫过、刻痕显隐、滑块位移与中段冲刺拉伸（`sin` 体积守恒形变）同步联动，按压时沿目标方向预先拉长蓄力；快速反向从当前帧接续，初始状态不重播。键盘焦点绘制在轨道外缘，减少动态时直接切换终态，高对比度模式回退系统语义色。

## 何时使用

| 组件                         | 使用场景                           | 边界                                                                           |
| ---------------------------- | ---------------------------------- | ------------------------------------------------------------------------------ |
| ScrollArea                   | 局部长列表、横向内容、独立滚动区域 | 页面滚动条由全局 CSS 统一；不代理滚轮或触摸                                    |
| Toast                        | 操作结果、会话与请求错误、轻量提醒 | 统一承载请求失败反馈；不放重试等业务动作                                       |
| Tooltip                      | 图标、缩写的简短补充说明           | 只放文本；必要说明直接可见，触摸帮助用 Popover，确需点击查看时使用受控 Tooltip |
| Alert                        | 未来需要持续展示的说明（尚未实现） | 请求失败统一用 Toast，不用于另建错误概述或重试入口                             |
| Popover                      | 点按帮助、可交互的短内容           | 非模态；不充当菜单或复杂表单框架                                               |
| Dialog                       | 需要集中处理的内容                 | 锁定背景和焦点；首版调用方不叠开多个 Dialog                                    |
| ConfirmDialog                | 普通或危险操作二次确认             | 默认取消聚焦；提交失败留在原框                                                 |
| LoadingState / LoadingButton | 局部等待与操作等待                 | 复用[加载组件](loading-animation.md)，不另建加载动画                           |

## 属性与默认值

### ScrollArea

从 `@/shared/ui/scroll-area/ScrollArea` 具名导入。

| 属性        | 默认值与作用                                           |
| ----------- | ------------------------------------------------------ |
| `axis`      | `vertical`；支持 `horizontal`、`both`                  |
| `size`      | `md`；`sm` 使用原生 thin，标准宽度及自动隐藏由系统决定 |
| `label`     | 必填，区域的可访问名称                                 |
| `className` | 宽高和所属场景布局放在调用方 CSS Module                |

无溢出时不添加 Tab 停靠点；内容或尺寸改变后重新检测。保留方向键、Page
Up/Down、拖动与触摸惯性。原生滚动条默认隐藏，显示与容器裁切统一遵循[全局滚动条](visual-design.md#全局滚动条)。

### Toast / Message

`@/shared/ui/toast/toastContext` 导出 `useToast`；`ToastOptions`、`ToastTone`、`ErrorToastOptions` 定义于同目录
`toastStore.ts`。全站仅一个通知区域，不提供动态位置、size、closable 或独立 Message 组件。

| 属性                    | 默认值与作用                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `title` / `description` | 必填完整提示 / 可选独立补充内容，均为 ReactNode                                             |
| `actions`               | 可选操作按钮区域（ReactNode），仅用于需要用户决策的交互式确认通知（如小迹请求页面跳转）     |
| `tone`                  | `info`；支持 `success`、`warning`、`error`                                                  |
| `duration`              | 成功 4000ms、信息/警告/错误 5000ms；可传正数毫秒，0、负数和非有限值回退该级别默认时长       |
| `persistent`            | 默认 `false`；为 `true` 时不自动倒计时关闭，等待用户点击操作或主动关闭                      |
| `onUserDismiss`         | 可选回调，仅在用户通过 Escape 或滑动主动关闭通知时触发（程序调用 `dismiss`/`clear` 不触发） |
| `id`                    | 自动生成；相同 ID 原位更新并重新计时                                                        |
| `dedupeKey`             | 可选去重键；`showError` 按错误级别与语义/文案生成，无交互操作按钮的纯字符串 `error` / `warning` 通知默认按文案自动去重 |
| 关闭                    | 普通通知到时自动关闭，不显示关闭按钮；仍可使用 Escape 或滑动提前关闭                        |

```tsx
const toast = useToast();
const id = toast.show({
  id: "profile-saved",
  title: (
    <LocalizedText ns="accountFeedback">
      {(t) => t(($) => $.profileSaved)}
    </LocalizedText>
  ),
  tone: "success",
});
toast.dismiss(id);
toast.clear();
```

调用方负责普通消息的内容；业务通知用 LocalizedText 在渲染时翻译，不提前将翻译结果存入消息状态。错误使用
`showError({ id, context, error })`：context 可选，仅保存操作传入 `save`，用于区分“保存结果未确认”和其他操作结果未确认，error
为 ErrorDescription，直接作为完整通知内容，不再额外叠加失败标题。服务端原文及响应 lang 保留，本地语义错误在渲染时翻译。
`useErrorNotification(id, error, context)` 自动处理新错误与状态恢复。

2026-10-28 全站反馈规则：

| 级别    | 触发条件                                                                                     |
| ------- | -------------------------------------------------------------------------------------------- |
| success | 已确认的资料保存、头像重置、改密、设置密码、绑定解绑、动作保存/归档/恢复/发布/下架、用户启停 |
| info    | 功能未开放、用户主动取消授权                                                                 |
| warning | 登录状态变化、授权过期需重启、提交结果无法确认                                               |
| error   | 其他明确的业务或请求失败                                                                     |

优先一条完整提示，必要时最多两句；title 承载这条提示，description
仅在确有独立补充内容时使用。登录、注册、退出及资料引导成功由跳转体现，搜索、正常加载和收藏切换由界面更新体现，不额外弹成功通知。改密成功在登录页发出一次成功通知，不同时显示旧的就地成功文本。字段校验就地显示，已识别字段不重复弹通知；未识别字段保留一条兜底。无权限页面沿用原位置并显示双语反馈，不额外叠加通知。内部请求取消保持安静；取消授权不能使用错误图标。文案标准、语言保留及资源归属见[国际化反馈约定](internationalization.md#全站通知与字段反馈2026-10-28)。

2026-11-01 用户进一步要求自动关闭、删除 × 并尽量保持单行。通知卡片固定于桌面右下角，按内容收窄、最大宽 560px、距边缘
24px；639px 及以下底部居中，卡片最大宽 360px、左右至少留 16px 并适配安全区。纯色 surface / ink、radius-panel 圆角和主题 `shadow` 轻阴影，上下
12px、左右 16px 内边距，图标与文字间距 8px；提示使用 15px 强调文字，独立补充内容使用 14px muted 并接续在同一行；20px 线性图标分别使用
positive / info / warning /
negative，正文保持正常文字色。常见提示优先单行，长文本及窄屏自然换行，不截断必要信息；通知区域超高时可纵向滚动。容器延伸到屏幕边缘，以内边距维持卡片终态位置，避免进出动画在距屏幕边缘的位置被提前裁切。

最多展示 3 条，先进先出，排队不计时。单一 countdown 管理实际停留时间；通知显示后持续计时，悬停、区域聚焦和窗口失焦均不暂停，避免错误通知长期停留。退出动画结束或
120ms 回退后释放名额，更新同 ID 重新计时。2026-11-01 按用户提供的“弹性冲入式 Toast”参考，入场改为
560ms：桌面从右侧、手机从底部快速进入，沿运动方向短暂拉伸、到位压缩，再以逐渐衰减的两次回弹停稳；退出沿来向快速离开，仍为
120ms。滑动开始即取消入场动画，取消滑动按系统 motion-move 归位，滑动关闭从实际手势终点继续退出；减少动态时取消自动出入场与回弹，保留直接跟手关闭。首屏加载期间沿用现有
inert 与倒计时暂停，原生资料对话框打开时沿用现有 Portal 挂载。本轮仅完成代码与静态差异检查，未运行构建、测试或浏览器验收，弹性节奏与页面效果待用户本地体验。

2026-11-02 用户纠正对话框内通知位置：通知必须显示在全局屏幕边缘，不占据确认框内容区。`Toast.Viewport` 使用 manual popover
提升到浏览器顶层，固定于视口，避免被 dialog 的缩放 / 位移建立的包含块限制或裁切；重置 popover
默认内缩、边框与底色，沿用原有桌面右下角、手机底部布局及通知进出场。DOM 挂载仍跟随当前 dialog /
body，以保留模态打开时的操作和可访问性；切换挂载点时重新打开顶层浮层，卸载时关闭。不支持 Popover API 的旧浏览器沿用原 Portal
降级。原理见 [HTML 顶层与模态惰性规则](https://html.spec.whatwg.org/multipage/interaction.html#inert-subtrees)
。本轮仅做源码、格式与静态检查，未构建、测试或浏览器验收，实际位置由用户本地体验。

默认温和播报，使用 Radix 的唯一播报机制；F8 聚焦通知区域，内部 Escape 和滑动可关闭。相同错误对象不因重渲染、语言变化或
StrictMode Effect 重放重复通知；不同请求或组件同时上报相同错误（同一 `dedupeKey` 或同文纯文本错误/警告）时在队内原位合并为一条并重置倒计时，避免同类报错重复堆叠：全部关联调用方调用 `dismiss` 后才会程序关闭，超时到期、用户滑动或按 Escape 会立即关闭该合并通知。首页健康失败等待会话状态明确后决定是否通知，会话恢复失败时只保留会话通知。正常匿名与被取消请求不作为错误通知。

2026-10-26
用户后续明确：会话恢复、服务连接、账号资料、会员、用户列表及表单提交等请求失败只通过通知反馈；页面与页头不再保留“暂时无法…”概述、查看详情、恢复重试或重新检查按钮。正常登录、注册、搜索、导航与提交操作继续使用；受保护页面恢复失败时转向登录页并保留
returnTo，错误仍由 App 集中通知。字段校验统一使用 FieldFeedback 和 useFieldErrors，保留 aria-invalid /
aria-describedby，并使用正常文字色；具体语言规则见[国际化约定](internationalization.md#全站通知与字段反馈2026-10-28)。

### Tooltip

当前接口实现
content、children、side、align，以及可选的 `open` / `onOpenChange` 受控开关；传入 `open` 后状态由调用方控制，可在触发器点击时阻止默认关闭。下表其余可配置项保留为草案，当前固定延迟与交互以[Tooltip 视觉规范](visual-design.md#全局悬停提示)
为准。

从 `@/shared/ui/tooltip/Tooltip` 导入。`children` 是一个能接收 ref 和事件的触发元素，优先原生 button；其可访问名称独立于提示内容。

| 属性                                    | 默认值与作用                                   |
| --------------------------------------- | ---------------------------------------------- |
| `content`                               | 必填文本，空白内容不显示                       |
| `side` / `align`                        | `top` / `center`；四方向、start / center / end |
| `delayDuration` / `sideOffset`          | 500ms / 8px；键盘聚焦立即打开                  |
| `size` / `disabled`                     | `md` / false；支持 sm                          |
| `open` / `defaultOpen` / `onOpenChange` | 受控或非受控状态                               |

悬停或聚焦打开，指针可移入提示内容；无超时，离开或失焦、Escape、触发器激活时关闭。纯触摸指针不触发 hover。提示使用
`role=tooltip` 关联 `aria-describedby`；已替换的原生 title 应移除，禁止在 Tooltip 内放交互元素。

### Alert

从 `@/shared/ui/alert/Alert` 导入。

| 属性                   | 默认值与作用                                        |
| ---------------------- | --------------------------------------------------- |
| `tone`                 | `info`；支持四种语义状态                            |
| `title` / `children`   | 可选标题与正文                                      |
| `size`                 | `md` 16px 内边距；`sm` 12px                         |
| `action`               | 可选重试等操作区域，等待使用 LoadingButton          |
| `closable` / `onClose` | false / 关闭回调                                    |
| `announcement`         | `off`；`polite` 使用 status，`assertive` 使用 alert |

静态说明默认不播报。动态紧急错误才使用 assertive；同一错误不要同时在 Toast、Alert 和其他 live region 重复播报。组件关闭后返回空内容，调用方可通过
key 或条件挂载重新展示。

### Popover

从 `@/shared/ui/popover/Popover` 导入。

| 属性                                    | 默认值与作用                     |
| --------------------------------------- | -------------------------------- |
| `trigger` / `children` / `title`        | 触发元素 / 内容 / 必填可访问名称 |
| `side` / `align` / `sideOffset`         | bottom / start / 8px             |
| `size`                                  | md 320px；sm 240px               |
| `open` / `defaultOpen` / `onOpenChange` | 受控或非受控                     |
| `closeOnOutside` / `closeOnEscape`      | 均为 true                        |

点击或 Enter/Space 开关。打开后聚焦第一个可操作元素，没有交互元素时聚焦内容；Escape
返回触发器，外部点击允许焦点进入目标。默认非模态，不锁背景。屏幕边缘自动避让，内容超长时内部滚动。

### Dialog / ConfirmDialog

分别从 `@/shared/ui/dialog/Dialog` 与 `@/shared/ui/dialog/ConfirmDialog` 导入。

| 属性                               | Dialog                     | ConfirmDialog                            |
| ---------------------------------- | -------------------------- | ---------------------------------------- |
| `open` / `onOpenChange`            | 必填，受控                 | 必填，受控                               |
| `title` / `description`            | 标题必填，说明可选         | 均必填                                   |
| `size`                             | sm 400 / md 560 / lg 720px | 固定 sm                                  |
| `children` / `footer`              | 正文 / 操作区域            | 由确认流程生成                           |
| `closeOnOutside` / `closeOnEscape` | 默认 true / true           | 禁止外部点击；提交期间禁止 Escape        |
| `intent`                           | 不适用                     | default / danger                         |
| `confirmLabel` / `cancelLabel`     | 调用方提供操作区           | 默认公共确认 / 取消文案                  |
| `onConfirm` / `errorMessage`       | 调用方控制                 | 同步或 Promise 回调 / 可选本地化失败提示 |

打开时锁定背景滚动及键盘焦点；ConfirmDialog 优先取消。异步确认期间禁止重复提交和关闭；成功关闭，失败留在原框并显示持久
Alert。关闭后返回打开时的元素，已卸载则聚焦主内容区域。模态内 Tooltip/Popover 挂载到当前模态容器，Escape 每次仅关闭最上层。

## 样式规则

- 使用已有语义色和 4px 刻度；不提供任意颜色字符串属性。新颜色仅定义于 tokens.css，组件内不写字面颜色或 JSX style。
- 正文 16px，辅助说明 14px，弹窗标题 20px；Toast 的紧凑排版见对应章节。触摸目标至少 44px，焦点按全站约定使用填色、清晰轮廓或自身边界变化，不使用下划线。
- 当前 Tooltip 为 ink / surface 反色、最大宽度 280px、圆角 10px；Toast 圆角使用 radius-panel。草案中的 Popover 圆角
  12px；Dialog 圆角 20px，桌面内边距 24px、手机 20px。
- 当前 Tooltip 层级 300、Toast 400。草案中的 Popover 100、模态遮罩 200、Dialog 210；模态容器提供局部挂载位置，不使用全局浮层事件总线。
- Toast 与 Tooltip 遵循对应章节的专用出入场；其余草案浮层默认进入 160ms、退出 120ms、位移不超过
  4px。减少动态时关闭过渡及动画，使用纯色表面和必要边界，不加渐变、玻璃或发光。
- Toast 固定底部，位置与安全区见 Toast 章节；草案中的 Dialog 用 100dvh 限高，正文滚动，标题和操作区域保留。
- 局部明确按钮和反馈色；role=alert 只表达播报语义，不再控制全站文字颜色。

## 目录与演示（未实施草案）

`shared/ui` 下按 scroll-area、toast、tooltip、alert、popover、dialog 分目录，TSX 与 CSS Module 相邻；feedback
类型、状态图标和关闭按钮供这些组件实际复用，不创建全站 barrel。全局滚动条 CSS 仅由 styles/index.css 加载。

`pages/components` 保存演示页、私有模拟任务 Hook
与双语资源。每区包含用途、参数、操作示例和状态；桌面分区目录与正文并列，手机目录换行。重置与离开取消计时器、关闭浮层、清空演示消息。页面不受登录或后端可用性门禁限制。

上述演示页与探索入口调整尚未实施。现有开发专用 `/__loading-preview` 和首页「探索功能」保持原有行为；本次错误迁移范围以 Toast
章节为准。

## 验证入口

- `pnpm check`：既有工程、国际化、通知测试与构建检查。
- `pnpm test:toast`：Node 受控时钟、通知去重、语言切换不重计时、表单错误分流与原生约束；不执行浏览器。本轮新增用例尚未运行。
- 草案 `pnpm test:ui --workers=1` 和 `JI_UI_BASE_URL` 尚未实现，不能作为当前验证入口。
- 测试的账号和健康响应为受控模拟，只证明前端边界，不证明远程服务和真实账号链路。人工读屏、真实手机软键盘和其他浏览器需要独立记录。

加载骨架使用 `Skeleton`（文字、圆形、矩形）和 `LoadingRegion`
，统一带低对比度流光，减少动态时保持静态，具体规则见[加载反馈](loading-animation.md#局部等待与操作反馈)。
