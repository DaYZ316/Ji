# 国际化架构与接入

本文是国际化行为、资源归属及迁移规则的主要维护位置。前端分层见[前端规范](frontend-standards.md)，接口边界见[架构约定](architecture.md)，实际检查结果见[国际化验收](verification/2026-10-25-internationalization.md)。

## 当前范围

支持 `zh-CN` 和 `en`，首次访问默认中文；手动选择保存在原有 `ji.locale`。不按浏览器自动选择，不修改 URL，不保存账号语言字段。无效值及存储不可用时默认中文，存储不可用不影响本次访问切换。

首批迁移登录前后页头、导航、品牌无障碍说明、跳过链接、会话守卫、服务连接状态、默认页脚和 404。首页正文、产品示意界面与自定义页脚已接入中英文；登录、注册页已接入独立的双语 auth namespace，Welcome 引导使用双语 welcome namespace；其他账号和管理员页面的业务内容仍为中文；账号组新增的返回按钮、资料编辑与管理员用户管理文案已接入仅中文的 account/users namespace，英文选择下回退中文。后端现有错误及前端通知、字段校验支持中英双语，不代表全站正文已经完成翻译。

## 前端分层

| 位置 | 职责 |
| --- | --- |
| `frontend/src/shared/i18n` | i18next 实例、Locale、偏好读写、公共资源、日期与数字格式化 |
| `frontend/src/pages/<路由组>/locales` | 本组已经迁移的页面资源；当前包括 not-found、home、账号组内的 auth、welcome 双语资源，以及仅有中文资源的 account |
| `frontend/src/app/i18n.ts` | 汇总资源并声明全站类型，允许依赖 pages 与 shared |

运行时语言只来自 i18next。主题偏好继续由原有 preferences 管理，不维护第二份语言状态。入口在 React 渲染前初始化内置资源；`initReactI18next` 连接组件更新，不需要额外状态仓库。

首批资源静态打包，不安装浏览器语言检测、HTTP 加载、翻译平台或懒加载插件。仅在真实业务迁移时增加 namespace，不预建 home、account、users 的空资源。

### 默认开发范围

2026-10-26 用户明确确认：后续开发默认只搭好国际化框架并填写中文内容，不主动补英文或其他语言；用户明确要求国际化时，才补齐对应范围的翻译。中文文案集中到所属 locales，通过现有翻译入口读取；未翻译页面保持 contentLang="zh-CN"，英文选择下使用中文回退。双语完整性检查仅适用于明确完成双语迁移的资源，后续新增中文 namespace 时同步调整检查范围，不复制中文冒充英文翻译。

### 登录与注册（2026-10-27）

本次用户明确要求登录、注册国际化，并说明中文为填充文案，英文应独立设计，不以逐字翻译为目标。认证资源位于 `pages/account/locales/auth.zh-CN.ts` 与 `auth.en.ts`，注册为 `auth` namespace；不为其他账号页面补英文。

覆盖品牌区、标题、字段与占位、提交与忙碌状态、页面切换、密码显隐与步骤无障碍标签、改密成功提示、字段校验、第三方登录与找回密码的未开放通知。英文品牌主句为 “Small steps. Lasting progress.”；用户反馈注册标题应控制在一行后，精简为 “Start with Ji”，保留原有字号；行动按钮仍明确表达创建账号。按用户本次纠正，登录与注册页的英文返回按钮统一只写 “Back”。认证正文语言跟随当前选择，校验状态只保存语义键，在渲染时翻译，切换语言保留输入和当前步骤。服务端错误继续保留响应原文及语言。

