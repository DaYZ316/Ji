# 测试与验收

本文维护检查入口和可复用策略。任务交付与浏览器分工以[协作偏好](ai-collaboration.md#已确认的协作偏好)
为准；历史执行结果按需查[验收索引](verification/README.md)，不将旧结果当作当前提交的状态。

## 默认交付与可选本地检查

前端小改动默认不主动编译、构建、测试或打开浏览器；完成后本地提交，由用户体验。明确排错与检查任务按当次要求执行。后端需打包时默认跳过测试；必要回归及
CI 修复按任务范围检查。推送与版本规则见[Git 协作](git-workflow.md)和[版本管理](versioning.md)。

仅文档调整执行链接与差异检查，不启动应用或运行业务测试。删除已跟踪文档时先暂存本次删除，再运行链接检查；检查脚本按 Git
文件列表读取文件。

```sh
# 根目录：按任务选择
node scripts/check-docs.mjs
node scripts/version.mjs check
node --test scripts/tooling.test.mjs
git diff --check

# frontend：完整 CI 检查；单项命令见 package.json
pnpm check

# backend：完整 CI 检查；仅打包时使用 -DskipTests package
bash ./mvnw verify
```

本地复现 CI 的提交范围检查时，`node scripts/check-commit.mjs --ci` 需要 `GITHUB_EVENT_PATH` 指向包含 `before` / `after` 的推送事件 JSON；缺少该变量会报读取路径错误，容易被误判为脚本故障。

使用 Node 24、pnpm 与 Java 25 的项目声明版本；Windows 后端使用 mvnw.cmd。切换 Java 或移动包后清理旧 class。后端集成测试只连接独立
Docker 测试容器，不连接开发数据卷或真实云端缓存。CI 定义见[工作流](../.github/workflows/ci.yml)。

View Transition 的引用类型使用 `ReturnType<Document['startViewTransition']>`：当前 React Router 对该方法的补充声明与
TypeScript DOM 的 `ViewTransition` 不完全一致，直接标注后者会因缺少 `types` 属性而构建失败；不要通过修改依赖声明、类型断言或关闭检查掩盖差异。

## 内容入场时序验收

`pnpm test:startup` 包含启动遮罩、路由、通用入场和 Welcome 脚本动画的定向回归，覆盖遮罩完成才释放、等待期间移出视口、聚焦立即显示、卸载清理与减少动态。

浏览器检查须同时核对真实 CSS 动画与 Web Animation：数据在遮罩期间就绪时，两者保持第 0 帧；揭幕完全结束后才从起点播放，最终可见。用实际动画完成事件判断结束，不以固定延时推断；后台或繁忙页面可能跳过中间帧。受控数据场景只证明播放时序，不代表登录、接口或全部业务页面验收。

2026-11-15：35 项定向回归、生产构建及定向静态检查通过；构建仍有大于 500kB 的分块体积提示。复用本地 5173 服务，用真实启动遮罩、动作卡片 CSS、通用入场和 Welcome Hook 的受控页面通过 11 项浏览器时序检查，并确认首次滚动露出播放一次、滚回不重播；对照取消 CSS 暂停时，能复现卡片在遮罩内提前播完。真实动作库刷新后会话恢复超时并转到登录页，登录后的数据页面未完成浏览器验收。

## 检查范围

共用隔离 PostgreSQL 的测试新增独立 Spring 上下文时，按实际并发设置小连接池，并在仅本类使用的上下文结束后通过
`@DirtiesContext(AFTER_CLASS)` 释放资源。Spring 测试上下文缓存会保留各自的 Hikari 连接池；2026-11-09 新增 Streams 上下文后，CI
的后续测试曾因连接累积报 `too many clients already`。此类问题通过测试资源生命周期处理，不提高真实数据库连接上限。

命令及测试名是回归入口，不表示已经执行通过。受控 Hook、时钟、DOM 或模型替身不能证明浏览器、真实供应方或生产数据库可用。

小迹入口旋转的时序检查应覆盖：跨圈及思考／输出切换保留同一个原生动画实例和时间轴，快慢速率分别收敛到 1／0.3，结束收敛到 0，页面隐藏暂停、减少动态归零、卸载取消动画与帧回调。受控时钟可检查这些交接与清理，聊天渲染繁忙时的真实流畅度仍由用户本地体验确认。

Node 受控组件测试对页面私有 CSS Module 和 TSX 展示组件替身使用 `registerHooks.load` 返回纯 ESM 源码；直接对 TSX 调用
`mock.module` 可能在替换前触发未知扩展名错误，导致整份测试未启动。`mock.module` 之后的模块 URL 会追加 `?node-test-mock=`
查询参数，加载钩子应按 `new URL(url).pathname` 判断扩展名，不能直接用 `endsWith`，否则 TSX / CSS
替身会漏掉。训练实际值编辑测试沿用该加载适配，行为仍通过真实组件的状态与事件处理验证。

测试里对 `react-router` 的 `mock.module` 是整包替换：只要被渲染的页面经 `PageTransition` 等共享组件引入新的 router
hook（如 `useNavigationType`），所有这类测试都要补同名导出，否则报 “does not provide an export named …” 且整份测试未启动。CI 按
`&&` 顺序执行，首个失败会遮住后面的脚本，修复后需整条 `pnpm check` 重跑。本机默认 Node 可能是 v14，运行前切换到 Node 24。

页面把原生按钮迁移为共享 `Button`、`TextButton` 等组件后，受控渲染器的 `find` 只看到组件节点，原有
`node.type === 'button'` 查找会失效并读到 `undefined.props`；按钮交互断言需同时匹配原生 `button` 与共享组件类型。

`jioApi` 同时导入 `getAuthState`、`subscribeAuth`、`requestJson`、`requestBlob` 与 `requestEvents`；替换请求模块的测试即使只验证工具参数解析，也必须提供这些导出（以及 `useChatSession` 用到的 `aiChannels` 导出），否则 ESM 在加载测试文件时就会失败，业务断言不会运行。

组件内用早返回按 `document.visibilityState === 'hidden'` 收窄后，TypeScript 会把后续异步回调中的同一属性读取继续当作 `'visible'`，比较 `'hidden'` 报 TS2367；用函数封装读取状态，避免跨 `await` / 回调错误收窄。

| 范围             | 入口与重点                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
|------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 工具与规范       | tooling.test.mjs、test:standards：提交格式、版本、文档链接、导入边界、请求入口、Promise 与样式规则                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 国际化           | test:i18n、InternationalizationTests：资源键、插值、语言回退、服务端 fields、错误语言保留；中文新功能范围按国际化约定区分                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 会话与主页       | test:session：恢复去重、超时、401 与服务失败、取消 / 过期结果、退出隔离、写请求不重放、公开 / 登录后页面及安全回跳                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 通知与字段       | test:toast：计时、暂停、队列、去重、同 ID 更新、退出清理、语言切换、字段分流与真实表单处理函数                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 滚动与转场       | test:scrollbar、test:startup：显隐、拖动、键盘、边界、尺寸变化、真实启动阶段、取消 / 超时、连续跳转与卸载清理                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 用户与 OAuth     | test:users、UserProfileValidationTests、UserModuleTests、AccountFlowTests、GithubOAuthClientTests、GoogleOAuthClientTests、OAuthFlowsTests、OAuthAccountFlowTests：资料白名单、权限隔离、账号绑定、注册引导、状态变化、管理员调整会员等级（保留到期、Free 撤销）、会话撤销及并发                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 动作与素材       | test:exercises、ExerciseLibraryTests、ExerciseLocalizationTests、ExerciseStorageMigrationTests：导入与许可、排序分页、收藏 / 个人数据隔离、翻译、稳定 ID、分库与升级保护                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 配置与资源       | ConfigurationBindingTests、AiSseLimitsTests、AiTaskExecutionTests、RequestIdFilterTests：默认值、环境变量覆盖、非法 / 矛盾参数、脱敏、SSE 实例与用户上限、拒绝提交恢复、请求关联与异步清理                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 训练             | TrainingRulesTests、TrainingModuleTests，前端 training / trainingRequests 随 test:users：容量、记录类型、暂停与时间点恢复、快照、去重、并发冲突；历史分页与计划摘要数据库往返上限；实际值覆盖默认只读、按需修改、隐藏禁用、零值及显式清空、部分 / 全空完成与仍保留的非法字段校验；历史月历覆盖闰日、跨年、时区与夏令时、完整月份聚合、当天分页与删除同步，前端覆盖默认选日、安全回跳、缓存与过期请求隔离                                                                                                                                                                                                                                                                                                                    |
| 饮食             | NutritionRulesTests、NutritionModuleTests，前端 test:nutrition 随 check：油量三档无损与往返、训练日加成档位、推荐值回退、餐食 / 常吃 CRUD 幂等、四栏导航；真实迁移与识图质量待验收 |
| AI 基础与规划    | CredentialCipherTests、PublicEndpointTests、AiUpstreamTests、AiInfrastructureTests、AiQuotaServiceTests、AiQuotaServiceCacheTests、AiPointsTests、AiMembershipTests、PlanningRulesTests、AiPlanningTests，前端 aiPlanning / aiUsage 随 test:users：加密、地址边界、额度、用户事实、追问、来源、迟到结果、幂等保存与恢复；三种协议的认证 / 编码、工具参数分片、截断、错误分类、目录与生成地址分离、预览密钥复用及 V29 旧连接迁移；四类供应商额度解析、状态映射、端点识别、60 秒缓存、10 秒刷新节流、并发合并、连接用量汇总、删除快照、隐藏暂停与可见刷新；Free 拦截、Go 官方积分与 BYOK 拒绝、Plus 自定义渠道、订阅月窗口与 Token 折算                                                                                                                                                                                                       |
| 小迹协作         | JioTaskTests、AiUpstreamTests，前端 jio / agent 随 test:users：自主工具循环、三档授权、确认去重、归属与资料冲突、异步恢复、预览修订、跳转回报及训练调整的原子应用                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Chat 与站内通知  | AgentStreamDecoderTests、ConsentRulesTests、JioTaskTests、BufferedChatTextTests、ChatLiveTextTests、ChatLiveStreamTests、ChatSignalsTests、ChatStreamsIntegrationTests，前端 chatTransport / jio / markdownStream / markdownRenderer / liveReplies / liveReply 随 test:users：跨片段文字 / 工具参数、真实流式首段、慢保存不阻塞读流、live 槽位与增量事件序列、同 ID 合并与回退、结构完成判定 / 骨架与原文降级 / 公式与代码转义 / HTML 与危险协议过滤 / 帧合并与减少动态、渲染提交与持久化版本交接、轮询抢先与 SSE 追加去重、按序完成及停止屏障、提交后唤醒 / 回滚隔离、隔离 Redis 的跨实例广播 / 降级恢复 / 数据库游标补读、Vite 同源代理、聊天确认 / 修改 / 含糊回复、停止与迟到内容、通知去重 / 已读 / 归属及删除后的回跳 |
| 缓存             | UserProfileCacheTests、UserProfileCacheIntegrationTests：绝对截止时间、提交失效、旧读取回填、删除失败、慢查询、Mapper 查询次数与 Redis 故障降级                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 数据库与认证清理 | DatabaseIntegrityTests、EnumMigrationTests、AuthCleanupTests、AuthCleanupJobTests、AuthCleanupConfigurationTests：新库 / 升级、约束、分批清理、锁跳过、回滚、调度与数据保留                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 模块与事务       | ModularityTests、ModuleBoundaryTests：闭合边界、循环与显式依赖、包分层、事务内用户锁与会员批量查询                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## 认证、请求与受控测试排查

- 新增 API 或 HTTP 方法时同步核对 `SecurityConfiguration` 的精确路由规则；控制器存在并不代表请求可达，默认 `denyAll`
  会使遗漏的已登录路由返回 403。用真实认证及 CSRF 的集成请求区分安全拦截与业务校验，不通过放宽整个路径或绕过安全链修复。
- Cookie / CSRF 使用遵守 Domain 和 Path 的 CookieManager，覆盖真实目标路径；不要手工拼 Cookie 掩盖路径问题。旧 Cookie 用模拟
  Set-Cookie 响应加入，避免无 Domain 导致删除身份不匹配。
- CSRF 路径断言放在认证写入之前，认证流程可能清除旧令牌。并发请求前获取令牌，并发阶段后重新获取；同时保留无令牌拒绝和合法请求成功的断言。
- OAuth 管理写接口若需要刷新 Cookie，应位于其 /api/v1/auth 作用域，或明确设计其他会话证明。回调使用前端公开
  origin，经同源代理访问后端。
- 绑定 / 注册选择阶段应断言零写入，继续后再提交；登录 / 注册两步表单先进入密码步骤，再调用真实提交函数。不能通过删掉旧断言适配新页面。
- 同一会话续期应保持会话对象身份，避免卸载资料页；真实登录和换账号仍须发布新会话。覆盖慢请求、刷新、取消和跨标签变化。
- 测试加载器给无关 UI、主题或 AI 设置提供最小替身，不扩展 OAuth 请求模拟掩盖依赖泄漏。页面断言限定在 main 等目标区域，避免匹配页头读屏文字。
- GitHub 头像问题先检查实际 API_PROXY_TARGET 与响应字段，再检查解析和展示；本地源码不能证明旧云端后端已经返回 avatarUrl。
- 测试隔离真实 OAuth 环境变量；生产配置检查使用测试专用 HTTPS 回调，不放宽生产校验、不修改真实密钥。Google
  模拟验证不能替代真实回调与密钥轮换。
- 本地完整后端 `verify` 报 `Production authentication cookies must be secure` 时，先检查 `backend/.env`：`application.yml`
  会可选导入该文件，其中的 `AUTH_COOKIE_SECURE=false` 会覆盖 prod 测试默认值。临时移开 `.env` 使测试与 CI
  一致，检查结束后恢复；不要通过关闭生产校验或修改默认值绕过。也不要用 `AUTH_COOKIE_SECURE=true` 覆盖整个测试进程：
  dev 测试经 HTTP 访问，Secure Cookie 不会发送，注册等写入会批量报 `CSRF_INVALID`。
- 新增迁移表后同步更新 `DevelopmentInfrastructureTests`、`ProductionInfrastructureTests` 的表集合与
  `DatabaseIntegrityTests` 的最新迁移版本号；只写迁移不改验收断言会让后端 `verify` 在表数量或版本比较上失败。
- 前端页面在 effect 中新增 `window` 下拉刷新等监听后，受控 React 测试会同步执行 effect，需在测试顶部补
  `globalThis.window = new EventTarget()` 及实际调用的 `matchMedia` 等能力；`react-i18next` 替身对省略命名空间的
  `useTranslation()` 应回退到 `common`。开始训练等流程改走确认弹窗后，测试按 `start → 重新渲染 → confirmStart`
  驱动，不继续断言首次点击即写入。

## 数据、迁移与 AI 排查

- 新增迁移同步完整建库的最新版本、表集合和 schema 断言。按当前迁移核对 dev 的 public 与 prod 的 ji，不把旧文档中的表数作为固定要求。
- 上游调用的容量信号量在工作线程退出后才释放。调用方被中断后立刻再发请求可能得到 `AI_UPSTREAM_BUSY`（2026-12-10 CI 偶发），测试对 BUSY 做短时重试，而不是放宽生产容量语义。
- MyBatis-Plus 实体和 UpdateWrapper 不得重复给同一列赋值；需清空的实体字段明确更新策略，Wrapper
  只承担必要条件。账号计数、锁定清空和版本递增显式写入，不依赖脏检查。
- 带参数 CASE 排序引发自动 count 改写时，用真实 HTTP + PostgreSQL 复现，再显式计数并关闭自动 count；覆盖总数、首尾页、空页和排序。
- 池化连接 setSchema 后在 finally 恢复 schema，事务 rollback 并恢复 autoCommit；只关闭连接可能污染后续测试。单类通过后，按问题需要检查完整套件隔离。
- numeric 按数值比较，不依赖 BigDecimal 小数位；Mockito 为已有抛错桩改值时使用 doReturn；HTTP
  时间戳与浏览器的毫秒精度一致。共享测试容器的全局预算在预算用例前重置。
- 分表升级同时保护附属关系、收藏、翻译和 UUID；合并视图不可在 UNION 上加 FOR UPDATE，应锁稳定身份。可预期的不可用结果用
  Optional 等明确表达，避免外层捕获后事务仍 rollback-only。
- AI 规则检查原文事实引用、必要条件、未知负重确认和禁止编造；覆盖处理中放弃、迟到结果、超时重放、版本冲突、重复保存与额度。受控模型只能证明编排，不能证明真实模型理解质量。
- 会员积分检查覆盖 Free 的 403、Go 仅官方渠道、Plus 的 BYOK、订阅月窗口（含 31 日锚点）和输入 / 输出 Token 折算；受控 Token 不代表真实供应商计费，页面与真实订阅开通由用户验收。
- Agent 的前值 / 版本快照经过 JSON 往返后，数字按数值语义比较，避免 Long、Integer
  或小数精度表示差异造成假冲突；覆盖已有非空资料和真实版本化写入，不能只测空值或创建路径。
- SSE 检查必须覆盖首段早于响应结束、断线补取和异步结束阶段；无状态 JWT
  的身份只保存到同一次请求属性供异步重派使用，不通过放开匿名异步访问掩盖结束阶段鉴权问题。聊天确认恢复原工具轮次后，提交结果不明时同时核对持久用户条目的
  operationId，不能只看 lastTurnOperationId，也不能重发模型轮次。
- 前端测试加载器解析 `@/` 指向的精确文件（含 CSS）后再尝试 TS 扩展；不要改写依赖包已存在的相对 CommonJS 文件解析，避免破坏
  React 命名导出分析。页面隔离测试给新增的无关通知入口提供最小替身。
- Redis 空 URL 可能在业务开关关闭时仍使自动配置失败；启用路径与 REDIS_URL 映射一起验证。TLS 用应用实际客户端和实际时限检查，TCP
  或宽时限 PING 不足以证明可用；环境策略见[开发环境](development.md#云端个人资料缓存)。

## 开源动作导入与国际化回归（2026-11-02）

- 固定来源 JSON 哈希、许可和稳定 UUID，检查清洗去重、未知分类拒绝、生成 SQL 与清单一致性。媒体运行
  `node scripts/exercises/import-free-exercise-media.mjs --verify`，核对哈希、尺寸、解码、署名及人工媒体保护，不能仅检查文件存在。
- V16 的旧 ID 全保留只适用于该阶段；V17 清理需分别验证收藏、管理员修订和个人复制品，后续已有训练引用必须扩展保护。历史种子仅用于不可变迁移复现，不是当前导入来源。
- 译文先检查重复 JSON 键、来源
  ID、字段边界和步骤行数，再人工复核数值及动作术语；中英文数字与语序不能仅按字符串判错。补空按字段保护人工值，验证收藏 /
  个人动作和重复执行。
- 保留一份原始回传包后再删散批文件；个人复制品可能共享旧媒体，清理必须检查这些引用。透明黑线稿须检查深色主题可见性。
- Windows 固定 SQL 检查失败时先核对 CRLF 与 Git
  内容，不据此改写已发布迁移。数据与专业审校的实际边界见[来源验收](verification/2026-11-02-exercise-source-i18n.md)。

## 小迹可靠性与专业建议评估

`PrescriptionRulesTests` 的12个受控场景覆盖混合重量、默认条件、未知限制、引用修正、历史匹配与旧参数；`JioTaskTests`
覆盖实际工具循环、两次相同问题停止、混合预览/保存及快照。`ResearchRulesTests` 覆盖摘要/字幕/简介、伪造来源、哈希/摘录错配、冲突保留、响应容量和正文总超时；
`ResearchIntegrationTests` 在独立 PostgreSQL 容器验证并发占额、失败计费、缓存过期/复用、会话来源隔离和预算。
`DatabaseIntegrityTests` 覆盖 V26 → V27 保留旧操作及新约束。

真实模型对比入口 `AgentBehaviorEvaluationTests.compareLegacyAndCurrentWithAnIsolatedRealModel` 默认跳过，避免 CI
访问付费模型。显式在进程环境安全设置 `JI_EVAL_API_KEY`、`JI_EVAL_BASE_URL`、`JI_EVAL_MODEL` 后执行
`bash ./mvnw -Dtest=AgentBehaviorEvaluationTests test`，只发送12个合成脱敏场景；不连接
Spring、数据库或真实用户，所有业务写入被隔离，搜索返回未配置降级。基线取提交 cbe1cee 的系统提示及旧计划级重量门槛，当前使用实际工具解码、条件/逐动作规则和
Skill。基线契约用当前公共字段投影保留旧字段，不能据此声称完整重放旧服务。

输出 `backend/target/ai-behavior-evaluation.json`，逐场景记录 before/after、首次有效预览、修复次数、用户问题数、终态及引用校验；引用的语义支持程度标为需人工复核，不能把
ID/摘录通过当作专业正确。受控单元测试不填写真实模型改善率；没有模型凭据时报告待运行。可用 `-Dji.eval.report=/绝对路径/报告.json`
指定位置，报告不提交。Tavily 真实连通入口 `TavilyLiveTests` 默认跳过；在进程环境安全设置 `TAVILY_API_KEY` 与
`JI_TAVILY_SMOKE_TEST=true` 后执行 `bash ./mvnw -Dtest=TavilyLiveTests test`，恰好发出 Search 和 Extract
两次请求，不连业务库、不自动重试，核对正文/范围后输出 `target/tavily-live-verification.json`。不能用替身测试代替。

## 浏览器及真实运行

以下只在用户明确要求相应验收时执行；默认由用户体验。详细行为按[视觉设计](visual-design.md)、[基础组件](ui-components.md)、[加载反馈](loading-animation.md)
及业务主题核对。

- 页面覆盖明暗主题、320px 起窄屏、长文案、空数据、键盘、触摸与减少动态；表单检查输入保留、取消、禁用、重复提交、失败恢复和卸载取消。
- Welcome 检查分支、返回、资料保存 / 跳过 / 刷新恢复、资料预览增删、窄屏避让；节点、标题、曲线与视窗同步，快速反向从中途衔接，不能出现旧值闪回或结束后二次位移。
- 日期检查草稿、闰年 / 月末、未来日期及键盘；数值控件检查边界、步长、空值默认定位、取消不写入默认值、滚轮与弹层关闭后的页面滚动。
- Tooltip 在恢复焦点后误弹时检查 focus 恢复与 :focus-visible；鼠标移开不弹、再次悬停正常、Tab 即时提示、触摸不弹。
- 动画清理同时检查 Animation 已 cancel、effect 清空、节点及根标记删除；仅节点消失或 getAnimations
  为空不足以证明清理。覆盖快速反向、创建失败、跳过、离屏、卸载与减少动态；这不等于测得 GPU 内存回收。
- 文字退出后闪回先检查结束填充与基础透明度，直到 React 移除前保持旧值透明；覆盖清空、单字删除、替换及途中继续输入。
- 滚动条覆盖页面、内层容器与弹层的无溢出、拖动、开关、动态内容及减少动态中途启用；忙碌按钮检查三点、aria-busy、尺寸稳定及失败恢复。

## 部署检查

部署步骤见[开发环境](development.md)。AI 按确切 SHA 核对 GitHub CI、Vercel Ready 与 Render
Live；部署后的业务验收由用户完成。只有明确要求运行验收时才执行以下检查。

- linux/amd64 后端镜像配独立 PostgreSQL：非 root、容器外访问、PORT / SERVER_PORT 优先级、缺必需配置失败；表集合按当前迁移核对。
- 暂停本次测试数据库后整体健康 503、liveness 200，恢复后整体健康恢复；不操作开发数据卷。
- Vercel 同源代理核对 Render HTTPS 目标、API / 健康路径、静态优先与页面回退；检查公开域名静态资源、子路径、匿名 API
  拒绝和生产文档关闭。
- 账号闭环核对 CSRF、Secure / HttpOnly Cookie、注册登录、刷新轮换、改密撤销、退出、多标签同步及数据库真实会话；OAuth
  另验真实供应方和代理的 Set-Cookie / Location。

## 记录要求

检查事实记录日期、提交 /
范围、环境、命令、结果及未验证项。新的可复用策略更新本文或对应主题；只有独立部署证据、重要迁移验证或未完成验收值得单独留档，并加入[验收索引](verification/README.md)
。不逐次追加格式整理、重复构建结果或聊天流水；过期过程从 Git 历史查阅。

### 小迹侧栏 Markdown 验收（2026-11-13）

2026-11-13 阅读修复使用 `frontend/tests/fixtures/markdown-reading.md` 固定样例，定向运行 markdownStream、markdownRenderer、markdownImage、liveReplies、liveReply 共 37 项通过；应用 TypeScript 检查及本次 TS／CSS 文件的 ESLint、Stylelint 通过。覆盖真实语义节点、上下标与转义、实际代码高亮 token、原文复制、三种列对齐、折叠体 Markdown、脚注跨消息锚点、危险属性和协议、图片错误回退，以及逐字符增量扫描、停止和持久化版本交接。受控图片事件不证明远程图片可访问，静态 DOM 不证明页面视觉通过；未运行完整构建或浏览器验收。

Streamdown 默认粗体可能输出带 Tailwind 类的 span；项目未生成这些工具类时，只给 strong 写 CSS 无法修复。排查格式缺失需同时核对解析后的 DOM 与局部样式；代码高亮回归需等待实际语法加载并断言 token，而不能只检查 pre 标签。新测试使用 mock.module 的 exports 参数，图片替换的迟到错误不影响新 URL。

用户本地继续核对双主题、320px 窄屏、桌面与专注模式，重点体验结构骨架按块替换、停止后原文保留、历史不重播、长回复输入响应、阅读锚点、复制、脚注回跳与折叠开关。真实模型生成、字体实际加载和流畅度仍待用户验收。
