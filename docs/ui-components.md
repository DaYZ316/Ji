# 全局基础组件

2026-11-04：动作详情页返回入口复用训练页面的 Back 胶囊，加载中与加载完成使用同一组件；箭头接替和底部填色在悬停或键盘聚焦时进入、离开时恢复。`BackLink` 及样式位于 `shared/ui`，沿用双主题语义变量和减少动态设置；返回目标保持各页面原有规则。页面交互由用户本地体验。

## 共享按钮动画（2026-11-04）

圆角胶囊与圆形按钮统一使用 `@/shared/ui/Button`，默认 `motion="expand"`：品牌橙从指针进入位置的小圆点扩散至整个按钮，离开时从同一位置收回；键盘可见聚焦以中心为起点。`motion="rise"` 为自下向上填满，`motion="sweep"` 为自左向右填满；包含 AddIcon 时自动沿用新增操作的横向填充。按钮的箭头、加号、关闭图标等内容动画继续由原有图标样式负责，不在共享层重复实现。

动画层、双向过渡与明暗主题颜色统一由 `Button.module.css` 维护；`--motion-button-background` 可保留页面按钮的常态底色。禁用、`aria-disabled` 和忙碌时不扩散，减少动态时直接切换。Button 默认 `type="button"`，转发原生属性、ref 与事件；LoadingButton 复用 Button，并保留原生默认提交语义。已接入全站 LoadingButton 和动作大图关闭按钮；页头主题切换的方向填充及其他页面现有专属动画保留，后续普通按钮按此入口接入，不以全局伪元素强行覆盖所有原生按钮。

本轮定向格式、ESLint、Stylelint、前端生产构建、Java 25 跳过测试打包、文档链接与版本一致性检查通过；按用户要求保持 0.3.0，不运行本地测试或浏览器验收。

- 定位覆盖（2026-11-05 排查）：共享 `Button` 以 `.button[data-button-motion]` 设置 `position: relative`（两级选择器）。页面要把按钮改为 `absolute` 等定位时，须用父级限定（如 `.historyRow .historyDelete`）提高优先级，相应的悬停、触屏和减少动态覆盖也要同级限定；否则按钮会退回文档流另起一行。小迹历史删除按钮曾因此落到条目下方。

## 分页组件（2026-11-03）

全站分页统一从 `@/shared/ui/Pagination` 具名导入 [Pagination](../frontend/src/shared/ui/Pagination.tsx)，样式集中在相邻 CSS Module。已接入动作库、系统动作管理、用户管理和数据库迁移记录，页面不再维护按钮、页码及手机重排的重复规则；页面的 pagination 类仅保留外边距或容器内边距。

组件保持受控：`page` 与接口 / URL 一样从 0 开始；`totalPages` 为总页数，`onPageChange(nextPage)` 将合法目标页交回页面。`label` 提供当前列表的分页导航名称；`summary` 可选，用于现有总数说明；`disabled` 可同时禁止两个按钮，默认 false；`className` 仅用于宿主布局。请求、筛选重置、URL、滚动恢复及列表翻页动画仍由页面负责，不在组件内复制请求或状态。

首尾页禁用相应方向；总页数为 0 时显示“暂无分页”，第一页的两个按钮均禁用。当前页越界时仍显示真实请求页，下一页禁用，上一页直接返回最后一个合法页；若总页数也变为 0，上一页可回到 0。非法数字按 0 处理，不产生负页码或越界的翻页回调。使用原生 button、`type="button"`、导航名称及页码变化的礼貌播报，保持键盘操作与焦点。

外观参考动作库现有分页：顶部细线分隔、raised 中性按钮、selected / brand-ink 悬停反馈、tabular-nums 页码、44px 最小命中高度；字重继承全局中文 600 / 英文 700。两端细箭头在悬停 / 聚焦时沿翻页方向轻移，离开反向恢复，减少动态保持静态。所有颜色和时长使用现有语义变量，兼容明暗主题。按组件实际可用宽度使用容器查询：不超过 40rem 时总数另起一行，不超过 24rem 时页码移到按钮上方，避免窄列表及英文文案溢出。