沿用现有约束：登录用户名 3～32 位、密码最多 128 字符，注册用户名 6～32 位、密码 8～64 字符；国际化本身只对齐文案；后续注册分步调整与登录共用步骤组件，详见[视觉设计](visual-design.md#登录表单参考调整2026-10-27)，字段约束、认证接口和安全回跳保持原有规则。`pnpm test:i18n` 的双语资源完整性范围加入 auth。按前端小改动约定，本轮未执行构建、测试或浏览器验收，保留本地供用户体验。

### Welcome 引导（2026-10-29）

用户要求优先国际化 Welcome，引导英文根据应用功能独立撰写，不以中文逐句翻译；现有中文暂时保留，后续单独重写。`welcome` namespace 覆盖 GitHub 关联 / 创建账号、密码设置与注册后资料引导，中文复用 account 资源，英文独立维护；其他账号正文仍按原范围回退中文。页面正文语言跟随选择，日期和数字选择器的操作、无障碍标签与日期显示使用当前语言，输入格式和存储单位不变。资源完整性检查包含 welcome；本轮未运行测试、构建或浏览器验收。

### 使用约定

Welcome 授权流程左上角退出按钮使用 “Cancel” /“取消”，对应取消当前授权；表单内返回选择的 “Back” 和资料完善页的退出登录文案分别保留（2026-10-29 用户要求调整左上角文案）。

界面说明、提示、通知和字段反馈的中英文文案不以英文句点或中文句号结尾；多句内容保留句中标点。后端返回并展示给用户的错误与校验文案遵循相同规则（2026-10-29 用户明确要求）。

资源使用 TypeScript 对象和 `as const`，使用语义键。公共 namespace 为 common，页面 namespace 例如 notFound。类型汇总留在 app，shared 不反向引用页面，即使只是类型导入也不例外。

```tsx
const { t } = useTranslation('common')
return <a href="#main-content">{t($ => $.navigation.skip)}</a>
```

语言按钮先通过[Logo 填充与扩散转场](loading-animation.md#首次进入与语言切换2026-10-26)呈现等待，内部仍通过共享 `setLocale()` 切换并保存选择、同步文档 lang；不要在组件中直接调用 changeLanguage。切换不重建路由、不清空表单、不刷新会话、不重发失败请求。不增加跨标签页语言同步行为。

文案按整句翻译，动态内容通过插值传入，数量通过 count 交给复数规则。链接及强调需要嵌入句子时使用 Trans；禁止字符串拼句、HTML 注入及把翻译结果写成模块级常量。

英文运行时缺项回退中文，空串也回退；CI 要求已注册资源完整，回退不是遗漏翻译的交付标准。用户名、UUID、角色及会员枚举等原始数据不翻译；页面迁移时为展示标签建立映射。

### 内容语言与格式

根元素 lang 跟随选择。Shell 默认正文语言为 zh-CN，已迁移页面通过 contentLang 明确传入当前语言；公共区域单独标记当前语言。自定义页脚沿用正文语言，品牌文字“迹”标记中文。

日期与数字通过 `formatDate(value, locale, options)`、`formatNumber(value, locale, options)` 调用原生 Intl；locale 必须显式传入。日期不强制时区，继续使用浏览器时区。语言不改变 API 时间、存储单位或用户数据。原 date 工具作为尚未迁移页面的中文兼容入口保留。

## 后端与错误协议

请求内核为所有 /api/v1 请求设置当前 Accept-Language，包括 CSRF、刷新和重试。语言在每次实际发送时读取；已发送请求保留自身语言。

后端 AcceptHeaderLocaleResolver 支持中文、英文及其地区变体，缺省或不支持时回退中文；Spring 消息资源为 UTF-8 的 messages.properties（中文）及 messages_en.properties，关闭服务器系统语言回退。

ApiProblem 保存状态、稳定业务 code、消息键及参数，业务服务不进行翻译。ProblemResponses 通过 shared 公开接口统一生成 MVC 与 Security 的错误；安全错误直接使用请求解析语言，不依赖 DispatcherServlet 后才建立的上下文。校验注解使用资源键，保持原有约束与每字段首条错误。

- 保留 HTTP 状态、业务 code、fields 字符串映射及成功 DTO；标准 MVC 错误继续不额外添加业务 code。
- 本地化 title、detail、校验字段文案；错误响应设置实际 Content-Language 为 zh-CN 或 en。
- MVC 标准异常保留协议相关响应头，例如 Allow、Accept；不暴露异常内部信息。
- 不修改数据库、认证算法、Cookie、权限、接口版本、健康 JSON、日志或 OpenAPI 说明语言。

### 前端错误展示

ApiError 保存服务端文本、code、fields 和响应语言；缺少 Content-Language 时使用该请求发出时的语言。服务端文案只在后端资源中维护，前端不建立重复业务错误翻译表。

状态保存 ErrorDescription，通过 ErrorText 渲染：服务端错误保留原文与 lang，切换语言后不重译、不重发；网络、超时、无效响应及未知异常保存本地语义键，在渲染时使用当前语言。请求边界以 RequestFailure 标明传输失败与已发送写请求的结果不确定性，不把普通 TypeError 或任意异常归为断网。新接入页面不得提前把本地错误翻译成字符串存入状态。

## 检查与后续迁移

`pnpm test:i18n` 纳入 pnpm check，使用 Node 原生测试及真实 i18next，覆盖资源键、空文案、插值一致性、各语言复数形式、偏好、格式、错误语言和请求时机。

i18next selector 的类型检查能拒绝未知键和 options 中缺失的插值，但当前库允许完全省略普通插值的 options。因此 CI 额外检查可静态解析的 `useTranslation('namespace')` + `t($ => $.key)` 调用。动态键须使用类型化映射并测试，不以该静态检查宣称覆盖任意表达式。

后端独立 MVC/Security 测试覆盖语言协商、双语业务错误、字段校验、CSRF、401、无效 JSON 与不支持媒体类型；完整集成测试由 GitHub CI 在隔离容器执行。通过 Git 推送触发云端部署并核对两个平台的确切提交。按用户本轮最新确认的[分工](ai-collaboration.md)，部署后由用户进行功能验收，不把本地构建、受控响应或平台状态写成用户已验收。

首页已按本次要求接入中英文。其他页面在用户明确要求国际化时，再补齐文案、标签、状态、日期和枚举展示；默认按上述范围接入框架并填写中文。资源随实现加入，不预建训练、饮食和支付资源。

## 全站通知与字段反馈（2026-10-28）

用户明确要求覆盖现有功能的成功、信息、提醒、错误和字段校验；英文独立设计，使用自然、直接、面向用户的表达，中文先用常用、准确的填充文案，后续可单独润色。此次授权覆盖这些反馈的双语内容，不扩展正常页面正文翻译。触发规则、时长和展示方式统一见[通知组件](ui-components.md#toast--message)。

- 通用反馈归 common，认证反馈继续归 auth。账号、用户管理、动作库分别注册 accountFeedback、usersFeedback、exercisesFeedback，资源在所属路由组 locales/feedback.zh-CN.ts 与 feedback.en.ts；这些 namespace 全量双语检查，未迁移的 account/users/exercises 正文继续回退中文。
- 前端业务通知通过 LocalizedText + 类型化 selector 在渲染时翻译，不提前把 t() 结果存入 Toast；插值保留 provider 等原始数据。切换语言只更新已有节点，不重新 show、不重启计时，不触发业务请求。
- 后端 title、detail、fields 在 messages.properties 与 messages_en.properties 维护；英文资源须独立完整，不以中文回退作为完成。程序化资料 PATCH 校验通过 ConstraintViolationException 返回相同 VALIDATION_ERROR / fields 映射；未知异常返回安全的本地化 500，详情仅记录于服务端。权限与 CSRF 提示分别表达，无权限不再建议刷新。
- 请求边界只接受结构有效的 JSON ProblemDetail，不展示代理 HTML、非标准异常体或未知异常 message。读取失败区分连接、超时和无效响应；已发送写请求遇到断连、超时或无效响应时提示结果未确认。CSRF 前置读取及会话刷新失败不能说业务写入结果未确认；不新增自动重试。
- 表单通过 useFieldErrors / FieldFeedback 分流；服务端字段必须实际有对应展示位置才能消费，未识别字段保留一条通知兜底。用户名占用、原密码错误可定位到对应输入项；普通登录信息错误仍保持统一消息，不拆分账号是否存在。原生必填、范围、长度和格式校验由现有表单反馈位置显示当前语言，保留 aria-invalid / aria-describedby。
- 英文使用 Log in / Log out，不用 Success!、Operation failed 或技术异常名；成功说明结果，错误只补充真实可执行的下一步。会员限制不引导尚未开放的购买流程；提交结果不明时不得宣称未保存或可立即重复提交。

回归入口与本轮未执行项见[测试说明](testing.md#通知与反馈国际化回归2026-10-28)。
