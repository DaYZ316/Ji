# 2026-10-24 参考 Lusion 优化样式变量

## 范围与依据

用户要求参考 [Lusion](https://lusion.co/) 优化样式变量，并明确颜色不变。保留既有 Air Active / Night Pulse 配色、MiSans / Manrope 字体、Stitch 页面构图、文案与业务。本轮只调整通用排版、空间、尺寸、曲率和交互反馈；没有引入 WebGL、滚动接管、加载器、新依赖或新业务。

使用 agent-reach / Jina 读取站点内容，再通过 Chrome 查看加载后的页面及手机断点，读取可见 DOM 的计算样式和根变量。当前页面引用的样式表为 [Lusion 样式表](https://lusion.co/_astro/about.CNa9RfUh.css)。不以早期缓存或加载画面冒充最终参考效果。

| 从参考站实际读到的参数 | Ji 的取舍与应用 |
| --- | --- |
| 水平内边距 max(5vw, 40px) | 桌面同样使用流动边距，框架上限 1440 / 1120px；平板与手机另设安全尺寸 |
| 垂直内边距 clamp(30px, 4vw, 50px)、列距 2vw | 新增 page-top / bottom、layout-gap、section-gap、panel-padding 等语义变量；保留表单与数据列表所需密度 |
| 全局圆角桌面 20px、390px 下 10px | Ji 面板桌面 20px、手机 16px；输入 10px；既有特色面板继续组合统一圆角刻度 |
| 主操作为胶囊形，文字字重 500 | 共享按钮独立 radius-button，避免输入框与按钮被同一圆角变量绑在一起；控件 48px、首页主操作 56px |
| 大标题字距约 -0.02em，较紧行高、与正文有明显比例差 | 保留既有字体，中文标题用 500 字重与适合中文的行高；首页桌面 40～64px、手机 28～36px，工作页 32 / 24px |
| CTA 背景反馈 0.2s cubic-bezier(.35,0,0,1)，页头控件颜色反馈 0.4s | 采用相同缓动；Ji 颜色 200ms、箭头 400ms、按压 140ms，减少动态时关闭 |
| 390px 下水平边距 15px | Ji 改为最小 16px，消除文字贴边提示；不机械复制这一像素值 |

所有参数集中在 frontend/src/index.css，Shell、首页和账号页面使用语义变量消费；密集用户列表继续采用基础间距刻度。没有新增散落的局部色值。完整当前约定见[视觉设计](../visual-design.md)。

## 颜色与静态检查

修改前保存 CSS 基线于被忽略的 work/lusion-token-baseline。对 index.css 中带十六进制值的自定义属性按顺序逐项比对：**58 条声明全部相同**，包含明亮和深色映射。Logo、favicon、字体资源、HTML 主题色及业务代码均未在本轮修改。

- CSS 变量引用均有定义，没有缺失变量。
- pnpm typecheck、pnpm lint、pnpm build：通过，最终手机边距修正后重新构建通过。
- taste 源码检查：0 FAIL、1 WARN；信息蓝 #1D4ED8 是用户指定的现有颜色，按“颜色不变”保留，没有屏蔽规则。
- 文档链接和 git diff --check：通过。

## 浏览器覆盖与边界

布局矩阵使用独立浏览器上下文与受控 API 展示数据，避免依赖上一轮已无法用旧密码重新登录的测试账号。脚本拦截认证和账号读取请求，只为显示匿名、管理员、长用户名普通用户、免费 / 高级会员及无权限布局；不修改应用源代码、不写数据库、不把模拟身份当成真实权限验收。

work/lusion-layout.cjs 覆盖 12 个页面 / 身份状态 × 明暗 × 1440 / 768 / 390 / 320px，共 96 个组合，**0 FAIL**。检查横向溢出、遮挡、裁切、对比度、标题、控件和数据布局；复用 taste probe / frame / layout / app 与判断规则，没有屏蔽规则。首次发现 15px 手机边距提示后改为 16px，重新检查全部 48 个手机组合并合并结果。

保留 28 条提示：入口首页大标题 12 条，简短 404 / 无权限页面留白 8 条，首页相邻面板与表单反馈位置的留白 8 条；不为消除提示添加假业务或数据。结果为 work/lusion-layout-results.json，截图为 .taste-skill/lusion-tokens。通过 4 张联系图逐组查看 72 张主截图，并复看桌面首页、手机登录与真实会话中的工作页面。

额外确认注册密码不一致时显示错误且保留用户名；按钮计算样式使用指定缓动；prefers-reduced-motion 下过渡为 0s。这些属于本地 UI 分支检查，没有提交注册或改密请求。

通过 Chrome 中现有、真实的管理员登录会话，确认：

- 首页读取管理员身份与有效高级会员状态。
- 个人中心读取真实资料、会员等级和安全表单。
- 用户列表显示真实 23 人；搜索 visual_01 得到 1 行，清空恢复首屏 20 行。
- 手机列表保留用户名、身份、会员、时间与 UUID；首页主句两行且页面无横向溢出。

本轮没有重新输入或重置测试密码，没有宣称注册、登录成功、改密、退出和会话撤销事务全部重验。没有执行云端推送或部署，版本仍为 0.1.1。

## 视觉复核

ROUND 2

Seen in one second: 更大的两行主句、流动留白和胶囊操作，仍是 Ji 的明暗与橙色体系。

Idea (one sentence): 保留「迹」现有账号入口，用同一组空间和反馈变量形成轻快、连贯的操作节奏。

Live thing: 现有账号入口、真实用户搜索与服务连接操作。

Layout words by section: hero=原有主次双栏 / features=连续行 / membership=现有柔和橙底 / connection=轻量状态条。

Scores: design 7.5 · usability 8 · creativity 6.5 · content 8 → overall 7.5（自评，非用户接受分）。

Caps applied: 范围为既有应用的变量优化，不以新增摄影、三维场景或独创构图为目标。

Top three problems (most visible first), each with the screenshot it shows in and the fix:

1. 首轮手机页脚距离边缘 15px（home-anonymous-light-390）：将最小页边距改为 16px，并复查手机组合。
2. 首页双栏存在跟随主视觉高度的空隙（home-anonymous-light-1440）：保留已确认的构图，不用假内容补满；后续真实业务扩展另行设计。
3. 短状态页桌面内容稀疏（404-light-1440）：保留明确说明与返回操作，不新增占位模块。