2026-11-03 页码优化（用户要求优化分页组件并应用于动作库）：上一页 / 下一页之间增加可点击页码，总页数不超过 7 时全部列出；超过时固定 7 个槽位，首页与末页常驻，当前页两侧各保留一页，其余以 `…` 省略（例如 `1 … 5 6 7 … 88`），翻页时行宽不变。当前页使用 `aria-current="page"` 与 button-background / button-foreground 主题反色，其他页码 muted 透明底，悬停或聚焦转 raised / ink，离开还原，按下轻缩至 0.94；每个页码有“第 N 页”读屏名称，省略号对读屏隐藏。宽屏时“第 x / y 页”文字视觉隐藏但保留礼貌播报；组件宽度不超过 36rem（如手机及预览展开后的窄列）时隐藏页码，回到原有箭头加页码文字的布局，24rem 以下仍将页码文字移到按钮上方。点击页码沿用 `onPageChange`，当前页不重复回调，禁用时页码一并禁用。动作库、动作管理、用户管理与迁移记录共用同一组件，动作库翻页仍由页面负责动画与总页数保持。新增 `common.pagination.goTo` 中英文。仅运行 Prettier、Stylelint、ESLint、TypeScript 类型检查与 `git diff --check`，未构建、测试或浏览器验收。

既有分页的中文和英文文案迁移至 `common.pagination`，路由组仅保留各自导航名称和业务总数；未新增语言。封装时完成格式、静态代码 / 样式、文档链接及差异检查；随后授权推送时修复预览 ref 解构，并通过完整 `pnpm check`（含测试及生产构建），见[测试说明](testing.md)。未运行浏览器验收，实际布局与交互由用户本地确认。

## 共享数据表格（2026-11-12）

管理型列表表格统一从 `@/shared/ui/Table` 具名导入 [Table](../frontend/src/shared/ui/Table.tsx)，样式集中在相邻 CSS Module。视觉基准为用户指定的动作管理列表：`surface` 面板、`radius-panel` 圆角、52px 表头、64px 数据行、`border-strong` 表头分隔线、行悬停 `raised`、最后一列右对齐，数据行按 35ms 错拍淡入，减少动态时由全局规则关闭。

组件只提供表格框架与可访问名称：`label` 必填，渲染为视觉隐藏的 `caption`；`className` 仅用于宿主布局；`children` 仍是标准 `thead` / `tbody` / `tr` / `th` / `td`，页面保留自己的链接、按钮、标签与内容样式。表头沿用 [base.css](../frontend/src/styles/base.css) 的原生 `th` 规格，不在页面重复。

767px 及以下隐藏表头，表格折为逐行字段列表；需要字段名的数据单元格提供本地化 `data-label`，组件以 `::before` 显示标签，未提供标签的单元格（身份、操作等）保持整行内容。用户管理与数据库迁移记录已接入，并移除各自重复的表格、手机重排与横向滚动样式；动作库 / 动作管理列表因预览、翻页动画与选择器布局保留自身网格实现，只作为视觉基准。本轮完成定向格式与静态检查，未构建、测试或浏览器验收。

## 对话框开关动画（2026-11-02）

对话框标题统一使用品牌橙色 primary（2026-11-02 用户要求），在全局 `dialog h2` 中维护，兼容明暗主题；资料编辑和退出确认共用此规则。

退出确认打开及退出请求期间，头像下拉菜单的“退出登录”保持 negative 底与 surface 文字高亮，不显示加载点；仅确认框内的退出按钮使用 LoadingButton 显示忙碌动画及读屏状态（2026-11-02 用户要求）。菜单入口在请求中禁用，取消确认后恢复普通交互和悬停反馈。

所有对话框打开和关闭都应有成对动画（用户明确要求）。原生 dialog 在 `styles/controls.css` 统一使用淡入、从下方 space-3 归位及 0.97 → 1 的轻微缩放，关闭时反向淡出、下移和缩小，遮罩同步淡入淡出；复用 motion-move（当前 300ms）与 ease-out。通过 `@starting-style` 与 display / overlay 的 allow-discrete 过渡，在 close() 后仍保留顶层渲染直到退出完成，快速重新打开可从当前状态反向衔接，无需计时器。退出确认与资料编辑均直接沿用此规则；资料表单在关闭过渡期间保留内容，避免先变空框。新增对话框也应保留退出期间的内容。日期与数值选择浮层已有 popover 打开和关闭时的淡入淡出与位移过渡，继续保留其控件动画。不支持离散过渡的旧浏览器关闭时直接隐藏。

退出阶段的布局必须保持稳定：`close()` 会立即移除 `[open]`，因此 flex-direction、网格、尺寸与间距等布局声明放在对话框常驻类上，`[open]` 仅控制显示和动画目标状态。2026-11-02 用户截图反馈资料编辑框关闭时横向错排，源码确认 flex-direction 原本仅在 `[open]` 生效，现已移至常驻类；display 的离散过渡仍让 flex 显示保留到淡出结束。

减少动态时取消位移、缩放及遮罩动画，直接展示最终状态；动画不延迟焦点进入或阻塞按钮操作。此次仅做源码与差异检查，未运行构建、测试或浏览器验收，实际节奏由用户本地体验。

## 新增按钮图标（2026-11-01）

新增、添加内容的按钮在文字右侧复用 AddIcon，使用加号而非右箭头。悬停和键盘可见聚焦时，橙色参照 OAuth 登录按钮以 clip-path inset 从左向右填满，原加号同时向上移出、下方加号向上补入；离开后恢复。填色使用系统 motion-feedback，加号使用 motion-move，缓动均为 ease-out；按下使用 primary-pressed。禁用或忙碌时不触发，减少动态直接切换底色并保持静态加号。全局按钮样式通过 AddIcon 的 data-add-icon 标记自动应用此规则。已接入新增系统动作、新建个人动作、添加已有素材和添加 AI 配置入口。

## 可搜索下拉选择（2026-11-01）

下拉面板的外层负责圆角与裁切，内层选项列表负责滚动；选项行及高亮背景铺满面板可用宽度，不保留面板外围留白或逐项圆角，文字继续保留内边距。滚动条覆盖在面板内部并贴右边，不占用选项宽度，不另留两端缩进；覆盖层统一按滚动区和外层面板裁切，同边界的圆角框同步圆角，不延伸到选择框之外。

全站单选下拉统一使用 SearchSelect（2026-11-03 用户要求合并普通与可搜索模式），只通过 `searchable` 布尔参数控制搜索，默认 false，不再按选项数量切换实现。两种模式共用箭头、选项面板、键盘导航和开关动画；动作库的肌群与器械筛选显式开启搜索，其余现有入口默认普通选择。

2026-11-12 用户确认两种模式只在能否输入搜索上有区别，外观以动作库“记录类型”的标准浮动标签字段为准：共用高度、圆角、描边、背景、字重、内边距与状态反馈；页面不再将可搜索模式单独改成实底标签按钮。“更多器械”复用同一 FloatingField 与字段宽度，`searchable` 不决定视觉样式。普通模式仍可通过键盘聚焦和选择，仅不接受文字输入。

2026-11-11 用户纠正：只有需要输入匹配的下拉才把文字输入作为可见控件，其余下拉不应出现文本光标。SearchSelect 改为由 `searchable` 一个开关决定形态：`true` 时渲染可输入、按选项文字过滤的输入框；默认 `false` 时渲染 `<button role="combobox">`，点击只打开选项列表，不再显示插入符或允许选中控件文字。两种形态共用弹层、方向键定位、原生 select 表单值、必填校验与重置语义；按钮形态保留键盘焦点、Enter / 空格开合和 Escape 关闭。动作库肌群 / 器械、模型选择等显式开启搜索，其余下拉自动使用按钮形态；FloatingField 的标签上浮、边框高亮与禁用态同时覆盖两种控件。

训练规划需求表单的目标、经验、时长、场景、限制和重量安排六个单选同样复用 SearchSelect 普通模式，保留资料预填、空值选项、必填与禁用语义；“其他”“自定义时长”等条件补充仍由原字段状态控制，不另写选择面板。

2026-11-04 用户纠正：带建议选项的字段同样复用全局 SearchSelect，不用原生 datalist 绕过统一的主题、面板和交互。个人资料中的训练目标与常用场景已改用 SearchSelect；需要自由文本时选择“其他”后显示 FloatingField 输入，已有自定义值编辑时自动回显。本轮仅整理格式并审阅差异，未运行构建、测试或浏览器验收。

选中项在鼠标悬停、移开及键盘导航定位时始终保留 selected 背景、brand-ink 文字与选中字重；raised 导航背景只作用于未选中且未禁用的选项，避免覆盖选中高亮（2026-11-03 用户要求）。普通与可搜索模式、明暗主题共用该规则；本轮仅审阅样式与差异，未运行构建、测试或浏览器验收。

选项悬停与导航反馈（2026-11-13，按用户纠正）：文字在悬停、移开及按压时保持原位；未选中行的 raised 高亮仅以纯色背景层淡入、淡出，使用 motion-feedback / ease-out，不做横向展开。离开列表或进入禁用项清除导航高亮，避免悬停残留。按压时底色切换 selected，释放连续恢复；选中行始终保留原有选中配色。触屏滑动不更新悬停导航，点按仍有按压反馈；减少动态时状态即时切换。不添加阴影、光晕或逐项圆角。

开启搜索时，输入按选项显示文字做不区分大小写的包含匹配，仅选择已有选项，不创建自由文本值。关闭或失焦放弃搜索草稿，保留已选值；方向键导航、Enter 确认、Escape 关闭，支持中文输入法。禁用项不可选择，空结果明确提示。本轮调整未运行构建、测试或浏览器验收，实际体验由用户本地验证。

原生 select 仅作为不可见的表单值与校验载体，保留 name、change/input 事件、必填校验和表单重置，不再作为另一套可见下拉。FloatingField 的标签关联可见输入，外层 label 点击和原生校验焦点转交可见输入。方向键选择、Home / End 定位、Enter 确认、Escape / Tab 关闭；普通模式还支持空格打开或确认，搜索模式保留中文输入法。

面板首次打开后保留 DOM，以 data-open、display / overlay 离散过渡与原生 Popover 顶层能力完成淡入展开、淡出收起；关闭立即 inert / aria-hidden 并停止交互，动画结束前不卸载，快速反向操作从当前过渡衔接，减少动态直接切换。不支持 Popover 时使用同一固定定位面板。对话框内沿用最近 dialog 作为 Portal 宿主，窗口、滚动和输入宽度变化时重新定位，卸载清理监听、观察器与重置帧。

下拉动效（2026-11-13）：按 onetake 的因果与连续性原则，面板以靠近控件的一侧为缩放原点，从轻微压缩、向控件回收的位置展开；上翻面板同步反转原点与位移，关闭沿原路径收回。面板与 SVG 箭头共用 motion-move / ease-out，保留离散显隐及顶层退场过渡；选项继续整行铺满，未选中的导航行使用 raised 底，选中勾以 SVG 连续绘制 / 回收。按用户同日纠正，面板不使用光影，外层改用 radius-panel 圆角，内部选项及滚动区沿面板圆角裁切；所有状态色引用双主题语义变量，键盘焦点可见，减少动态时即时切换。实际效果由用户本地体验。

下拉及其他局部滚动区显隐统一由全局 GlobalScrollbar 接管（2026-11-03 用户要求覆盖所有滚动条）：保留 options 的原生内容滚动，由 `nestedScrollbars.ts` 隐藏原生条并覆盖滑块，不再挂载独立 SelectScrollbar。显隐、悬停、拖动、聚焦和减少动态共用同一实现，完整规则统一见[全局滚动条](visual-design.md#全局滚动条)。普通与可搜索下拉均自动接入，关闭 / inert 后停止交互。

滚动条 div 显式透明；选中、悬停与禁用选项样式均限定 `[role='option']`，避免误匹配滚动条自身的 data-active 状态而画出背景条（2026-11-03 用户纠正）。普通与可搜索模式使用同一滚动区及显隐逻辑。仅整理格式与审阅差异，未运行构建、测试或浏览器验收，实际体验由用户验证。

2026-11-03 器械筛选截图修复：带浮动标签的输入框由 FloatingField 的 fieldset / legend 统一绘制细边框和标签缺口，页面不要再给内部文本输入叠加整圈 focus-visible outline，否则会加粗边框并穿过标签。动作库的额外焦点轮廓仅保留给按钮、复选框及列表链接。SearchSelect 内部输入的悬停 / 聚焦同时高亮边框与标签，错误态优先使用 negative，禁用态不受悬停覆盖；进入与离开沿用系统颜色过渡。此次仅整理格式、审阅选择器优先级并检查差异，未运行构建、测试或浏览器验收。

## 横向分段选择（2026-11-01）

共享 SegmentedControl 用于训练计划的手动 / AI 制定、动作库视图、管理状态和编辑分区，参照个人主页 / 设置切换：等宽选项、无内边距的 raised 胶囊轨、primary 橙色滑块与白色选中文字。切换时滑块收为底部短线，移动后展开；首次加载及减少动态直接呈现终态。按用户 2026-11-04 要求，这类分段切换的未选项悬停或键盘可见聚焦时仅文字变为 primary 橙色，背景保持原样，移开或失焦后文字恢复；已选项保持橙底白字。全站使用共享样式，兼容明暗主题与减少动态；窄屏只在控件区域横向滚动。本次仅做源码与差异检查，未运行构建、测试或浏览器验收。

本文件维护「迹」共享反馈、滚动与浮层组件的使用规范及后续草案。配色、字体和公共刻度引用[全站视觉](visual-design.md)，工程边界遵循[前端规范](frontend-standards.md)。

## 实现状态（2026-10-29）

- 身高与体重共用 `NumberField`，保留原生 number 输入与约束，支持点击后弹出的滚轮选择，身高和体重使用整数步长，确定后回填，右侧独立显示单位。接口在原生 input 属性外提供 label、unit、value、pickerDefaultValue 与 onValueChange；pickerDefaultValue 只决定空值打开时的滚轮位置，确定前不写入表单；数值变化交给调用页同步资料和清除字段错误。视觉规则见[身体数值控件](visual-design.md#身体数值控件2026-10-29)。
- 训练中的重量、次数、时长和距离通过 NumberField 的 picker=false 使用原生数字输入与数字 / 小数键盘，保留标签、单位和约束。现有滚轮按范围生成选项，不能用于数十万或数百万量级的训练数值；小范围休息参数及资料控件继续使用滚轮，不改变既有交互（2026-11-03 静态审阅）。

- 日期选择器 `DatePicker` 已接入新用户资料及个人中心的生日字段；支持输入日期、年月选择、键盘操作与原生 Popover 浮层，日期以 `YYYY-MM-DD` 传递。视觉与验收边界见[日期选择](visual-design.md#日期选择2026-10-29)。

- 已实现：Toast、Tooltip、GlobalScrollbar、LoadingState / LoadingButton。Toast 历史工程检查见[通知验收记录](verification/2026-10-26-notifications.md)，页面效果由用户验收。
- 单选下拉统一接入 SearchSelect，2026-11-03 起两种搜索模式共用 `SearchSelect.module.css` 面板与滚动区；`frontend/src/styles/controls.css` 仅保留原生表单基础样式。具体行为以上文为准，视觉说明见[全局下拉选择](visual-design.md#全局下拉选择2026-10-29)。
- 尚未实现：ScrollArea、Alert、Popover、Dialog、ConfirmDialog、UiProvider、`/components` 演示页及 `pnpm test:ui`。下文对应章节保留为设计草案，不是当前接口或验收事实；首页「探索功能」仍进入原有训练区。
- 通知与错误迁移已经实现；2026-10-26 按用户后续要求移除 ErrorNotice 及页面错误操作，不实施其余草案。全局滚动条和 Tooltip 的当前行为分别以[视觉规范](visual-design.md#全局滚动条)和[Tooltip 规范](visual-design.md#全局悬停提示)为准。

## 设计与选型

- 保留 React 19、TypeScript、CSS Modules、MiSans / Manrope 与 Air Active / Night Pulse 双主题。
- ScrollArea 使用原生 overflow；Tooltip、Toast、Popover、Dialog、ConfirmDialog 分别按需使用 Radix Primitives。Alert 为本地语义组件，不增加完整 UI 框架。
- 根入口分别挂载 TooltipProvider 和 ToastProvider；会话错误由 App、当前用户错误由 CurrentUserProvider 通知，页面请求由所属调用方处理，请求内核不统一弹窗。UiProvider 与模态协调仍是后续草案。
- 以 WCAG 2.2 AA 为设计目标；基础库能力、Node 受控测试不等于完整无障碍认证或实际浏览器验收。

## 何时使用

| 组件 | 使用场景 | 边界 |
| --- | --- | --- |
| ScrollArea | 局部长列表、横向内容、独立滚动区域 | 页面滚动条由全局 CSS 统一；不代理滚轮或触摸 |
| Toast | 操作结果、会话与请求错误、轻量提醒 | 统一承载请求失败反馈；不放重试等业务动作 |
| Tooltip | 图标、缩写的简短补充说明 | 只放文本；必要说明直接可见，触摸帮助用 Popover |
| Alert | 未来需要持续展示的说明（尚未实现） | 请求失败统一用 Toast，不用于另建错误概述或重试入口 |
| Popover | 点按帮助、可交互的短内容 | 非模态；不充当菜单或复杂表单框架 |
| Dialog | 需要集中处理的内容 | 锁定背景和焦点；首版调用方不叠开多个 Dialog |
| ConfirmDialog | 普通或危险操作二次确认 | 默认取消聚焦；提交失败留在原框 |
| LoadingState / LoadingButton | 局部等待与操作等待 | 复用[加载组件](loading-animation.md)，不另建加载动画 |

## 属性与默认值

### ScrollArea

从 `@/shared/ui/scroll-area/ScrollArea` 具名导入。

| 属性 | 默认值与作用 |
| --- | --- |
| `axis` | `vertical`；支持 `horizontal`、`both` |
| `size` | `md`；`sm` 使用原生 thin，标准宽度及自动隐藏由系统决定 |
| `label` | 必填，区域的可访问名称 |
| `className` | 宽高和所属场景布局放在调用方 CSS Module |

无溢出时不添加 Tab 停靠点；内容或尺寸改变后重新检测。保留方向键、Page Up/Down、拖动与触摸惯性。原生滚动条默认隐藏，显示与容器裁切统一遵循[全局滚动条](visual-design.md#全局滚动条)。

### Toast / Message

`@/shared/ui/toast/toastContext` 导出 `useToast`；`ToastOptions`、`ToastTone`、`ErrorToastOptions` 定义于同目录 `toastStore.ts`。全站仅一个通知区域，不提供动态位置、size、closable 或独立 Message 组件。

| 属性 | 默认值与作用 |
| --- | --- |
| `title` / `description` | 必填完整提示 / 可选独立补充内容，均为 ReactNode |
| `tone` | `info`；支持 `success`、`warning`、`error` |
| `duration` | 成功 4000ms、信息/警告/错误 5000ms；可传正数毫秒，0、负数和非有限值回退该级别默认时长 |
| `id` | 自动生成；相同 ID 原位更新并重新计时 |
| 关闭 | 到时自动关闭，不显示关闭按钮；仍可使用 Escape 或滑动提前关闭，业务操作留在页面 |

```tsx
const toast = useToast()
const id = toast.show({
  id: 'profile-saved',
  title: (
    <LocalizedText ns="accountFeedback">
      {(t) => t(($) => $.profileSaved)}
    </LocalizedText>
  ),
  tone: 'success',
})
toast.dismiss(id)
toast.clear()
```

调用方负责普通消息的内容；业务通知用 LocalizedText 在渲染时翻译，不提前将翻译结果存入消息状态。错误使用 `showError({ id, context, error })`：context 可选，仅保存操作传入 `save`，用于区分“保存结果未确认”和其他操作结果未确认，error 为 ErrorDescription，直接作为完整通知内容，不再额外叠加失败标题。服务端原文及响应 lang 保留，本地语义错误在渲染时翻译。`useErrorNotification(id, error, context)` 自动处理新错误与状态恢复。

2026-10-28 全站反馈规则：

| 级别 | 触发条件 |
| --- | --- |
| success | 已确认的资料保存、头像重置、改密、设置密码、绑定解绑、动作保存/归档/恢复/发布/下架、用户启停 |
| info | 功能未开放、用户主动取消授权 |
| warning | 登录状态变化、授权过期需重启、提交结果无法确认 |
| error | 其他明确的业务或请求失败 |

优先一条完整提示，必要时最多两句；title 承载这条提示，description 仅在确有独立补充内容时使用。登录、注册、退出及资料引导成功由跳转体现，搜索、正常加载和收藏切换由界面更新体现，不额外弹成功通知。改密成功在登录页发出一次成功通知，不同时显示旧的就地成功文本。字段校验就地显示，已识别字段不重复弹通知；未识别字段保留一条兜底。无权限页面沿用原位置并显示双语反馈，不额外叠加通知。内部请求取消保持安静；取消授权不能使用错误图标。文案标准、语言保留及资源归属见[国际化反馈约定](internationalization.md#全站通知与字段反馈2026-10-28)。

2026-11-01 用户进一步要求自动关闭、删除 × 并尽量保持单行。通知卡片固定于桌面右下角，按内容收窄、最大宽 560px、距边缘 24px；639px 及以下底部居中，卡片最大宽 360px、左右至少留 16px 并适配安全区。纯色 surface / ink、radius-panel 圆角，上下 12px、左右 16px 内边距，图标与文字间距 8px；提示使用 15px 强调文字，独立补充内容使用 14px muted 并接续在同一行；20px 线性图标分别使用 positive / info / warning / negative，正文保持正常文字色。常见提示优先单行，长文本及窄屏自然换行，不截断必要信息；通知区域超高时可纵向滚动。容器延伸到屏幕边缘，以内边距维持卡片终态位置，避免进出动画在距屏幕边缘的位置被提前裁切。

最多展示 3 条，先进先出，排队不计时。Radix 提供交互暂停事件，单一 countdown 管理实际停留时间；悬停、区域聚焦、窗口失焦暂停，恢复后继续剩余时长。退出动画结束或 120ms 回退后释放名额，更新同 ID 重新计时。2026-11-01 按用户提供的“弹性冲入式 Toast”参考，入场改为 560ms：桌面从右侧、手机从底部快速进入，沿运动方向短暂拉伸、到位压缩，再以逐渐衰减的两次回弹停稳；退出沿来向快速离开，仍为 120ms。滑动开始即取消入场动画，取消滑动按系统 motion-move 归位，滑动关闭从实际手势终点继续退出；减少动态时取消自动出入场与回弹，保留直接跟手关闭。首屏加载期间沿用现有 inert 与倒计时暂停，原生资料对话框打开时沿用现有 Portal 挂载。本轮仅完成代码与静态差异检查，未运行构建、测试或浏览器验收，弹性节奏与页面效果待用户本地体验。

2026-11-02 用户纠正对话框内通知位置：通知必须显示在全局屏幕边缘，不占据确认框内容区。`Toast.Viewport` 使用 manual popover 提升到浏览器顶层，固定于视口，避免被 dialog 的缩放 / 位移建立的包含块限制或裁切；重置 popover 默认内缩、边框与底色，沿用原有桌面右下角、手机底部布局及通知进出场。DOM 挂载仍跟随当前 dialog / body，以保留模态打开时的操作和可访问性；切换挂载点时重新打开顶层浮层，卸载时关闭。不支持 Popover API 的旧浏览器沿用原 Portal 降级。原理见 [HTML 顶层与模态惰性规则](https://html.spec.whatwg.org/multipage/interaction.html#inert-subtrees)。本轮仅做源码、格式与静态检查，未构建、测试或浏览器验收，实际位置由用户本地体验。

默认温和播报，使用 Radix 的唯一播报机制；F8 聚焦通知区域，内部 Escape 和滑动可关闭。相同错误对象不因重渲染、语言变化或 StrictMode Effect 重放重复通知。首页健康失败等待会话状态明确后决定是否通知，会话恢复失败时只保留会话通知。正常匿名与被取消请求不作为错误通知。

2026-10-26 用户后续明确：会话恢复、服务连接、账号资料、会员、用户列表及表单提交等请求失败只通过通知反馈；页面与页头不再保留“暂时无法…”概述、查看详情、恢复重试或重新检查按钮。正常登录、注册、搜索、导航与提交操作继续使用；受保护页面恢复失败时转向登录页并保留 returnTo，错误仍由 App 集中通知。字段校验统一使用 FieldFeedback 和 useFieldErrors，保留 aria-invalid / aria-describedby，并使用正常文字色；具体语言规则见[国际化约定](internationalization.md#全站通知与字段反馈2026-10-28)。

### Tooltip

当前接口只实现 content、children、side、align；下表其余可配置项保留为草案，当前固定延迟与交互以[Tooltip 视觉规范](visual-design.md#全局悬停提示)为准。

从 `@/shared/ui/tooltip/Tooltip` 导入。`children` 是一个能接收 ref 和事件的触发元素，优先原生 button；其可访问名称独立于提示内容。

| 属性 | 默认值与作用 |
| --- | --- |
| `content` | 必填文本，空白内容不显示 |
| `side` / `align` | `top` / `center`；四方向、start / center / end |
| `delayDuration` / `sideOffset` | 500ms / 8px；键盘聚焦立即打开 |
| `size` / `disabled` | `md` / false；支持 sm |
| `open` / `defaultOpen` / `onOpenChange` | 受控或非受控状态 |

悬停或聚焦打开，指针可移入提示内容；无超时，离开或失焦、Escape、触发器激活时关闭。纯触摸指针不触发 hover。提示使用 `role=tooltip` 关联 `aria-describedby`；已替换的原生 title 应移除，禁止在 Tooltip 内放交互元素。

### Alert

从 `@/shared/ui/alert/Alert` 导入。

| 属性 | 默认值与作用 |
| --- | --- |
| `tone` | `info`；支持四种语义状态 |
| `title` / `children` | 可选标题与正文 |
| `size` | `md` 16px 内边距；`sm` 12px |
| `action` | 可选重试等操作区域，等待使用 LoadingButton |
| `closable` / `onClose` | false / 关闭回调 |
| `announcement` | `off`；`polite` 使用 status，`assertive` 使用 alert |

静态说明默认不播报。动态紧急错误才使用 assertive；同一错误不要同时在 Toast、Alert 和其他 live region 重复播报。组件关闭后返回空内容，调用方可通过 key 或条件挂载重新展示。

### Popover

从 `@/shared/ui/popover/Popover` 导入。

| 属性 | 默认值与作用 |
| --- | --- |
| `trigger` / `children` / `title` | 触发元素 / 内容 / 必填可访问名称 |
| `side` / `align` / `sideOffset` | bottom / start / 8px |
| `size` | md 320px；sm 240px |
| `open` / `defaultOpen` / `onOpenChange` | 受控或非受控 |
| `closeOnOutside` / `closeOnEscape` | 均为 true |

点击或 Enter/Space 开关。打开后聚焦第一个可操作元素，没有交互元素时聚焦内容；Escape 返回触发器，外部点击允许焦点进入目标。默认非模态，不锁背景。屏幕边缘自动避让，内容超长时内部滚动。

### Dialog / ConfirmDialog

分别从 `@/shared/ui/dialog/Dialog` 与 `@/shared/ui/dialog/ConfirmDialog` 导入。

| 属性 | Dialog | ConfirmDialog |
| --- | --- | --- |
| `open` / `onOpenChange` | 必填，受控 | 必填，受控 |
| `title` / `description` | 标题必填，说明可选 | 均必填 |
| `size` | sm 400 / md 560 / lg 720px | 固定 sm |
| `children` / `footer` | 正文 / 操作区域 | 由确认流程生成 |
| `closeOnOutside` / `closeOnEscape` | 默认 true / true | 禁止外部点击；提交期间禁止 Escape |
| `intent` | 不适用 | default / danger |
| `confirmLabel` / `cancelLabel` | 调用方提供操作区 | 默认公共确认 / 取消文案 |
| `onConfirm` / `errorMessage` | 调用方控制 | 同步或 Promise 回调 / 可选本地化失败提示 |

打开时锁定背景滚动及键盘焦点；ConfirmDialog 优先取消。异步确认期间禁止重复提交和关闭；成功关闭，失败留在原框并显示持久 Alert。关闭后返回打开时的元素，已卸载则聚焦主内容区域。模态内 Tooltip/Popover 挂载到当前模态容器，Escape 每次仅关闭最上层。

## 样式规则

- 使用已有语义色和 4px 刻度；不提供任意颜色字符串属性。新颜色仅定义于 tokens.css，组件内不写字面颜色或 JSX style。
- 正文 16px，辅助说明 14px，弹窗标题 20px；Toast 的紧凑排版见对应章节。触摸目标至少 44px，焦点按全站约定使用填色、下划线或自身边界变化。
- 当前 Tooltip 为 ink / surface 反色、最大宽度 280px、圆角 10px；Toast 圆角使用 radius-panel。草案中的 Popover 圆角 12px；Dialog 圆角 20px，桌面内边距 24px、手机 20px。
- 当前 Tooltip 层级 300、Toast 400。草案中的 Popover 100、模态遮罩 200、Dialog 210；模态容器提供局部挂载位置，不使用全局浮层事件总线。
- Toast 与 Tooltip 遵循对应章节的专用出入场；其余草案浮层默认进入 160ms、退出 120ms、位移不超过 4px。减少动态时关闭过渡及动画，使用纯色表面和必要边界，不加渐变、玻璃或发光。
- Toast 固定底部，位置与安全区见 Toast 章节；草案中的 Dialog 用 100dvh 限高，正文滚动，标题和操作区域保留。
- 局部明确按钮和反馈色；role=alert 只表达播报语义，不再控制全站文字颜色。

## 目录与演示（未实施草案）

`shared/ui` 下按 scroll-area、toast、tooltip、alert、popover、dialog 分目录，TSX 与 CSS Module 相邻；feedback 类型、状态图标和关闭按钮供这些组件实际复用，不创建全站 barrel。全局滚动条 CSS 仅由 styles/index.css 加载。

`pages/components` 保存演示页、私有模拟任务 Hook 与双语资源。每区包含用途、参数、操作示例和状态；桌面分区目录与正文并列，手机目录换行。重置与离开取消计时器、关闭浮层、清空演示消息。页面不受登录或后端可用性门禁限制。

上述演示页与探索入口调整尚未实施。现有开发专用 `/__loading-preview` 和首页「探索功能」保持原有行为；本次错误迁移范围以 Toast 章节为准。

## 验证入口

- `pnpm check`：既有工程、国际化、通知测试与构建检查。
- `pnpm test:toast`：Node 受控时钟、通知去重、语言切换不重计时、表单错误分流与原生约束；不执行浏览器。本轮新增用例尚未运行。
- 草案 `pnpm test:ui --workers=1` 和 `JI_UI_BASE_URL` 尚未实现，不能作为当前验证入口。
- 测试的账号和健康响应为受控模拟，只证明前端边界，不证明远程服务和真实账号链路。人工读屏、真实手机软键盘和其他浏览器需要独立记录。

加载骨架使用 `Skeleton`（文字、圆形、矩形）和 `LoadingRegion`，统一带低对比度流光，减少动态时保持静态，具体规则见[加载反馈](loading-animation.md#局部等待与操作反馈)。
