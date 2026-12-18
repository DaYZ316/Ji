# AI 接入

## 会员 AI 权益、双层路由与 FEFO 积分账本（2026-12-15 更新）

- 会员等级沿用数据中的 `FREE / MEMBER / PREMIUM / DIRECT`，界面统一显示为 `Free / Go / Plus / Direct`。权益由后端按当前订阅与账号角色判定，前端名称和按钮状态不作为授权依据。
- **双层工作负载与主渠道统一（V41 / V45）**：内部划分 `FAST_STRUCTURED`（结构化轻量请求：`meal-parse`、`meal-refine`、`exercise-substitutes`、`set-adjustment`、`workout-reports`）与 `DEEP_AGENT`（深度推理与重编排：对话 Agent、`program-draft` 周期草案、旧规划会话）。两者统一跟随用户当前选中的主渠道与模型（官方当前激活渠道 / 内置服务或 Plus / Direct BYOK 主连接）；2026-11-27（V45）已移除独立的「设为轻量」渠道覆盖选择。
- **Free（¥0 参考）**：开放全部 `FAST_STRUCTURED` 与 `DEEP_AGENT` 官方 AI 能力，不开放自定义渠道（对应请求返回 403 `AI_PLAN_REQUIRES_PLUS`）。注册后首次活跃懒发放一次性 **600 体验积分**（`FREE_WELCOME`，永久有效，不随 90 天清理回收），并按 `Asia/Shanghai` 自然日提供 **15 积分/日**签到奖励（`DAILY_BONUS`，默认滚动 7 天有效，全功能通用、无余额封顶，需用户手动签到领取后才入账）。
- **Go（`MEMBER`，¥6/月参考）**：仅使用官方「小迹官方 AI」，不能新增、编辑、切换或调用自带密钥连接，相关请求返回 403 `AI_PLAN_REQUIRES_PLUS`。按订阅生效日起每 **7 天**自动重置 **2,000 积分**（`cycle:MEMBER:*`，当周期有效）+ **50 积分/日**签到奖励（滚动 7 天有效，无余额封顶）。
- **Plus（`PREMIUM`，¥18/月参考）**：开放自定义渠道（BYOK）与官方积分双通道，按订阅生效日起每 **7 天**自动重置 **7,000 积分**（`cycle:PREMIUM:*`，当周期有效）+ **150 积分/日**签到奖励（滚动 7 天有效，无余额封顶）。自定义渠道消耗用户自己的服务商额度，不计入迹的官方积分。
- **Direct（`DIRECT`，¥68 永久买断参考）**：永久开放第三方渠道（BYOK，0 官方积分消耗），并**保留小迹官方渠道作为应急兜底**：懒发放一次性 **1,000 永久官方应急积分**（`direct_welcome`，`TYPE_FREE_WELCOME`，永久有效）+ **30 积分/日**签到奖励（滚动 7 天有效），不发放 7 天循环订阅池。新增首条个人连接自动激活 BYOK，支持自由切换回官方渠道；删除最后一条连接时平滑回退 `BUILTIN` 而不再报错。管理员账号保留双通道与不限积分维护例外。
- **永久积分加油包与四级 FEFO 账本（V46 / V54）**：所有发放记录存入 `ai_point_grant`（按 `(user_id, grant_key)` 幂等；`welcome`、`direct_welcome` 与每 7 天 `cycle:*` 在读取或调用时自动同步；`DAILY_BONUS` 通过 `POST /api/v1/ai/daily-bonus/claim` 手动签到入账，同日升级自动补差；`TOPUP_PACK`（`grant_type = 3`）通过 `POST /api/v1/ai/points/redeem` 核销 16 位积分码入账，参考档 ¥6/3,000、¥18/10,000、¥48/30,000，永久有效且跨档位保留；撤销或切换订阅立即停用原周期批次，历史 `monthly:*` 批次自动标记 `INACTIVE`）。扣费按 **四级 FEFO（先到期先扣）** 顺序依次扣除：`DAILY_BONUS`（7 天滚动）→ `SUBSCRIPTION_MONTHLY`（当期 7 天周期 `cycle:*`）→ `FREE_WELCOME`（`welcome` / `direct_welcome` 永久体验与应急分）→ `TOPUP_PACK`（永久积分加油包最后消耗）；排序先按上述四级顺序，再按到期时间、创建时间与批次 ID，避免每日签到与 7 天周期池同时到期时因时间戳相同而误扣周期池。`FAST_STRUCTURED` 轻量请求官方渠道固定每次 **1 积分**；`DEEP_AGENT` 按上游 Token 折算：`积分 = max(1, ceil((输入 Token × 输入倍率 + 输出 Token × 输出倍率) / 1000))`，默认输入 1 分/K、输出 2 分/K、每次至少 1 分。请求开始前在用户锁内检查总可用积分 ≥ 预占分并先占 1 分，响应后按实际 Token 补差（超出剩余积分时扣至 0 不变负，下一次请求返回 429 `AI_QUOTA_EXCEEDED`）；上游未返回 Token 或请求失败时仍保留已占的 1 分，不估算也不退款。BYOK 与管理员不扣积分。
- 当日官方来源调用次数、Token 与实耗积分继续按日汇总 `ai_daily_usage`；`ai_point_grant` 仅由定时清理任务分批删除已过期超过 90 天的历史批次（`expires_at IS NOT NULL`），永久 `FREE_WELCOME` 与 `TOPUP_PACK` 行永不清理。原有 `AI_LIMIT_*` 每日次数限制（含 `AI_LIMIT_DIRECT_*`）继续保留为可选运维上限，默认空值不限额。
- `GET /api/v1/ai/settings` 的 `plan` 与 `GET /api/v1/ai/plan` 返回等级、`aiEnabled`、`officialEnabled`、`byokEnabled`、`usesPoints`、`admin`、`totalPoints`、`baseRemainingPoints`、`baseTotalPoints`、`dailyRemainingPoints`、`dailyGrantPoints`、`dailyTtlDays`、`nextDailyExpiryAt`、周期基准（`monthlyPoints`）、窗口起止（`periodStart` / `periodEnd`）、`cycleDays`、`topupRemainingPoints` 及 `dailyClaimedToday` / `dailyClaimable`。`POST /api/v1/ai/daily-bonus/claim`（登录、CSRF）按自然日幂等入账；`POST /api/v1/ai/points/redeem`（登录、CSRF，复用 `membership_redeem` 限流）核销积分加油码并返回 `{grantedPoints, codeMask, plan}`（管理员返回 403 `AI_POINTS_REDEEM_UNAVAILABLE`）。`GET /api/v1/ai/points` 返回积分账本明细（`plan`、`billing` 含 `cycleDays`、`grants` 与 `dailyUsage`），供 `/account/ai/points` 展示并支持直接兑换积分码。
- 管理员积分兑换码接口 `/api/v1/admin/ai/point-codes`（`POST ""`、`GET ""`、`DELETE "/{id}"`，仅 `ADMIN`）与会员码共用 `/admin/redemption-codes` 管理页面。
- 配置：`AI_POINTS_FREE_WELCOME`（600）、`AI_POINTS_FREE_DAILY`（15）、`AI_POINTS_GO_CYCLE`（2000）、`AI_POINTS_GO_DAILY`（50）、`AI_POINTS_PLUS_CYCLE`（7000）、`AI_POINTS_PLUS_DAILY`（150）、`AI_POINTS_DIRECT_WELCOME`（1000）、`AI_POINTS_DIRECT_DAILY`（30）、`AI_POINTS_CYCLE_DAYS`（7）、`AI_POINTS_DAILY_TTL_DAYS`（7）、`AI_POINTS_INPUT_PER_1K`、`AI_POINTS_OUTPUT_PER_1K`、`AI_POINTS_MIN_REQUEST`、`AI_POINTS_FAST_FIXED`。积分与窗口由后端计算，不新增前端可写字段或在线支付入口。

## 官方渠道管理（2026-11-17）

管理员从账号菜单或管理导航的「系统模型服务」进入 `/admin/ai`，可新增、编辑、删除多个官方渠道，获取模型、测试连接，并将其中一个设为全站官方服务或停用官方服务。接入表单复用个人连接的两步流程与三协议；保存或测试不会自动启用。当前渠道须先切换或停用才能删除。管理员共同维护同一组官方渠道，普通用户无法访问 `/api/v1/admin/ai/**`，写请求保留 CSRF 校验。

V35 新增独立的 `ai_official_channel` 与单行 `ai_official_selection`，不复用管理员的个人连接。密钥使用现有 `AI_ENCRYPTION_KEY` 加密，并绑定官方专用命名空间及渠道 UUID；管理响应不返回明文、密文或 Nonce。原地址编辑可留空保留密钥，改变接口前缀须重新填写；模型预览只允许同源复用。地址策略、DNS 校验、超时与禁止重定向继续复用现有上游实现。

尚未在管理页选择或停用时，官方服务沿用 `AI_BUILTIN_*` 环境配置；首次选择或停用后由数据库配置接管，停用不会回退环境渠道。普通用户仍选择 `BUILTIN` 且不提交渠道 ID，只接收统一的「小迹官方 AI」名称、可用状态与当前模型，不获取官方渠道地址或配置列表。聊天、规划、连接测试及模型发现共用官方渠道解析；已发出的上游请求沿用已解析配置，后续上游调用读取当前渠道，不提供失败自动切换。用量继续计入官方来源与全局预算，管理员的模型发现和连接测试也计入官方次数。

管理 API：`GET /settings`、`POST /connections`、`PUT /connections/{id}`、`DELETE /connections/{id}`、`PUT /selection`（`channelId=null` 停用）、`POST /models/preview` 与 `POST /connections/{id}/checks`，统一前缀 `/api/v1/admin/ai`。配置变更通过单行锁串行化；网络调用在事务外执行，测试结果仅在配置仍匹配时回写。回归入口为 `OfficialAiTests`，页面交互及真实供应商连通性由管理员部署后验收。

系统渠道额度使用 `GET /api/v1/admin/ai/connections/{id}/quota?refresh=false`，仅管理员可读。后端根据保存的实际地址识别供应商并解密对应渠道 Key；浏览器不接收 Key，不要求管理员另填账单凭据。查询不计入模型调用次数，备用渠道也可查；系统缓存与个人连接隔离，配置快照同时参与缓存和并发请求标识，修改配置后的新请求不会合并到旧请求。

系统渠道图标通过 `POST /api/v1/admin/ai/connections/{id}/icon` 获取，复用个人服务的后端图标抓取、地址校验与图片清洗流程，不发送模型 Key，不计入模型调用次数。页面按服务地址缓存当次访问的结果，列表与当前服务共用图标；失败时保留首字母／本地服务图形，离页中止请求，不弹业务错误通知。

官方渠道添加／编辑页读取配置期间使用与步骤导航、表单字段和底部操作同构的共享 Skeleton；失败即结束骨架并使用现有错误通知。草稿头像通过 `POST /api/v1/admin/ai/icons/preview`（`baseUrl`）预览，仅管理员可调用且保留 CSRF 校验；按地址 origin 缓存，输入防抖 450ms，切换 origin 或离页中止旧请求，迟到图标不覆盖新地址。预览不发送 Key，沿用图标抓取的地址、DNS 和媒体校验，失败回退不影响表单保存。

管理页左侧激活渠道行提供停用图标，沿用启用图形并将箭头反向，保留 Tooltip、键盘名称及成对悬停反馈；尚未接管环境服务时，左侧显示对应的激活环境服务行以提供相同停用入口。右侧当前服务只展示服务信息与额度，不再放置停用按钮；左右分区、额度区不绘制分割线，右侧无面板底色和圆角外框。

当前服务的额度重置时间使用相对倒计时：不足一天显示小时／分钟，超过一天显示天／小时，保留第二个单位的零值（例如「24天0小时后重置」）。页面可见时每 30 秒更新，重新可见立即校正；时间已到但尚未取回新窗口时显示「等待额度更新」，不直接认定供应商已重置。无效时间不展示，页面不展示查询更新时间。

管理页左侧为已配置渠道列表，右侧为「当前服务」，额度进度条、余额与刷新图标统一放在当前服务内部。桌面右栏随页面滚动吸附在全局页头下方；超高时仅右栏内容滚动，不遮挡页头，窄屏改为列表下方正常排列。只查询当前激活渠道，可见时立即查询并每 60 秒更新，切换激活渠道、停用或离页时中止旧查询并忽略迟到结果；尚未选择数据库渠道的环境服务不查询备用渠道。刷新失败保留上次成功数据并标为过期，不把余额或查询状态当成连通性测试。

个人大模型服务页面移除连接测试和今日用量区，选中个人连接时复用渠道额度展示及刷新，仅查询当前连接；选中官方服务时不查询个人连接额度。

## 输入框切换渠道（2026-11-15，2026-11-27 更新）

小迹侧栏的新对话与已有对话输入框共用途径选择器，可切换官方与已保存的个人连接；官方途径在收起按钮和展开列表均统一显示为「小迹」（英文「Jio」），不展示渠道名称与模型名。入口使用自适应紧凑胶囊，最大宽度 10rem，悬停使用中性半透明底色，窄屏可收缩、超长模型名省略，与权限和发送按钮保持同行，权限位于左侧、途径选择靠发送按钮一侧。展开列表显示「渠道名称 · 模型」，按最长选项自适应宽度，至少与入口等宽，受视口两侧 8px 留白约束并靠入口右端对齐，每个选项保持单行、超长省略；未启用的官方服务和未保存密钥的连接不可选择。复用账号级 `GET /api/v1/ai/settings` 与 `PUT /api/v1/ai/selection`，同时按账号缓存在浏览器 `localStorage`（退出登录自动清理），二次打开优先渲染缓存并静默刷新；冷缓存首次加载及切换渠道期间展示共享 `Skeleton` 流光占位并播报等待说明，读取失败显示「渠道暂不可用」。切换保存期间禁止发送，处理中及提交期间禁止切换，避免一轮工具处理混用渠道；失败走全局通知并保留原选择。途径旁提供额度监听：选择官方途径时直显月度剩余积分（管理员显示不限积分，悬停查看总额与重置时间）；选择个人连接时自动监听对应连接额度并显示入口图标（偏低/耗尽时高亮提示），点击展开浮层查看额度窗口进度、重置倒计时、可用余额及手动刷新；两者均在可见轮询、聚焦恢复与对话完成流事件后自动刷新。

## 供应商预设、模型发现与三协议（2026-11-11）

2026-11-17：个人连接与系统模型服务的模型配置默认显示下拉选择，首次点击或键盘打开时自动调用对应的模型预览接口，入口中央显示共享三点加载动画，完成后展开可搜索列表。同一份配置在当前编辑期间复用已获取的列表；切换平台、修改地址、密钥、协议或模型目录会清空候选并在下次打开时重新获取。加载期间阻止重复请求、模型切换与保存，保留焦点和 Escape / Tab 关闭能力；关闭后迟到结果不重新打开下拉，离页中止请求。返回空列表、获取失败或既有模型不在列表中时保留模型值并转为手动填写，失败仅走全局通知。移除独立的「获取模型」按钮，手动填写入口始终可用；获取列表仍计入当日调用次数，不代表生成或连通性测试成功。

- 新增与编辑连接共用两步表单（2026-11-12）：第一步「连接服务」选择可搜索的供应商预设，填写名称、接口前缀与密钥，协议和模型目录按需展开；第二步「选择模型」显式获取候选列表，或直接手动填写模型
  ID。切步保留草稿与候选，进入下一步先校验连接字段，保存前校验全部字段；字段失败会展开所属步骤并聚焦，请求失败走全局通知。选择预设保留用户自定名称，切到自定义不清空草稿；切换不同地址的预设清空临时密钥，修改地址、密钥、协议或目录清空旧候选，离页中止请求并忽略迟到结果。模型获取成功后，空默认模型进入列表选择，列表外的既有模型保留为手动输入，空列表显示手动填写提示；两种输入方式可切换。编辑时原地址且已有密钥可留空沿用，换地址须重新填写；支持临时密钥显隐，切步和保存时重新隐藏。获取与保存期间操作互斥。保存只新增或更新连接，不强制切换默认来源，也不自动进行生成测试。页面新增文案使用中文
  `aiConnection` namespace，其他语言回退中文；布局与动效见[视觉设计](visual-design.md#大模型服务添加与编辑2026-11-12)。
- 内置预设由项目维护：OpenAI、Anthropic、DeepSeek、阿里百炼（北京 / 新加坡）、硅基流动、智谱、Kimi（国内 / 国际）、MiniMax（国内 /
  国际）、OpenRouter、OpenCode Zen（按量）与 OpenCode
  Go（套餐），保留“自定义”。预设只提供建议，全部字段可修改。预设名称按界面语言显示：品牌名保留原文，括号中的地区与计费方式本地化；后端仍维护中文规范名称，前端按预设
  ID 取本地化文案，未匹配的预设回退后端名称。新建连接时用当前语言的厂商名称作为建议配置名称；已保存连接的名称若仍是预设默认名称（中文规范名或任一语言文案），列表、编辑页标题与图标字母按当前语言显示，用户改过的名称保持原样。
- OpenCode 的生成前缀与模型目录分离：Go 为
  `https://opencode.ai/inference/go/openai/v1`（Chat Completions / Responses）和 `https://opencode.ai/inference/go/anthropic/v1`（Anthropic
  Messages），目录为
  `https://opencode.ai/inference/go/v1/models`；Zen 对应 `https://opencode.ai/inference/openai/v1`、`https://opencode.ai/inference/anthropic/v1
  ` 与 `https://opencode.ai/inference/v1/models`。Go 文档按模型列出了原生协议，选择已知模型时页面同步协议和对应前缀；未知模型保留用户当前选择，不按名称猜测，也不通过失败重试探测。
- OpenCode Go 另提供 Claude Code 使用的 `/zen/go` 前缀：`https://opencode.ai/zen/go`、套餐网页 `https://opencode.ai/go
  ` 与已带版本的 `/zen/go/v1` 都归一到 `/zen/go/v1`，Anthropic Messages 发往 `/zen/go/v1/messages
  `，Chat Completions / Responses 也使用同一版本前缀；需要时在自定义地址中填写该前缀并选择 Anthropic 协议。`/zen/go` 的目录为 `
  /zen/go/v1/models`，官方 `/inference` 前缀的目录仍按上一条归一。生成请求携带文档要求的 `x-opencode-session
  `，值为按“用户 + 对话 / 连接”派生的稳定 UUID，不暴露用户标识；客户端标识使用 `User-Agent: Ji/1`。连接测试、规划与小迹对话共用该规则。
- OpenCode 连接上的模型名末尾 `[1M]` 会在保存和请求时移除，与模型目录的 ID
  对齐；其他供应商保留原样。模型预览同时返回归一化后的接口前缀与目录地址，页面用它们回填“连接设置”，保存仍把与
  `<接口前缀>/models` 相同的目录视为默认值。
- 连接新增供应商标识、协议与可空模型目录地址（V29）。协议编码固定 `CHAT_COMPLETIONS=0`、`RESPONSES=1`、`ANTHROPIC_MESSAGES=2`
  ，旧连接默认保持 Chat Completions。模型目录默认是接口前缀下的 `/models`，可填写同源完整地址；目录与接口前缀共用现有
  HTTPS / 本地开关、DNS 解析、禁止重定向、1 MiB 响应上限与超时限制。
- 新增 `POST /api/v1/ai/models/preview`（登录、CSRF）：接收未保存的地址、协议、目录、密钥与可选的本人连接 ID，返回模型
  ID、名称及预设可确定的协议 / 前缀。编辑时密钥留空只会在请求地址与原连接同源时复用已保存密钥；临时密钥不落库。预览同样计入当日
  BYOK 次数。旧 `POST /models` 与模型 ID 列表保持兼容，按连接的协议和目录读取。
- 连接测试、普通生成、小迹 Agent 的流式与非流式请求统一按协议编码和认证：OpenAI 兼容使用 Bearer；Anthropic 使用 `x-api-key`
  与 `anthropic-version: 2023-06-01`。Chat Completions 与 Responses 使用 `/chat/completions`、`/responses`，Anthropic 使用
  `/messages`。请求把内部对话转换为 Responses 的 `input` / `function_call_output` 或 Anthropic 的 `system`、`tool_use` /
  `tool_result` 内容块；流式解析覆盖文字、工具参数分片、结束状态与 Token 用量，工具结果按原生调用 ID 回传。Responses 使用
  `store=false`，不使用服务端续接；可见思考与原生续接信息分别处理，见下文输出设置。
- 上游错误按响应状态与结构化错误类型区分路径、认证、权限、模型、参数、流式与工具能力，不再把全部 400 / 422 归为“不支持”。新增
  `AI_UPSTREAM_PERMISSION_DENIED` 与 `AI_REQUEST_INVALID`；反馈不包含密钥或原始响应正文。
- 连接地址、密钥、模型、协议或目录变化会清除旧测试结果；测试回写同时核对保存时的密钥、地址、模型、协议与目录，防止迟到结果覆盖新配置。内置服务新增
  `AI_BUILTIN_PROTOCOL`（默认 `CHAT_COMPLETIONS`）与可选的 `AI_BUILTIN_MODEL_CATALOG_URL`，默认行为不变。
- OpenCode Go 官方定位为编程 Agent，是否允许健身用途的「迹」仍须平台确认；协议兼容不等于套餐可用于本产品。真实
  OpenCode、Anthropic、OpenAI Responses
  调用与页面效果仍待验收，不通过伪装客户端绕过用量监控或使用限制。定向检查与未验证边界见[三协议验收](verification/2026-11-11-ai-protocols.md)。

## 用量与额度（2026-11-12）

- 独立页面 `/account/ai/usage` 使用「渠道额度／迹内用量」分段切换；用量默认今日，可选近 7 天或近
  30 天。页面复用双主题、共享按钮与加载反馈，供应商单项失败只在该连接内显示。
- 渠道额度按真实域名与路径识别，不按供应商名称或预设猜测：OpenCode Go 使用 `/zen/go/v1/usage` 的滚动、周、月窗口；MiniMax
  国内 / 国际使用 `/v1/token_plan/remains` 并优先读取 `model_remains` 中的聊天模型；智谱个人 Coding Plan 使用
  `/api/monitor/usage/quota/limit` 的 `TOKENS_LIMIT` / `TIME_LIMIT` 窗口；Kimi Code 使用对应官方域名的
  `/coding/v1/usages`，兼容 camelCase 与旧版窗口格式；百炼 Coding Plan / Token Plan 首期只显示「需要控制台授权」及官方控制台入口。普通
  Kimi、OpenCode Zen、百炼按量连接不会冒充套餐连接。
- 页面可见时立即查询，之后每 60 秒刷新；隐藏、离页或退出登录后暂停，重新可见时立即刷新，并提供手动刷新。后端只缓存成功结果 60
  秒，同一连接的并发查询合并；手动刷新可绕过缓存，但两次出站查询至少间隔 10 秒。缓存绑定用户、连接和配置快照，改密钥、改地址、改模型或删除连接立即失效。
- 返回查询时间、窗口、剩余比例、套餐与能力状态；区分 `NO_SUBSCRIPTION`、`AUTH_FAILED`、`UNSUPPORTED`、`UNAVAILABLE` 与
  `CONSOLE_AUTH_REQUIRED`。鉴权失败或暂时不可用时保留上次成功窗口并标记过期；缺失值显示未知。剩余不超过 20% 显示低额度状态。Kimi
  页面注明上游额度数据可能偏差。
- 余额补充适配 DeepSeek `/user/balance`、Moonshot 国内／国际 `/v1/users/me/balance`，按账户余额及币种展示，不伪造百分比。`QuotaView.balances` 使用十进制字符串保留金额精度，缺失分项为 null；OpenRouter `/api/v1/key` 按明确的 `limit` 与 `limit_remaining` 计算 Key 限额比例，`limit=null` 表示 Key 未设限，并不表示账户余额无限。仅余额的平台不显示进度条。OpenAI、Anthropic、硅基流动、百炼按量与 OpenCode Zen 当前不以模型 Key 猜测账单接口，返回不支持状态及固定控制台入口；硅基流动已下线的 `/user/info` 不接入。自定义／中转地址不因供应商标签而获得官方额度适配。

  接口依据：[DeepSeek](https://api-docs.deepseek.com/api/get-user-balance/)、[Moonshot 国内](https://platform.kimi.com/docs/api/balance)、[Moonshot 国际](https://platform.kimi.ai/docs/api/balance)、[OpenRouter](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key)、[硅基流动接口下线公告](https://docs.siliconflow.cn/docs/release-notes/overview?release=api-service-adjustment-userinfo-endpoint-deprecation)。测试使用受控供应商响应，不代表真实 Key 的额度查询已验收。
- 额度查询只由后端解密密钥，使用固定供应商地址映射，沿用地址校验、DNS 校验、禁止重定向、1 MiB 响应上限与 6
  秒超时；不消耗迹的模型调用次数或官方积分，不增加后台轮询、站内提醒、自动切换来源或阻止生成。
- 新增连接维度每日聚合表 `ai_connection_usage`（V31），记录用户、日期、来源、连接标识、名称 / 供应商快照、模型、请求类型、次数、已知
  Token 与未知 Token 次数。模型查询、连接测试、普通生成和小迹 Agent 在现有统一入口按每次实际请求计一次，Agent
  多次模型调用分别计数，额度查询不计入。官方来源同时按订阅窗口累计 `ai_daily_usage.points`（V36）；BYOK 只记录次数与
  Token。新聚合与原占额在同一短事务完成，外部 HTTP 始终在事务外执行。
- 按请求开始时的连接和模型归属；切换默认连接不会改写已开始请求的归属。模型查询使用 `*`
  作为模型标识，页面显示为「模型查询」。删除连接后保留统计快照并标记已删除；未保存配置的预览归入「未保存配置」。旧
  `ai_daily_usage` 继续提供来源总量，旧记录不补造连接或模型细分。
- 时间范围按 `Asia/Shanghai` 自然日计算，近 7／30 天包含今天；记录保留 90 天并沿用分批清理。Token 缺失保持未知并标注统计不完整，不估算金额，也不把缓存
  Token 重复计入输入总量。

新增接口：

| 接口（前缀 `/api/v1/ai`）                                  | 用途                                                                |
|------------------------------------------------------------|---------------------------------------------------------------------|
| GET /usage/summary?period=TODAY\|LAST_7_DAYS\|LAST_30_DAYS | 返回区间、来源总量、连接与模型汇总、细分起始日期及 Token 完整性     |
| GET /connections/{id}/quota?refresh=false                  | 返回本人连接的额度窗口、状态与查询时间；`refresh=true` 请求手动刷新 |

现有 `GET /usage` 保持兼容。检查范围见[测试说明](testing.md)
，数据结构见[数据库规范](database-standards.md#ai-连接用量与额度v31)。

## 侧栏 Chat、流式恢复与通知（2026-11-05）

- 侧栏布局（2026-11-13 用户修正）：继续由全局页头承载会话标题、历史、新对话和展开三个原有图标，AI 入口兼任关闭；侧栏内部不设独立标题栏。桌面正文让出
  480px，窄屏与专注模式占满页头下方。底部输入、草稿、权限、复制以及 Markdown／LaTeX
  和结构块骨架保持。布局、焦点和动效见[视觉设计](visual-design.md#小迹工作台与侧栏2026-11-04)。
- 历史会话按今天／昨天／近 7 天／更早分组，单行展示标题、状态和时间；接近底部滚动翻页并按 ID
  去重，首次六行骨架、追加两行骨架。删除前读取任务版本，确认时可同时删除来源额外记忆；删除当前对话回到新对话。打开对话显示共享四点加载动画。当前没有置顶、收藏或历史搜索入口。
- 日常聊天继续使用同一 Agent、记忆及训练工具。侧栏桌面与业务页并排，窄屏全屏；支持历史会话、新对话、输入保留和逐步文字；工具与预览按助手消息分组展示。AI 输出及输入区尺寸变化时自动跟随底部，内容增高本身不解除跟随；用户向上滚动时暂停，回到底部、点击新消息或发送消息后恢复。阅读历史不强制滚底，向上加载保留位置。
  自动滚动的帧取消后须清空调度标记，避免开发环境 StrictMode 重挂载 Effect 后无法继续调度。`/ai` 工作台已删除（2026-11-05 用户要求），路由暂时为空白页；详情和记忆路由继续可用。
- 回复与流式架构（2026-12）：取消任务级 `/tasks/{id}/live` 与 Harness 逐项确认，改为单一长连接 `GET /api/v1/ai/tasks/{id}/stream`（SSE）驱动，并辅以 `GET /api/v1/ai/tasks/{id}/snapshot` 做首屏并发拉取与冲突兜底刷新。SSE 建立时立即推送数据库与内存运行中心 `ChatRunHub` 合并后的权威 `snapshot`（支持刷新、切走恢复及多端同步），随后实时推送 `message_start`、`text_delta`、`reasoning_delta`、`reasoning_done`、`message_done`、`tool_start`、`tool_done`、`title_updated`（标题概括完成后直推前端页头与历史并同步任务 `version`）、`turn_done`/`turn_stopped`/`turn_error` 与 10 秒心跳注释。同用户在 `ChatStreamService` / `ChatUpdates` 各保留最多 3 条并发订阅，超出时主动回收最旧连接并立即释放 `AiSseLimits` 名额，防止页面反复刷新在代理链路下堆积挂死流触发 429 `AI_STREAM_LIMIT`。前端 `useChatSession`（`useReducer` + RAF 批量更新）与 `JioChat`（侧栏与 `/ai/tasks/:id` 详情页共用）按时间顺序自然渲染思考、工具单行可折叠条、Markdown 回复与跳转按钮，并在遇到 409 `AI_PLANNING_CONFLICT` 时自动拉取最新快照刷新版本、安全重发或消除过期冲突。
- Agent 后台提交后由独立异步执行器立即派发并在虚拟线程运行，不依赖前端保持连接；`ChatRunHub` 每 1.5 秒无锁检查点持久化生成中增量（与终态持久化互斥防回写覆盖）。`POST /tasks/{id}/stop` 在任务 `OPEN` 期间容忍标题或工具导致的版本推进，立即中断运行线程并通过 `CloseMode.IMMEDIATE` 立即关闭底层上游 HTTP 客户端释放并发容量，同时在中断收尾清理积分与进度前暂清线程中断标记以避免数据库驱动异常。上游流式读取兼容尾随 `usage` 分片、正常 `length`/`end_turn` 截断及洁净 EOF，单框上限 2 MiB。
- **工具直行与按需跳转**：移除 `ask_user`、`skill_read`、`ConsentRules`、`PrescriptionRules`、3 级信任菜单与待确认弹窗（保留数据库表列兼容）。模型直接执行读写工具并将结果或错误返回模型处理；仅当模型实际调用 `navigate` 工具且执行成功时，前端才在该条回复下方内联渲染对应 `<Link>` 跳转按钮（如 `/training/plans/{id}/read`、`/training#schedule`、`/training/workouts/{id}`、`/profile` 等）。当模型同一步输出非空最终正文且仅调用 `navigate` 并全部成功时，`AgentRuntime` 直接落库工具结果并发送 `turn_done` 收束本轮，避免跳转按钮后再触发多余二次复读调用（`navigate` 失败或正文为空时仍回传模型继续）。2026-12-06 约定：从 AI 对话界面点击站内页面跳转入口（含 `navigate` 跳转按钮、上下文关联链接、正文站内链接及渠道配置/升级跳转）时，普通左键跳转会顺便调用 `jio.close()` 关闭 AI 模块（无论桌面 `docked`/`expanded` 模式还是窄屏），修饰键新标签打开、消息内 `#` 锚点及外链保持原行为。

新增接口均要求登录，写操作保留 CSRF：

| 接口（前缀 `/api/v1/ai`）                     | 用途                                                               |
|-----------------------------------------------|--------------------------------------------------------------------|
| GET /events?after=游标                        | 用户级任务状态与通知事件；失效游标返回 RESET                       |
| GET /tasks/{id}/stream                        | 会话级单一长连接（SSE，推送 snapshot、流式正文/思考、工具与标题）  |
| `GET /tasks/{id}/snapshot` | 会话最新权威快照（与 SSE 首帧同构，用于首屏加速与版本冲突恢复） |
| `GET /tasks/{id}/images/{imageId}` | 读取本人会话上传图片原始字节（Private 缓存 1 小时，越权或不存在返回 404） |
| `POST /tasks/{id}/stop` | 携带 operationId、version，幂等停止本轮并中断模型线程与上游连接 |
| GET /notifications、GET /notifications/unread | 分页通知和未读数量                                                 |
| PUT /notifications/{id}/read                  | 按本人通知 ID 幂等标记已读                                         |

已移除旧的 `/tasks/{id}/live`、`/tasks/{id}/permission`、`/tasks/{id}/tools/{call}/draft`、`/tasks/{id}/tools/{call}/decision`、`/tasks/{id}/tools/{call}/client-result` 与 `/tasks/{id}/continue` 接口。`POST /tasks/{id}/turns` 与 `GET /tasks/{id}` 保留底层字段结构以兼容数据库迁移。

- **渠道识图模态校验与多模态对话（V56，2026-12-18）**：
  - `ai_connection` 与 `ai_official_channel` 新增 `vision_supported`（默认 `false`）与 `vision_checked_at`；`AI_BUILTIN_*` 新增 `AI_BUILTIN_VISION_SUPPORTED`（默认 `true`），`AiModels.Plan` 暴露当前主渠道是否具备识图能力的 `visionEnabled`。
  - 新增渠道、修改核心连接配置（接口地址、密钥、模型、协议）或尚无识图检测时间戳时，后端在事务外执行轻量多模态探测（`AiUpstream.probeVision`，发送纯 Java 生成的 32×32 纯红 PNG 并核对三协议文本回复含 `"red"` / `"红"`，15 秒超时、0 积分消耗）；非识图模型或探测失败仍允许保存（记为 `visionSupported = false`），执行连接测试时同步刷新识图状态。
  - 若当前激活渠道不具备识图能力，`AiInlineService.mealParse`、`AiMealLogService.submit`、`AgentRuntime.submit` 及 `AiService` 出站图文调用均返回 `403 AI_VISION_UNSUPPORTED`（纯文本对话与纯文本记餐不受影响）。
  - 小迹侧栏及新对话输入区在激活渠道支持识图时提供上传按钮、拖拽与粘贴截图（每条消息最多 4 张，前端压缩后单张 ≤ 2 MiB，支持空文本纯图发送，切换至非识图渠道自动清空待发送图片并提示）。`POST /tasks/{id}/turns` 放宽请求体上限至 `BODY_LIMIT_CHAT_TURN_BYTES`（默认 10 MiB）；图片经 `AiImageCodec` 校验魔数后存入 `ai_task_image`（外键级联随会话与条目删除），`agent_state` 仅存轻量化 `imageIds` 引用，运行前最多水合最近 3 轮图片，切回纯文本渠道时将历史图片轮次自动降级为文本提示。用户气泡缩略图通过受鉴权的 `GET /api/v1/ai/tasks/{id}/images/{imageId}` + 有界 ObjectURL 缓存加载，并接入共享 `ImageViewer`。

## 会话标题自动生成（2026-11-13）

- 仅用于新建的小迹对话（任务类型 `AGENT=2`）：创建时先沿用首条消息截取标题；用户提交首条消息后立即在后台按首条问题语言生成一次简短标题（若首条消息明确声明目标语种则遵循声明语种，无法判断语言时参考账号界面语言再退到中文），不等待模型回复。训练规划、本次训练调整、历史会话和已有专用标题不参与。
- 标题只依据首条用户问题生成，不读取回复、工具结果、用户资料、记忆或思考内容；回复为空、失败和停止都不影响已开始的标题请求。后续轮次不会再次生成。
- 请求复用 `AiService.generate`，不开放工具调用，使用独立 10 秒超时；提交时固定当时选中的连接与模型，之后切换来源不改写本次目标。额外请求按普通生成计入现有用量。
- 后台执行并限制并发；失败、超时、额度不足或返回无效标题时保留原首条消息标题，不自动重试、不发送通知，也不改变聊天正文、工具或轮次状态。
- `ai_task.title_attempted` 为内部“已尝试”标记：历史任务迁移为已处理，新小迹任务初始化为未处理；提交时通过一次条件更新同时认领并置 `title_generating`，恢复、重复提交和多实例同时到达时只有一个执行。失败也保持已尝试。
- 任务响应携带 `titlePending`（仅表示小迹对话正在生成标题）。前端在页头标题位置显示骨架，标题结果到达后至少保持约 650 毫秒再淡入；失败时骨架结束后恢复原首条消息标题。生成中标记在成功时与标题、版本同一事务清除，失败或超时也会清除。
- 成功后只更新标题和版本号，保留原 `updated_at` 以免改变历史排序，并发布现有 `STATE` 事件同步页头和历史列表；会话已删除时条件更新不命中，不回写。首轮目标在 `title_source`、`title_connection_id`、`title_model` 中固定，连接删除或不可用时同样保留原标题。
- 不新增公开接口、手动重命名或重新生成入口，也不新增模型配置项。标题清理接受单行结果，去掉常见引号、Markdown 包裹和句末标点，并要求至少包含字母或数字；含汉字不超过 20 字，不含汉字（英文等）不超过 60 字符，超出视为无效。结构与迁移见[数据库规范](database-standards.md#会话标题生成标记v32)；定向检查见[标题生成验收](verification/2026-11-13-chat-titles.md)。

## 用户消息编辑与重新发送（2026-11-14）

- 适用范围：小迹自由对话（`AGENT`）中的任意用户请求，包括加载更早消息中的请求。用户气泡的复制按钮默认隐藏，悬停气泡或键盘聚焦时显示，触屏设备保持可见；编辑按钮沿用现有铅笔图标与 24px 操作区。任务处理中（思考、输出或调用工具）隐藏编辑按钮，停止、等待回答或完成后重新出现。中断算本轮结束，已输出内容持久保存并保持 `INTERRUPTED` / 中断标记，刷新仍可查看。点击编辑后在原气泡位置展开多行文本框、取消与「保存并重新发送」，底部输入区草稿不受影响；打开或取消编辑不删除消息。
- 提交前去掉首尾空白，空白或超过 4000 字符不发送；提交期间禁用编辑区和操作，失败保留编辑内容并走现有全局通知。重新发送保留目标用户气泡的消息 ID 与历史位置。编辑区提示「重新发送将删除此后的对话，不会撤销已完成的操作」，不增加二次确认，样式兼顾明暗主题、手机、键盘焦点与减少动态。
- `POST /api/v1/ai/tasks/{id}/entries/{entryId}/resubmit`（登录、CSRF，202），请求体为 `operationId`、`version` 和 `message`，返回更新后的任务。服务端校验消息归属、任务为可编辑的自由对话、版本一致且当前没有有效租约的生成任务，并要求该请求属于带 `agent_state` 的 `TURN`；过期租约不阻止编辑，旧轮次同时失效。重复操作沿用现有 operationId 幂等机制。VERSION 不变，无数据库迁移。
- 保存时在同一用户锁内按目标条目的 `created_at + id` 截断历史，删除其后的用户请求、助手回复（包括中断正文）、错误与工具展示条目，失效 `NEW` / `WAITING` / `CLIENT` 调用并结束相关未完成轮次。此前对话、`APPLY` / `EDIT` / `MEMORY` 审计记录、已执行的业务修改、额外记忆和方案修订继续保留。助手条目删除前先清理对应工具记录，避免外键清空关联后残留孤立展示，不误删此前工具组。目标用户条目的 `operation_id` 改为新轮次，不追加用户气泡，并清空待回答状态。
- 模型上下文从原请求所处的状态恢复：普通请求截取原 `agent_state` 中该请求之前的消息；若被编辑的是待确认回复，则按其绑定工具定位原工具批次并截断旧续写，只使用当时已有的工具结果，之后发生的执行以失效结果补全协议配对，不复用后续确认原文。随后追加修改后的用户消息，按新请求处理，不携带 `pendingConfirmation`。旧待执行调用即使保留展示也已失效，不能继续执行。
- 新轮次写入 `QUEUED` 的 `TURN` 操作与首轮状态，复用现有数据库队列、任务执行器、任务级 live SSE、事件游标与通知流程；编辑不重新触发标题生成。旧操作标记结束后，旧执行线程被中断，异步正文保存和迟到分片因 `processing_operation_id` 不匹配无法再写入旧回复。
- 前端复用同一条用户条目，重新拉取任务与第一页条目；轮次切换时重置累积缓存和已加载的更早分页，从新历史重新分页，截断前发起的迟到分页不能混入新轮次。旧 live 回复从缓存移除并标记为不可恢复，其他打开的会话通过现有 `STATE` 事件重新同步；旧版本或被更新读取取代的快照不能覆盖新状态。请求结果不确定时回读确认，不自动重放模型请求。工具面板按新版本重新读取，不显示被替换轮次的工具。
- 回归入口：`JioTaskTests` 的 `resubmitHistoricalRequestRemovesLaterTurnsAndKeepsThePrefix`、`resubmitFirstRequestFromAnOlderPageCanBeEditedAgain`、`resubmitKeepsCompletedBusinessWritesButHidesTheirDeletedConversation`、`resubmitHistoricalConsentDoesNotReuseLaterConsentOrExecutedResults`、`resubmitInvalidatesPendingToolsAndDoesNotReuseTheConfirmation`、`resubmitRequiresStoppingAndKeepsInterruptedTextUntilItIsSaved`；前端 `jio` / `liveReplies` 覆盖不确定结果回读、历史缓存清理、旧快照保护、中断正文保留和旧 live 回复不可恢复。默认由 CI 执行，真实页面体验由用户验收。

## 回复时间、复制与评价（2026-11-14）

- 小迹聊天与任务详情的 AI 正文下方左侧显示消息创建时间（本地时区、时分），完整日期时间放在时间提示中；右侧为复制、点赞与点踩。桌面悬停正文或键盘聚焦后显示操作，触屏保持可见；流式回复交接为持久化内容后提供操作。
- 点赞与点踩互斥，再次点击已选项取消，保存期间禁用评价按钮，失败走全局通知并保留原选择。评价随账号和消息持久化，不修改正文、对话版本或模型上下文，也不计模型用量。
- `PUT /api/v1/ai/tasks/{id}/entries/{entryId}/feedback` 接受并返回 `{feedback: NONE | LIKE | DISLIKE}`，沿用登录与 CSRF 保护，校验任务、消息及用户归属，仅允许 `ASSISTANT` 条目；相同值重复提交幂等。V34 为 `ai_task_entry.feedback` 增加非空 smallint，0 未评价、1 点赞、2 点踩；历史及新增条目默认 0，具名约束禁止越界及评价非助手条目。普通条目更新忽略该字段，评价只通过定向更新写入，避免流式正文覆盖选择。

## 聊天流式输出（2026-11-11）

- 模型每产生文字，`BufferedChatText` 追加有界内存并立即写入本实例 `ChatLiveText`；侧栏在轮次运行期间订阅
  `GET /api/v1/ai/tasks/{id}/live`，先收 `entry` / `snapshot`，再收 `append`，终态收 `done`。live 只服务显示，不写事件表、不进
  Redis；正文约每 100ms 由后台执行器保存为同一条目，最终正文落库后才推进工具或轮次终态。整个轮次结束或停止时服务端主动关闭 `/live` 连接释放 SSE 名额（同一轮次内的多步工具调用保持单连接不断，等待用户确认或客户端跳转后恢复同一操作时重新打开）。
- live 连接只覆盖正在跑模型的实例；本实例 `/live` 收到活跃帧期间暂停 1.5 秒高频轮询，改为 15 秒兜底校验（由 `/events` 与 `/live` 关流触发单次同步），其他实例和断线退回 1.5 秒轮询读取持久快照，运行中的正文快照复用同一 Markdown
  链路。轮询快照在提交消息列表之前交给 live 层；SSE 追加偏移独立于轮询快照，避免补读抢先到达后重复拼接。最终正文仍以数据库为准，只有同一内容版本已持久化且完成渲染提交，才释放
  live 条目；完成帧与持久化快照谁先到达都不丢失内容。停止、失败和迟到分片不会覆盖已保存正文。
- 侧栏正文（2026-11-13 用户确认）：LiveReply 合并同帧更新，使用 Streamdown + @streamdown/math + KaTeX 渲染 Markdown
  与公式，缓存稳定前缀和内容块，不再调用逐字绘制器。结构完成判定先于自动补全，表格结束、公式闭合、代码围栏结束后独立替换骨架；终态清除骨架，未完成内容退回可复制原文。历史和任务详情共用静态正文渲染，思考区采用紧凑排版。支持四种常见公式分隔符；模型 HTML 仅允许 details、summary、sup、sub、mark、kbd、br，所有原始属性均丢弃，其余标签以字面内容保留。继续净化生成节点、过滤危险协议，KaTeX trust=false，字体和样式本地提供。渲染提交后按版本调用 markLivePainted，只有已渲染和已持久化版本一致才释放
  live，旧回调不能释放新修订。节奏见[AI 输出过程](visual-design.md#ai-输出过程2026-11-12)。
- live 事件不参与历史游标：每次连接先发全文快照，重连不依赖 `Last-Event-ID`；用户级 `/events` 的游标、25 秒重连、通知与工具状态行为不变。
- 回复阅读层（2026-11-13）：显式渲染语义元素，不依赖 Streamdown 默认的 Tailwind 工具类；remark-supersub 处理上下标，GFM 禁用单波浪删除线，转义标记在转换后恢复。@streamdown/code 按需加载语法并缓存 token，代码颜色映射现有主题变量，不透传 token 的 HTML 或样式；未知语言保持纯文本与原文复制。安全折叠边界在代码之外补足 Markdown 分段，折叠体仍可渲染列表、代码与公式。脚注和回跳使用每条消息独立的 ID 前缀，图片失败显示替代文字；没有新增后端字段或修改保存内容。具体视觉见[Markdown 回复阅读](visual-design.md#markdown-回复阅读2026-11-13)。
- 回复图片查看（2026-11-16 用户调整）：直接点击图片打开，键盘 Enter / 空格同样可打开，不另设放大图标。与动作详情共用 `shared/ui/ImageViewer`，AI 预览按原始比例居中，宽度不超过视口 80% 与 960px、高度不超过视口 76%，小图不拉伸；右上角常显关闭叉号，点击图片、空白处、关闭按钮或 Esc 关闭，沿用全局对话框开合动画。远程图片继续使用 `no-referrer`，加载失败保留替代文字。
- 多实例部署时 live 仅在同一实例生效，跨实例退回 100ms 持久快照、按 1.5 秒轮询显示；这是显示降级，不影响最终内容。代理 /
  压缩导致的攒批按实测确认，排查见[聊天实时流部署与排查](development.md#聊天实时流部署与排查)。
- 检查入口、覆盖范围与未验证边界见[逐字输出记录](verification/2026-11-11-live-text-stream.md)。

## 思考展示与输出设置（2026-11-12）

## AI 能力权限架构与全量用户 API 封装（2026-12-10）

- **单源权限注册表与黑名单存储（V50）**：`ai_agent_preference` 新增 `disabled_tools TEXT NOT NULL DEFAULT '[]'`，只记录用户显式关闭的能力 ID；新老用户默认全开，后续新增业务工具自动继承默认开启。`AgentTools` 统一维护 8 个业务域（`NUTRITION`、`BODY_METRICS`、`PROFILE`、`TRAINING_PLANS`、`EXERCISES`、`WORKOUTS`、`MEMORY`、`RESEARCH`）的读/写工具目录，`navigate` 作为基础站内跳转常开不参与禁用。
- **全量业务 API 补齐**：`nutrition::api` 新增 `NutritionAgentAccess` 暴露营养目标、每日摄入与餐食、月度日历、常吃模板、体重与围度 EMA 趋势/TDEE 及每周代谢校准报告的全部读写能力；`training::api` 补充月度训练日历、肌群分布统计、动作 e1RM 趋势、今日训练简报、单次训练总结、当前训练小周期与周度负荷递进建议等只读查询。前端提交消息自动携带浏览器 `timeZone`，后端在上下文注入当日日期与时区，避免查询「今天」数据时跨时区偏差。
- **双重强制拦截**：`AgentRuntime.process` 仅向模型下发用户允许的工具 schema 并在系统上下文告知被关闭的能力；`AgentRuntime.processCall` 执行前再次实时校验，未授权工具返回 `DENIED`（`AI_TOOL_PERMISSION_DENIED`）。
- **设置页化与前后端同步**：`GET/PUT /api/v1/ai/agent-preferences` 扩展 `permissions: { disabledTools, catalog }` 并支持按版本提交 `disabledTools`。小迹侧栏顶部齿轮按钮改为与「历史会话」同款的侧栏内置设置页（`JioSettingsView`，移除旧 `JioOutputSettingsMenu` 下拉面板），并与账号设置 `/account#ai` 共用 `AiPermissionsPanel`。面板采用三层渐进式交互：首层提供「完整协助 / 只读建议 / 全部关闭」三档快捷模式（标准模式默认收起明细、自定义时自动展开），二层按 8 个业务域提供「关闭 / 仅读 / 读写」三态分段批量控制（仅读域为「关闭 / 开启」），三层展开具体 API 能力并提供域内读/写全开全关与单项开关；交互采用乐观更新 + 280ms 防抖合并 + 基于版本链的串行保存队列。

---

### 思考展示与输出设置（2026-11-12）

设置 → AI 的「输出显示」折叠栏提供三个独立选项：默认展开思考、默认展开工具详情、完成后自动收起，默认依次为关闭、关闭、开启。切换开关立即保存并同步账号偏好，无单独保存按钮；保存期间禁用开关避免并发写入，失败通过全局通知反馈并恢复最后确认的设置，再读取服务端状态。登录及恢复窗口焦点时读取。思考与工具详情的历史过程默认收起，单条手动操作优先于默认值与自动收起。侧栏最外层用时入口独立于这些设置：输出中有内容时默认展开，结束自动收起，历史默认收起；手动开合只覆盖当前运行状态，结束后可重新手动展开。设置只影响展示，不改变生成长短、推理强度、工具授权或保存范围。

侧栏和任务详情共用思考展示，接收 Chat Completions 的 `reasoning_content`、Responses 的推理摘要以及 Anthropic 可见 thinking
文本；没有可见内容时不生成空框或额外解释。不同模型未必返回可见思考，本次不强制开启上游推理模式。签名、加密内容及 redacted
块仅供服务端原生上下文续接，不能下发为展示文本；原生消息保留工具顺序与对应关系。

助手持久化消息及任务级 live 的 `snapshot`、`reasoning`、`done` 帧携带可选 `reasoning: {text, kind, state}`，kind 为
THINKING / SUMMARY，state 为 STREAMING / COMPLETE / INTERRUPTED；持久化消息的 `revision` 同时涵盖正文与思考增长；live
槽位修订仅用于连接唤醒，不与数据库修订比较。沿用立即投递、约 100ms
保存、终态及断线补取，停止保留已有部分；旧修订不能覆盖新内容。正文独立订阅并按帧合并渲染，思考独立订阅，不触发整条消息列表重复渲染。

工具按助手消息分组折叠，显示调用数量和当前状态；参数及原始结果另保留手动详情。侧栏在每轮外增加统一过程折叠，当前结构化提问覆盖输入区；任务详情的待确认、提问、待处理导航及失败状态保持可见。具体层级、展开收起与可访问性规则见[视觉设计](visual-design.md#ai-输出过程2026-11-12)。

`GET /api/v1/ai/agent-preferences` 返回 `trustLevel`、`version` 和 `output: {expandReasoning, expandTools, autoCollapse}`
；PUT 沿用 operationId 与 version，可仅更新 trustLevel 或完整
output，未提供的部分保持原值。输出对象三个布尔字段都必填；版本冲突不覆盖其他设置，前端恢复服务端状态及当前版本，由用户再次切换。单个对话授权接口仍使用原请求结构。存储见[数据库规范](database-standards.md#ai-输出显示偏好v30)。

专项受控检查覆盖协议续接、思考先于上游结束投递、停止恢复、历史修订、账号隔离与折叠选项；真实供应方及页面体验由用户验收，受控测试不代表模型实际返回了思考内容。

## 小迹 Agent 与工具授权（2026-11-05）

- 补充信息与选择使用 `ask_user` 结构化工具，每次 1～3 题，每题 2～5 个具体选项。问题正文字段名是 `text`，不是 `question`；工具说明包含完整示例。`recommendedOption` 可省略或为 null，由 AI
  判断是否推荐，仅有明确依据时指定其中一项；询问用户事实或偏好时不强行推荐。不推荐时正常展示问题与选项，不显示推荐标记。页面额外提供“其他”自定义输入，推荐不自动选中、不构成事实或授权；选好后统一发送，仍可直接在聊天框回答。侧栏保留问题选项与聊天回答两种入口，问题与推荐随工具记录保存；发出新消息或停止后旧问题不可再次提交。询问会暂停本轮并释放执行槽位，不允许无回答直接“继续处理”；同批其他未执行调用作废，按回答重新生成，避免并行写入抢在用户选择前执行。

小迹侧栏和新增计划的 AI 入口共用 `AGENT` 自由对话。模型通过 OpenAI 兼容的 `tools` / `tool_calls` / `tool_call_id`
按需查询与操作，不再由页面固定编排资料、历史和候选的查询顺序。旧任务类型、历史、成果及旧规划 HTTP 协议保留兼容。

- 工具覆盖本人最小身体 / 训练资料、官方及个人动作查询、个人动作创建 / 复制 / 修改 / 归档 /
  收藏、计划增删改复制、周课表读取与整周套用（`weekly_schedule_get`、`weekly_plan_apply`、`weekly_schedule_update`）、训练查询和现有训练命令、未开始部分调整、用户记忆及站内跳转（含 `WEEKLY_SCHEDULE` → `/training#schedule`）。官方内容只读，不开放 SQL、任意
  HTTP、账号安全、管理端或饮食业务。年龄只读，不发送生日原值、邮箱及凭据。
- 初始上下文只包含规则、对话和页面引用；模型自行读取资料、记忆与业务数据。列表分页，计划和训练详情按动作分页，默认每页三项、最多十项。工具失败返回可识别的结果供模型追问或修正，不能声称操作成功。
- 模板命名与备注边界（2026-12-14 用户要求，2026-12-15 补充备注长期复用规则）：训练计划名称、周课表名称、周课表每日 `label` 及其他可复用模板名称只表达训练/休息主题本身（如「胸部」「上肢推」「完全休息」），严禁写入「已完成」「今天」「今日」「待练」「本周」等临时状态、进度或相对时间词（由前端界面根据真实日期与打卡记录自动渲染动态状态）。单次训练计划 `notes`、动作 `notes`、周课表整体 `notes` 与每日 `days[].notes` 同样属于长期可复用模板（无须时留空），可结合用户稳定的长期条件（目标、经验、长期场地器械、长期伤病限制）与通用执行原则，严禁写入特定日期/相对时间、当周/短期状态（如本周已练、待补记、临时疲劳）、对话修改过程流水、AI 第一人称后续约定或整段重复抄录结构化动作/重量/组次清单；临时情况、本周进度提醒、修改说明与补记建议只写在对话回复正文、`AiEditPrompts` 的 `summary` 或草案 `rationale` 中（单次进行中或已结束训练记录备注不受此限）。`AgentRuntime.SYSTEM`、`AgentTools`（`plan_create` / `plan_update` / `weekly_plan_apply` / `weekly_schedule_update` 工具描述及 `schema(Type)` 字段级 `description`）、`AiEditPrompts`（`TRAINING_PLAN` / `WEEKLY_SCHEDULE`）、`AiInlinePrompts.PROGRAM_DRAFT` 与 `PlanningPrompts.PROPOSE` 同步约束该规则。
- 语言（2026-11-13 用户要求，2026-12-11 更新）：对话语言严格遵循「显式语种声明（当前消息声明优先于上下文与记忆中的长期规则）> 用户当前请求主要语言 > 对话上下文持续语言 > 用户长期记忆中的语言偏好与常用语种（受 `memory_list` 权限控制）> 系统界面语言 > 简体中文」。单个外文术语、动作名、品牌名、缩写、数字、简短确认（如 `ok`、`RPE 8`）或查词类问句不触发语言切换。`AgentRuntime.process` 通过 `ConversationLanguage` 在工具执行与每次上游请求（含工具续轮与恢复）末尾动态绑定 `LocaleContextHolder` 并注入中英双语临时语种约束与只读参考上下文（含记忆语言偏好摘录、推断常用语种及最低兜底界面语言），不再在 `submit` / `resubmit` 时将 `当前系统界面语言：` 持久化写入 `agent_state`。2026-11-14 只读检查确认提示词约束不保证真实模型始终遵循，须区分请求约束检查与供应方实际效果。2026-12-08 补充：`AgentRuntime.process` 在异步任务线程执行工具和翻译错误时须按解析后的对话语言显式绑定 `LocaleContextHolder` 并在 `finally` 还原，避免无 HTTP 请求上下文时回落到容器默认英文 Locale 导致动作库等本地化查询返回英文。2026-12-09 补充：计划、训练与历史读取对 `SYSTEM` 官方动作按当前 `LocaleContextHolder` 从 `snapshot.translations` 解析本地化名称（而非沿用落库时固化的 `e.name`）；历史工具卡片投影（`ToolPresentation`）按请求 Locale 通过 `ExerciseCatalog.localizedOfficialNames` 批量重映射官方动作名，`ChatStreamService` 将请求的 `LocaleContextHolder` 透传到 SSE 工作线程，前端 `JioChat` 在界面语言切换时按新 `locale` 刷新会话快照与 SSE 连接，确保历史与实时工具卡片均随界面语言切换即时本地化。
- 工具参数定义同步服务端字段的长度、数量及数值范围；规划 `conditions.facts` 仅开放
  goal、experience、time、equipment、limitations、load 六项，部位归入 goal。evidence
  只接受连续原文或资料同字段事实，不拼接前缀和解释。参数校验失败结果携带字段路径与约束（不回显字段值），业务校验可经 `ApiProblem.detail` 向模型返回明确诊断原因（不透出至 HTTP 错误响应与前端 `ToolPresentation`），供模型修正后重新调用；不放宽归属、版本、引用和重量授权。`workout_adjust` 采用并发安全的增量 Patch（`TrainingAdjustments.applyPatch`），仅传需修改的训练备注、动作备注/默认休息、剩余 `PENDING` 组目标（支持批量 `remainingSetsTarget` 与逐组 `setUpdates`）、增删未开始组或动作，未提及的动作与已开始/已完成组自动原样保留；若提交瞬间某目标组刚变为进行中或已完成，则安全跳过并在结果中返回 `skippedSets`（零有效变更时返回明确错误）。继续同一轮再次失败时，聊天只显示该轮最新一条失败提示，已提交内容仍保留。
- 信任等级固定编码 `READ_ONLY=0 / CONFIRM=1 / TRUSTED=2`
  。只读可生成预览但零业务写入；逐项确认先展示精确变更；完全信任通过业务校验后自动执行。账号默认初始为逐项确认，只影响新对话；对话可单独设置，模型没有修改权限的工具。升级权限不会自动批准原有待确认项，降低权限在下一项写入前生效。
  对话输入框的权限菜单切换为“完全信任”前弹窗确认，取消不修改权限；当前为完全信任时，入口按钮常态使用品牌橙色实底。
- 写工具复用所属业务模块。确认绑定调用、参数、预览修订及目标版本 /
  字段前值；冲突不覆盖。人工修改待确认计划后增加预览修订，需重新确认。每项业务写入和工具成功记录在同一短事务提交，逐项去重，不承诺多个工具整体回滚。
- 规划保留必要条件、原文引用、重量授权、容量及动作可用性校验；真实完成数值须逐字段提供用户原文依据。保留已开始组和历史的保护，不新增完成后改写历史。长期记忆须有明确长期意图，是否逐次确认按当前信任等级决定。
- Agent 重量按动作使用可选 `loadPolicies`（从0开始的 exerciseIndex）：`USER_PROVIDED` 引用本次重量原文，`HISTORY_REFERENCE`
  绑定近90天同动作同记录类型的真实历史及 historyId，`SELF_SELECT`
  留空公斤数并保存试重步骤、强度与调整说明。同一计划可混用；旧参数保留可读，未知重量自动补保守试重说明，不根据身体资料随意推断公斤数。旧
  HTTP 规划协议继续沿用后文兼容边界。
- 每轮最多 32 次模型请求、128 次工具调用、累计 10 分钟活动执行时间（2026-11-05 用户反馈原预算只能完成部分业务后调高）。Agent
  排队 / 运行标记保留 10 分 30 秒，首次提交、聊天确认与恢复继续使用同一期限；单次上游请求仍最多 120
  秒。确认及页面回报等待释放运行槽位，不计入活动时间；每次实际上游请求沿用次数占额。工具记录接口保留最近 200
  项，可容纳完整一轮调用。工具调用、结果、人工决定和执行进度长期保存；中断须明确继续，不自动重放模型请求或已成功写入。旧预算耗尽但未达到新上限的轮次，可明确继续并沿用原有进度。
- 站内跳转使用页面枚举与资源 ID，后端校验归属，客户端复用未保存内容拦截并回报成功 / 取消 /
  不可用。只由本轮发起页面在活动可见时自动执行，同页去重；刷新和历史恢复仅保留入口。跳转回报请求不随路由卸载取消。
- 页面展示真实工具状态、问题选项、修改前后业务内容、建议来源和结果页面链接，并按输出偏好展示可见思考或摘要。原有训练、资料和动作页面在工具成功后刷新相关读取。真实模型理解、专业合理性及页面体验仍需用户验收。
- 工具记录展示边界（2026-11-14）：`GET /tasks/{id}/tools` 保持记录标识、工具名、状态、修订与关联关系，但按用户展示需要投影字段。`arguments` 仅在 `ask_user` 成功时返回校验后的 `questions[].id / text / options / recommendedOption`；`preview` 只返回确认所需的修改前后业务内容、建议和站内目标地址；`result` 只返回状态、安全结果码、研究建议的 `claims` 及可用于跳转的资源 ID。数据库中的原始参数、预览、结果和模型修复上下文保持不变；原始错误对象、错误码、字段路径、修复指令、Skill 正文及未识别字段不进入展示响应，未知工具统一显示“处理请求”。
- 失败工具留在可展开的工具过程中，只显示“这一步暂未完成”，不再自动铺开原始结果；后续成功调用不重复暴露中间失败。每轮按实际情况最多显示一条固定收束提示：问题生成失败、写入未完成或连续相同错误停止，提示位于现有小迹中文资源，均由前端本地化。成功但为空的查询保持“已完成”，由助手正文解释结论，不误报失败。网络及接口请求失败继续使用全局通知，不新增重试按钮或自动重放写入。

新增接口前缀 `/api/v1/ai`，要求登录，写操作保留 CSRF、operationId 和期望版本：

| 接口                                           | 用途                                   |
|------------------------------------------------|----------------------------------------|
| GET /agent-preferences、PUT /agent-preferences | 读取 / 修改新对话默认等级              |
| PUT /tasks/{id}/permission                     | 设置当前对话等级                       |
| GET /tasks/{id}/tools                          | 最近工具执行记录                       |
| PUT /tasks/{id}/tools/{call}/draft             | 人工修改待确认计划并生成新版预览       |
| POST /tasks/{id}/tools/{call}/decision         | 对指定预览确认 / 拒绝，不接收替换参数  |
| POST /tasks/{id}/tools/{call}/client-result    | 页面跳转实际结果                       |
| POST /tasks/{id}/continue                      | 明确继续中断请求或结束已失效的页面等待 |

V25 的记录和升级约束见[数据库规范](database-standards.md#agent-工具记录v25)
。检查边界见[Agent 交付记录](verification/2026-11-05-agent.md)。

## 可靠操作与专业建议

- 工具错误保留 status/code/message，增加
  issues（path/type/reason/expected/repair）、nextAction、retryable；引用、重量来源与动作类型等问题尽量一次汇总。模型先自行修复，真正缺少目标或限制信息才调用选项询问。相同工具的相邻两次提交出现相同字段及问题时停止本轮，保留工具参数、有效预览和已提交结果；不重放写入。
- `skill_read` 只读后端打包的 `plan-operations`、`training-prescription`
  ，返回版本和内容；运行时校验相关写入前已载入当前版本，上下文裁剪丢失后重新读取。外部内容不能替代项目规则或授权。示例通过当前工具解码和校验回归。
- 用户原文及资料事实保留来源；缺少时间、经验、器械时分别暂按30分钟、保守入门、无需额外器械，预览明确标注且可对话修改，不写回资料。未知限制仍询问，不把缺失当作没有限制。
- 目标组次、休息和强度属于建议；实际完成值仍须用户原文逐字段提供。RIR 暂存于说明，未新增实际记录字段。建议元数据随预览、结果和成果快照保存；旧
  Plan、旧记录仍可读取。
- 基础指引版本 `2026-11-05.2`，实际核验范围为 ACSM 2009 立场声明及 Currier 等2023网络荟萃分析的公开 PubMed
  摘要，非全文；适用健康成人，项目保守起点与论文结论分开标注，不用于诊断或康复处方。来源与适用范围维护在后端打包 Skill 中。

### 按需查阅与来源快照

后端使用 Tavily 官方 Search / Extract 普通接口，独立平台密钥 `TAVILY_API_KEY`，不读取用户模型密钥。`AI_RESEARCH_ENABLED` 默认
false；模型工具仍能返回明确的未配置结果。内置与 BYOK 共用检索服务，用户无需配置搜索。

`research_search` 接受训练主题、适用人群与肌群枚举，不接受自由查询文字，从输入契约防止身份、完整聊天或训练流水发送给供应商；返回来源编号、标题、URL
和摘要线索。`research_read` 仅接收本会话搜索来源 ID，返回正文节选、读取状态、范围、时间和哈希。只读到 PubMed 摘要时标
ABSTRACT；视频无明确字幕内容时标 METADATA_ONLY，不能冒充看过演示。网页始终作为不可信资料，不得提升为操作规则。

每轮默认3次搜索、6篇读取、累计90秒联网；每个供应商请求最长占用30秒，结束后按实际耗时结算。每用户每天30次、全平台每天300次供应商请求（上海时区），调用前短事务原子占额，失败也计数且不自动重试。配置依次为
`AI_RESEARCH_TURN_SEARCHES`、`AI_RESEARCH_TURN_DOCUMENTS`、`AI_RESEARCH_TURN_SECONDS`、`AI_RESEARCH_USER_DAILY`、
`AI_RESEARCH_GLOBAL_DAILY`；设0可禁用对应额度。HTTP
总时限包含正文，响应上限1MiB、每来源节选12000字符。未配置、超时、无结果、配额和不可读分别返回明确状态；模型应复用仍适用的项目依据并说明限制。

公开缓存默认7天，由 `AI_RESEARCH_CACHE_DAYS` 调整，存内容哈希、读取状态及截止时间；每小时分批清理过期缓存和30天前用量。会话工具记录保留当时读取快照，缓存更新或删除不改写历史依据。V27
数据定义见[数据库规范](database-standards.md#公开资料与检索配额v27)。不引入向量库或微调。

计划/调整可选 `recommendations`、独立问答用 `research_advice.claims`，每项为建议、适用条件、局限及引用。引用只接收已读
sourceId、snapshotHash 和连续短摘录，标题/链接/作者/发表日期/读取范围/时间由服务端填充；已加载当前训练 Skill
的基础摘要也可引用。工具校验来源和摘录对应， **不代表已证明科学支持程度**
，人群匹配、冲突处理与结论强度仍需模型及评估审查。建议随预览、结果和成果快照保存，页面默认短理由、展开来源。

平台配置 Tavily 密钥并验证真实 Search / Extract；隔离模型评估暂待可用的开放模型
API，不作为本次推送前置条件。不要在聊天、前端或仓库提交密钥。验证入口见[测试说明](testing.md#小迹可靠性与专业建议评估)。

## 小迹 Jio：任务、历史与记忆（2026-11-04）

- 登录后头像左侧为小迹入口，桌面打开上下文侧栏、手机全屏；`/ai` 暂为空白页（工作台已删除），`/ai/tasks/:id` 为详情，
  `/ai/memories` 管理额外偏好。侧栏关闭保留本页输入，当前任务不会随路由自动换绑；训练页可明确发起本次调整。
- 侧栏布局和滚动以本文开头的 Chat 规则为准；输入仍为 Enter 发送、Shift+Enter 换行，输入法组字不发送，授权级别放在输入区工具行。
- 新入口使用自由对话，兼容保留单次规划和本次训练调整类型。一个用户可保留多项未完成任务；问答、手动草稿、方案版本与采纳记录归属同一任务。卡片状态来自真实操作，仅展示实际返回的可见思考或摘要，不虚构进度。
- 对话和成果长期保留，可取消任务或删除历史。删除历史不删除训练模板和执行记录，默认保留已确认额外记忆，也可一并删除来源于该任务的额外记忆；已确认写入个人资料的字段由资料页管理。
- 资料和长期记忆按当前授权模式写入，旧历史中的记忆提议仍保留原确认入口；所有模式均保护字段前值，冲突不覆盖。其他偏好最多 100
  条，可修改和删除。临时状态只属于任务，模型提议不能冒充已经保存。记忆不绑定模型或连接。
- Agent 按需读取当前资料和记忆，历史存储与模型上下文长度分开，裁剪不拆散工具调用组合；长期偏好不能替代本次重量授权，真实训练进度来自训练模块。
- 新任务对话提交返回
  202，数据库记录承载排队状态，进程内最多同时执行四项。模型在事务外运行，页面离开后仍可完成；租约到期的未完成调用标为中断，仅用户明确重试才再次调用。重启后通过同一租约回收，不自动重放请求。每次实际调用沿用现有额度。
- V24 将原两张规划表演进为 `ai_task`、`ai_task_operation`，新增 `ai_task_entry`、`ai_artifact_revision`、`ai_memory`
  。保留会话 / 操作 UUID，导入实际存在的问答、模型草稿和当前快照；缺失的历史手动版本不补造。旧表名保留同源可更新兼容视图，供部署切换时旧进程完成请求；旧
  HTTP 规划接口继续委托同一存储。

新增接口前缀 `/api/v1/ai`，均要求登录，写操作保留 CSRF、operationId 和期望版本：

| 接口                                                     | 用途                                         |
|----------------------------------------------------------|----------------------------------------------|
| GET /tasks、POST /tasks、GET /tasks/{id}                 | 分页摘要、创建及恢复任务                     |
| GET /tasks/{id}/entries、GET /tasks/{id}/artifacts       | 过程每页 30 项、成果每页 10 项，按新到旧读取 |
| POST /tasks/{id}/turns、PUT /tasks/{id}/draft            | 异步需求 / 回答及手动草稿同步                |
| POST /tasks/{id}/apply                                   | 确认精确 artifactRevisionId，原子保存或应用  |
| POST /tasks/{id}/cancel、DELETE /tasks/{id}              | 取消或删除，可选删除来源额外记忆             |
| GET /memories、PUT /memories/{id}、DELETE /memories/{id} | 已确认偏好的查询、版本化修改与删除           |
| POST /tasks/{id}/memory-decisions                        | 接受 / 拒绝指定答复中的记忆提议              |

训练调整通过 `training::api` 预览并原子应用完整建议布局，绑定
workoutVersion；只调整未开始组，增删未开始部分，替换完全未开始动作。保护其他状态组、实际值与时间，原组间休息及暂停保留计时语义，不修改模板。进度变化后返回
409，保留方案，按最新进度重新预览后再确认。容量与动作可用性由训练模块校验，失败完整回滚。

检查与未验证边界见[小迹交付记录](verification/2026-11-04-jio.md)。

## 动作库兼容入口（2026-11-02）

`training.api.ExerciseCatalog` 提供分页 candidates、按稳定 UUID 获取 reference、按中英名称 / 翻译 / 别名精确
match；遵循当前用户可见性及请求语言。匹配缺失或存在歧义时返回空，不创建动作，不猜测相似名称。单次计划生成的候选接口与规则见下文；未知名称进入追问流程。动作来源及翻译规则见[动作库](exercises.md#标准开源文本库2026-11-02)。

## 嵌入式小迹（M1）

训练进行页与结算页的三个内联建议接口（`AiInlineController` / `AiInlineService`）采用**无状态单次直返**模式，直接复用 `AiService.selectedTarget` 与 `AiService.generate` 调用用户当前选中渠道，**不创建 `ai_task`、不写入聊天历史或成果快照**。

- **会员权限与配额**：自 V46 与 `2026-11-28` 积分账本上线起，Free / Go / Plus 三档均完整开放 `FAST_STRUCTURED`（包括 `exercise-substitutes`、`set-adjustment`、`workout-reports`、`meal-logs` / `meal-parse`、`meal-refine`，官方渠道固定 1 积分 / 次）与 `DEEP_AGENT`（包括 `AGENT` 多轮对话与 `program-draft` 4–8 周周期编排，按输入 `1/1K`、输出 `2/1K` Token 折算且每次保底 1 积分），通过 FEFO（7 天滚动每日签到赠分 → 月度订阅池 → 永久体验积分）自动结算；Plus 另可用多套自有密钥（BYOK）且 BYOK 不扣积分，Direct 为永久 BYOK 专享（停用官方渠道与积分制）。失败同样保留已占请求计数与积分。积分余额归零时，小迹顶栏额度指示器、`/account/ai/points` 与工具弹窗提供一键每日签到、兑换码升级与配置自有渠道引导。
- **提示词与业务数据分离**：系统提示词固定置于 `system` 消息，训练会话、个人训练资料、近期历史与候选动作库均以 JSON 放入 `user` 消息；提示词明确声明业务数据不可改写输出结构或规则，避免训练备注或动作名触发提示注入。
- **严格 Schema 与业务校验**：上游输出先去除可选代码块围栏，再通过禁用未知字段与尾部冗余字符的 `JsonMapper` 解码并执行 Jakarta Bean Validation；任何格式越界、候选动作不存在/重复、字段与动作 `recordType` 不匹配或理由为空均映射为 502 `AI_RESPONSE_INVALID`。训练状态不符（如对已结束训练请求平替或调重）返回 409 `AI_TASK_WORKOUT_FINISHED`，对进行中 / `ABANDONED` / 0 完成组训练请求练后报告或对非 `COMPLETED` 组请求调重返回 400 `AI_INVALID`。

接口前缀 `/api/v1/ai/inline`，均要求登录并保留 CSRF 校验：

| 接口 | 用途与输入约束 | 输出与前端消费 |
|---|---|---|
| `POST /exercise-substitutes` | 传 `workoutId`、`workoutExerciseId`、可选 `reason`（≤200 字）与 `availableEquipment`（≤20 项）；结合主肌群、器械与相关近 90 天历史从精简后的候选动作库（最多 40 项、不含长教学文本）匹配（15 秒期限，`FAST_STRUCTURED`） | 返回 1–3 个存在于候选池的 `SubstituteOption`（`exerciseId`、折算 `suggestedWeight` / `suggestedReps`、≤20 字中文理由及动作详情快照），上游限流或繁忙（`AI_UPSTREAM_RATE_LIMITED` / `AI_UPSTREAM_BUSY`）时优雅回退至本地候选池；训练页缓存本次会话结果并支持错误重试，点击后执行 `REPLACE_EXERCISE` |
| `POST /set-adjustment` | 传 `workoutId`、`workoutExerciseId` 与已完成组 `completedSetId`；结合本组目标/实际/RPE/组类型与剩余 `PENDING` 组评估（12 秒期限，`FAST_STRUCTURED`） | 返回 `applicable`、匹配 `recordType` 的建议重量/次数、可选 `suggestedRestSeconds`（0–3600）与 ≤40 字理由；前端在非热身组次数偏离 ≥3、RPE ≥9.5 或力竭时触发并支持一键 `ADJUST_REMAINING_SETS` |
| `POST /meal-parse` | 传文字（≤500 字）或图片 `imageDataUrl` 至少一项，附 `date`、`timeZone` 与可选 `mealTypeHint`；读取当日营养目标与已摄入上下文（25 秒期限，`FAST_STRUCTURED`） | 返回按正常堂食口径拆解的标题、餐次、油量、识别把握与 1–30 项食材；通过三协议视觉编码发送，图片只在内存转发上游，不落盘、不入库、不写日志 |
| `POST /meal-refine` | 传当前餐食草稿与可选修正指令（25 秒期限，`FAST_STRUCTURED`） | 无状态微调餐食描述、油量档位与食材明细，零会话存储 |
| `POST /program-draft` | 传周期目标 `goal`、`daysPerWeek`（2–6）、`durationWeeks`（4–8）、`deloadFinalWeek`、可选主练肌群与补充指令（45 秒期限，`DEEP_AGENT`） | 返回带真实 `exerciseId` 动作的 7 日课表草案、单次训练草稿列表及 4–8 周 RIR / 减载阶段曲线，供 `/training/plans/ai?mode=cycle` 预览微调后一键落库 |

### 按需持久化练后报告（2026-12-09）

已移除旧 `POST /api/v1/ai/inline/workout-recap` 与纯规则 `post-workout-suggestion`，统一由 `/api/v1/ai/workout-reports`（`AiWorkoutReportController` / `AiWorkoutReportService`）按需异步生成、持久化并联动站内通知与当日待办：

- **接口契约**：
  - `GET /api/v1/ai/workout-reports/{workoutId}`：读取本场状态（`NONE | GENERATING | READY`）与已保存报告，**不调用 AI、不扣积分**；
  - `POST /api/v1/ai/workout-reports/{workoutId}`（传 `timeZone`）：校验状态为 `COMPLETED / ENDED_EARLY` 且至少 1 组完成（否则 400 `AI_INVALID`）；若已生成则直接 200 幂等返回且不重复扣分（不提供重新生成）；否则预检权限与渠道后返回 202 `GENERATING`，并在 `aiTaskExecutor` 异步汇集战报、逐组明细/RPE/休息、个人资料、当日负荷与当日营养余额后调用 `FAST_STRUCTURED`（30 秒期限）。
  - `GET /api/v1/ai/workout-reports/pending-today?timeZone=...`：按用户本地时区返回**当天**已完成/提前结束（`completedSets > 0`）且尚未生成的训练列表，供全局「计划推荐 / 待办」面板仅在当天提醒，跨天自动失效。
- **失败语义与通知联动**：生成失败不写 `ai_workout_report`（当作未生成，详情页保留生成入口、当天仍在待办）；无论生成成功还是失败均在 `ai_notification` 写入一条 `kind=WORKOUT_REPORT` 的站内通知并推送 SSE `NOTIFICATION` 事件（点击直达 `/training/workouts/:id#ai-report`）。若用户当前可见地停留在对应训练详情页（与 `JioChat` 对当前会话的处理一致），前端收到通知后保持写入通知记录并自动标为已读关闭红点，不闪烁红点。
- **语言上下文与输出约束（2026-12-10 补充）**：`AiWorkoutReportService` 异步提交到 `aiTaskExecutor` 时捕获请求 `LocaleContextHolder`（缺失时回退账号语言 `users.language`，默认简体中文）并在执行线程绑定与还原，确保 `training.session` 与 `statusQueries.workoutReport` 读取到的官方动作名与 PR 动作名随界面语言本地化；按语言切换中英文系统提示词（`WORKOUT_REPORT` / `WORKOUT_REPORT_EN`），约束严格复用 `exercises[].name` / `report.prs[].exerciseName` 原始名称（不自行翻译、改写、简称或混杂英文单位），并明确 `totalVolumeKg` 仅统计 `WEIGHT_REPS` 且 `actual.weight` 与 `actual.reps` 均非空的有效组及缺失字段逐组核对口径。

图片入口只接受 JPEG / PNG / WebP 的 base64 data URL，解码后不超过 2 MiB 并校验真实文件头魔数，非法返回 400 `AI_IMAGE_INVALID`。三个协议在存在图片时分别编码为 Chat Completions 的 `image_url`、Responses 的 `input_image` 与 Anthropic Messages 的 `image` 块；无图片消息保持原有纯文本格式。识别结果必须先进入前端确认卡，由用户核对与改油量后再调用饮食接口落库。

### 轻量小迹编辑（2026-12-14）

在单次训练计划（`TRAINING_PLAN`）、周计划（`WEEKLY_SCHEDULE`）、进行中训练（`ACTIVE_WORKOUT`，替代原进行中页头的自由对话调整入口）、已结束训练历史记录（`WORKOUT_RECORD`）、餐食记录（`MEAL`）、常吃模板（`MEAL_TEMPLATE`）与每日营养目标（`NUTRITION_PROFILE`）7 类对象上提供轻量级 **「小迹编辑」**，保留所有原有手动编辑；**手动编辑与「小迹编辑」并存的位置统一合并为单个「编辑」入口（`EditActionMenu`，计划列表行内展开于 `...` 菜单「编辑」项下方）**，点击后就地延伸出「小迹编辑」与「手动编辑」两枚按钮，桌面端触发「小迹编辑」后在对应模块/按钮旁通过顶层 `popover="manual"` 打开不锁屏临时小窗（手机端复用 `BottomSheet`）。

- **轻量计费与零永久会话**：复用 `FAST_STRUCTURED` 路由（官方渠道每次生成/微调固定 1 积分，BYOK 不扣分；确认修改与放弃不扣分）及 `aiTaskExecutor` 异步执行，**不写入 `ai_task`、`ai_task_entry`、`ai_memory` 或 `ai_notification`**。
- **修改前后对比与确认前临时微调**：V53 新增单张临时表 `ai_edit_proposal`（同一用户同一对象仅保留 1 份，全局最多 5 份），仅在未确认期间暂存 `before_json`、`after_json`、`diff_json`、`apply_payload` 与最多 6 轮的 `turns_json`；每次微调始终以原始 `before_json` 对比最新 `after_json` 输出结构化差异。
- **立即物理销毁**：用户点击 **「确认修改」**（通过 `TrainingAgentAccess`、`TrainingAdjustments.applyPatch` 或 `NutritionAgentAccess` 写入成功后）或点击 **「放弃」** 时，后端**立即物理 `DELETE` 整行 `ai_edit_proposal`**，前端同步清空本地对话状态；超 24 小时未处理的遗弃提案由定时清理任务分批物理删除，注销账号同步清理。
- **离页通知联动与版本冲突保护**：提交后尚未确认或放弃即关闭小窗 / 离开页面时，该待确认方案纳入 `ChatUpdates.unread` 并在顶栏通知面板顶部「待确认的小迹编辑」展示，点击通知**原地弹出对比小窗**（可跳转原页面、继续微调、确认或放弃）；确认时若目标版本号已被手动更新则返回 `409 AI_EDIT_STALE`，支持一键基于最新内容重新生成（进行中训练走 `applyPatch` 并发安全合入，已开始/完成组自动跳过并提示）。`AiEditService` 统一将时间戳截断至微秒（`ChronoUnit.MICROS`）再持久化与比较乐观锁 `updated_at`，避免 Linux JVM 纳秒精度与 PostgreSQL `timestamptz` 微秒精度差异导致异步写回 `READY` / `FAILED` 被静默跳过。
- **接口（前缀 `/api/v1/ai/edits`）**：`GET /pending`、`GET /{id}`、`POST ""`（202）、`POST /{id}/refine`（202）、`POST /{id}/rebase`（202）、`POST /{id}/confirm`（200）、`POST /{id}/stop`（200）、`DELETE /{id}`（204）。生成中小窗底部沿用与小迹侧栏相同的发送 / 中断同一主按钮逻辑（发送态按 `send`、生成中按 `stop`）：首次生成中点击中断会取消后台生成并销毁临时提案，同时保持小窗打开并回填原指令以便改写重发；多轮微调中点击中断会回退到上一轮已就绪的对比方案。

## 当前能力

AI 使用范围按四档会员方案与四级 FEFO 积分账本控制：Free（600 永久体验积分 + 每日签到 +15）、Go（每 7 天 2,000 官方积分 + 每日 +50）、Plus（每 7 天 7,000 官方积分 + 每日 +150，可切换多套 BYOK）与 Direct（¥68 永久买断 BYOK 直连 0 消耗 + 1,000 永久官方应急分 + 每日 +30 兜底）均可使用小迹全部能力，且全档位支持兑换永久积分加油包（¥6/3,000、¥18/10,000、¥48/30,000）；连接管理与额度明细入口位于 `/account#ai` 与 `/account/ai/points`，积分耗尽时可在顶栏与积分页直接签到、兑换积分码、升级或切换 BYOK。提供配置管理、主渠道切换、模型列表及固定内容的非流式生成测试。当前小迹通过上文
Agent 工具提供自由对话、单次及整周训练业务操作（含周课表排期 `weekly_schedule_get` / `weekly_plan_apply` / `weekly_schedule_update`，共享 10 份模板上限与 `RuntimeSkills` `2026-11-27.1` 处方规范），并在训练中提供无状态嵌入式平替与组间调重、练后按需持久化全面练后报告；饮食一句话 / 识图拆解已接入同一无状态入口。`/training/plans/ai` 支持 `?mode=single|weekly|cycle` 切换单次条件、整周对话引导或 4–8 周可视化周期编排工作台（支持 `program-draft` 直出草案、实时 10–20 组肌群容量核对与一键保存激活）。真实模型生成质量与页面体验仍待验收。

- **跨语言事实接地与服务端资料注水（2026-11-27）**：`PrescriptionRules.conditions()` 实行「本轮用户原文（`USER`） > 服务端权威个人资料注水/规范化（`PROFILE`） > 本地化保守默认值（`DEFAULT`）」。沿用个人资料中已存在的条件时，模型可直接省略对应 fact key 由后端从权威资料自动填充；若模型携带资料 `evidence` 并对中文资料 `value` 做了翻译或改写，服务端自动规范化为权威资料值，不再触发 `UNGROUNDED_EVIDENCE` 误杀。非关键默认条件、试重说明及写回计划的动作备注，以及 `memory_create` / `memory_update` 与家庭/健身房器械规则同步支持英文对话与表达。

## AI 单次训练规划（2026-11-04）

2026-11-20 起，计划列表、空状态、新建页和编辑页的小迹制定入口统一进入 `/training/plans/ai` 引导页，不再直接打开小迹侧栏。引导页按注册后完善资料的方式分三步收集身体资料（身高、体重）、训练习惯（目标、经验、常用场景、长期限制）和本次训练条件（可用时长、部位、重量安排、其他要求）；前两步从个人资料预填，身高体重必填，可选条件留空时不做「由 AI 询问」之类的文案，由小迹在对话中按需追问。若用户修改了个人资料字段，发送前可选择仅用于本次或通过 `PATCH /api/v1/users/me/profile` 同步对应字段。确认后打开小迹侧栏，新建 `AGENT` 对话并自动发送分节的条件消息，计划创建仍由上文 Agent 工具完成。以下描述为旧 `/plan-sessions` HTTP
兼容协议及其固定编排规则，新页面不再调用该流程。旧检查见[规划记录](verification/2026-11-04-ai-training-planning.md)。

### 已确认的追问与数据边界

- 用户于 2026-11-04 确认先做单次训练，周计划后续开发；允许读取本人个人动作库、官方动作库、本人身体资料和训练历史。
- 长期资料优先复用（2026-11-04 用户调整）：主要目标、训练经验、常用训练场景和长期训练限制保存在本人个人资料，规划时通过
  identity
  的只读接口直接读取，不要求每次重复填写。目标与场景支持常用建议及自定义文本；未填写限制不等于没有限制。字段、清空和隐私规则见[个人训练资料](account-membership.md#个人训练资料2026-11-04)。
- 制定前表单（2026-11-04 用户调整）保留目标、经验、场景和限制输入框，进入表单时读取个人资料自动填充，未填写的保持为空并由 AI
  询问，用户可按本次情况修改；另收集本次时长、重量安排及可选部位 /
  其他要求。场景选择家里、健身房、户外或其他，移除器械多选；居家 /
  户外未说明器械时按自重检索，健身房可选择常见器械。只有具体动作需要核实器械时才进一步询问。表单输入和后续对话只影响本次规划，不自动改写个人资料。
- 目标、经验、时间、场景及限制缺失、不明确或存在矛盾时必须先问，每轮最多三个相关问题，支持建议选项和自由回答。本次明确表达优先于长期资料；用户主动授权
  AI 决定某项条件时可以记录授权，不把缺失信息视为授权。
- 条件明确后动作、组数、次数和休息由 AI 拟定，用户预览、对话调整或手动编辑后确认保存。负重未知先询问；只有明确同意才留空，不从性别、体重或历史推算本次重量。用户手动填写的草稿数值属于本次明确输入。
- 资料只提供性别、年龄、身高、体重、更新时间及上述四项训练资料；不发送生日原值、昵称、邮箱、登录信息和密钥。历史限最近 90 天、最多
  10 次已完成或提前结束训练，批量读取每项动作的完成组数、总组数、最后完成组的实际值与时间，保留状态和单位；缺失保持缺失。
- 动作候选仅含当前可训练的官方和本人个人动作；按器械、部位筛选，优先明确点名和最多 40 条历史使用动作，其他候选在两类来源间交替补齐，最多
  100 条。同名无法唯一匹配时追问，可在后续回答明确官方或个人来源，不自行放宽条件或创建动作。

### 生成、恢复与保存

每轮最多两次非流式调用：先识别条件和待问问题；条件齐备再检索候选并生成结构化草稿。条件事实必须引用真实用户消息原文，或原样引用服务端从本人资料生成的同字段事实（value
与 evidence 均须一致），不能跨字段引用资料来确认时长或授权重量。每轮读取当前资料，已生成草稿的条件保留在会话快照中，编辑资料不会自动重写现有草稿。服务端验证必要条件齐备、待问问题为空、候选
ID、记录类型和目标字段。模型输出不接受伪造快照，名称和教学快照由训练服务读取。结构校验和原文锚定不能证明训练建议专业合理，仍需真实模型与用户体验验收。

对话、问题、草稿和操作在服务端保存，刷新可恢复。支持多个未完成规划；旧制定页的 current 入口选择最近活动的一项，重新制定仅关闭本页旧会话。手动草稿延迟
600ms 同步，保存和继续对话前等待同步；失败不自动重放，原输入保留。其他标签页发生冲突时，由用户选择最新草稿或明确提交本页修改。

新增接口全部要求登录，写操作保留 CSRF：

| 接口（前缀 `/api/v1/ai/plan-sessions`） | 用途                                               |
|-----------------------------------------|----------------------------------------------------|
| POST /                                  | 创建会话                                           |
| GET /current、GET /{id}                 | 读取本人未完成规划或指定会话，没有当前会话返回 204 |
| POST /{id}/turns                        | 提交需求、回答或调整要求                           |
| PUT /{id}/draft                         | 同步可编辑草稿                                     |
| POST /{id}/save                         | 确认创建训练模板并关闭会话                         |
| DELETE /{id}                            | 放弃会话                                           |

写入携带 operationId 和期望 version，相同请求重放不重复执行，冲突返回 409。保存通过 `training::api`
复用训练服务，计划写入、会话关联和去重在同一短事务完成，保持 10 / 50 / 30 边界及保存时的动作可用性校验；不自动开始训练。

每轮模型处理总期限 120 秒，前端 125 秒；处理标记保留 150
秒以容纳回写，超过后可明确重试。上游调用不持有数据库事务，放弃、过期或被新操作取代的回复不能覆盖会话。每次实际模型请求独立占额，复用同一轮操作不重复调用，失败不退次数；因此一轮可能消耗两次额度。

V22 增加原规划会话与操作表，V24 的演进和长期保留规则见本文开头。正文按现有快照惯例使用受服务端结构校验的 JSON
文本，版本、归属、操作哈希、状态与处理期限分别保存。定时任务只回收超时处理标记，不再按 90
天删除规划；用量计数仍按原周期清理。模型正文和个人资料不写日志，页面说明发送范围和保留时间。

旧接口继续支持 Bearer API key、GET /models、POST /chat/completions。Base URL 是完整接口前缀，不自动补充 /v1；新连接的协议、模型目录与
Anthropic / Responses 编码见上文。内置服务默认未启用，不影响其他业务。

## 后端配置

| 变量                                                 | 默认值 / 含义                                                                          |
|------------------------------------------------------|----------------------------------------------------------------------------------------|
| AI_ENCRYPTION_KEY                                    | 未设置；独立随机 32 字节的 Base64，用于 AES-256-GCM                                    |
| AI_ALLOW_LOCAL_API                                   | false；设为 true 后允许访问后端所在机器的回环及私有局域网 AI 地址                      |
| AI_BUILTIN_ENABLED                                   | false                                                                                  |
| AI_BUILTIN_NAME                                      | 迹内置 AI                                                                              |
| AI_BUILTIN_BASE_URL                                  | 公网 HTTPS 接口前缀                                                                    |
| AI_BUILTIN_API_KEY                                   | 平台密钥                                                                               |
| AI_BUILTIN_MODEL                                     | 精确模型 ID                                                                            |
| AI_BUILTIN_PROTOCOL                                  | 未设置；`CHAT_COMPLETIONS`、`RESPONSES` 或 `ANTHROPIC_MESSAGES`，默认 Chat Completions |
| AI_BUILTIN_MODEL_CATALOG_URL                         | 未设置；默认接口前缀下的 `/models`，设置时须为同源完整地址                             |
| AI_LIMIT_FREE_BYOK / AI_LIMIT_FREE_BUILTIN           | 可选每日次数上限；默认空值，不替代会员积分或 Direct / Free 权益规则             |
| AI_LIMIT_MEMBER_BYOK / AI_LIMIT_MEMBER_BUILTIN       | 可选每日次数上限；默认空值，不限额                                                     |
| AI_LIMIT_PREMIUM_BYOK / AI_LIMIT_PREMIUM_BUILTIN     | 可选每日次数上限；默认空值，不限额                                                     |
| AI_LIMIT_DIRECT_BYOK / AI_LIMIT_DIRECT_BUILTIN       | 可选每日次数上限；默认空值，Direct 仅开放 BYOK                                         |
| AI_LIMIT_USER_UUID_BYOK / AI_LIMIT_USER_UUID_BUILTIN | UUID 替换为大写用户 UUID，短横线改下划线；覆盖等级默认值                               |
| AI_LIMIT_BUILTIN_GLOBAL                              | 内置服务所有用户共享的可选每日次数上限                                                 |
| AI_POINTS_FREE_WELCOME / AI_POINTS_FREE_DAILY        | 600 / 15；Free 一次性永久体验积分及每日签到赠分                                        |
| AI_POINTS_GO_CYCLE / AI_POINTS_GO_DAILY              | 2000 / 50；Go 每周期官方积分及每日签到赠分                                             |
| AI_POINTS_PLUS_CYCLE / AI_POINTS_PLUS_DAILY          | 7000 / 150；Plus 每周期官方积分及每日签到赠分                                          |
| AI_POINTS_DIRECT_WELCOME / AI_POINTS_DIRECT_DAILY    | 1000 / 30；Direct 一次性官方应急积分及每日签到赠分                                     |
| AI_POINTS_CYCLE_DAYS                                 | 7；Go / Plus 官方积分重置周期天数                                                      |
| AI_POINTS_DAILY_TTL_DAYS                             | 7；每日签到赠分滚动有效天数                                                            |
| AI_POINTS_FAST_FIXED                                 | 1；轻量结构化任务（`FAST_STRUCTURED`）每次固定积分                                     |
| AI_POINTS_INPUT_PER_1K / AI_POINTS_OUTPUT_PER_1K     | 1 / 2；深度对话（`DEEP_AGENT`）每 1000 个输入 / 输出 Token 的积分倍率                  |
| AI_POINTS_MIN_REQUEST                                | 1；每次深度官方 AI 请求的最低积分，至少为 1                                            |
| AI_TASK_MAX_CONCURRENCY                              | 4；每实例数据库任务实际执行并发，范围 1–16                                             |
| AI_TASK_POLL_INTERVAL                                | 1s；QUEUED 派发与租约恢复间隔，范围 200ms–30s                                          |
| AI_TASK_ACTIVE_TIMEOUT                               | 10m；Agent 单轮活动执行上限，不小于 AI_REQUEST_TIMEOUT，最大 10m                       |
| AI_UPSTREAM_MAX_CONCURRENCY                          | 8；每实例模型与目录请求并发，范围 1–32                                                 |
| AI_UPSTREAM_CONNECT_TIMEOUT                          | 10s；不得大于 AI_REQUEST_TIMEOUT                                                       |
| AI_REQUEST_TIMEOUT                                   | 120s；单次上游请求上限，范围 1s–120s                                                   |
| AI_SSE_MAX_CONNECTIONS                               | 64；任务 live 与账号事件流共用的每实例连接上限，范围 1–512                             |
| AI_SSE_MAX_CONNECTIONS_PER_USER                      | 8；不超过实例上限                                                                      |
| AI_SSE_HEARTBEAT_INTERVAL                            | 10s；两类 SSE 心跳间隔，范围 1s–15s                                                    |
| AI_CLEANUP_ENABLED / AI_CLEANUP_INTERVAL             | true / 1h；`APP_AI_CLEANUP_ENABLED` 仅作为兼容别名                                     |
| app.ai.cleanup.enabled                               | true；CLI profiles 不运行清理                                                          |

所有次数空值表示不限额，0 禁止，正整数限制；非法值拒绝出站调用。会员等级与账号角色每次从数据库读取；积分倍率必须为零或正数，最低请求积分为正。全部秘密只放后端，不使用 VITE_*，不提交实际
.env。

主密钥独立于登录签名密钥，需要安全备份。当前加密格式版本为
1，未提供在线主密钥轮换工具；替换主密钥前必须完成已有密文的重加密，不能直接替换环境值。缺失主密钥时拒绝凭据保存和解密，仍可显示脱敏元数据。环境变更后按云平台要求创建新部署。

## 接口与数据

前缀 /api/v1/ai，全部要求登录，写操作保留 CSRF。

| 接口                        | 用途                                                               |
|-----------------------------|--------------------------------------------------------------------|
| GET /settings               | 脱敏配置、来源、预设、内置状态及当前方案                           |
| GET /plan                   | 当前等级、AI / 自定义渠道权益、7 天周期积分、加油包余额与窗口      |
| POST /points/redeem         | 核销 16 位积分加油包兑换码并入账永久积分                           |
| POST /connections           | 保存配置                                                           |
| PUT /connections/{id}       | 修改本人配置                                                       |
| DELETE /connections/{id}    | 删除本人配置                                                       |
| POST /connections/{id}/icon | 按站点补取当前配置的 logo；缺失时设置页加载后自动调用              |
| PUT /selection              | BUILTIN 或 BYOK + connectionId                                     |
| POST /models                | 获取已保存来源的模型 ID 列表                                       |
| POST /models/preview        | 按未保存的地址、协议与目录预览模型；编辑时可复用本人连接的同源密钥 |
| POST /checks                | 固定内容生成测试                                                   |
| GET /usage                  | 本人当日次数、成功 / 失败、额度、已知 Token 与重置时间             |

新增或更新核心配置（地址、密钥、模型、协议）及连接测试时，在事务外执行轻量识图模态探测（不计入用户积分）并更新 `visionSupported` / `visionCheckedAt`；换址需重填密钥，密钥留空保留原值。地址、模型、密钥、协议或模型目录变更清除旧连通性测试结果；删除选中配置恢复内置来源，不触发外部请求。已发出的请求不保证能因删除或关闭页面撤销；后续请求无法读取已删除配置。测试结果只在配置快照未变时回写。

连接图标（2026-11-11 用户要求自动提取）：新增配置或接口地址变化时，后端在保存事务提交后按该站点取回 logo，依次尝试
`origin/favicon.ico`、首页 `<link rel="icon">`，再对同站根域名重复这两步；API 域名没有独立站点时按域名别名转到品牌站点（当前
`aliyuncs.com` → `aliyun.com`）。沿用 `PublicEndpoint` 与 DNS 解析地址校验，最多跟随 3 次跳转且每一跳都重新校验，不读取其他路径。整个取回最多
3 秒，图片不超过 96KB，只接受 PNG、JPEG、WebP、GIF、ICO 并按文件头判断类型，转成 data URI 存入 `ai_connection.icon_data`
（V28）后随设置接口返回。地址未变化时保留已有图标且不再取回；地址变化先清空旧图标，取回失败只回退到内置图形，不阻断保存，也不写日志。每次打开
AI 设置时，仍缺图标的配置各调用一次补取接口；补取成功后只更新对应来源行，失败的配置等下次打开再试。设置页不提供手工上传，也没有接入对象存储。

V14 新增 ai_connection、ai_selection、ai_daily_usage、ai_daily_budget。用户外键阻止意外删除账号，选择复合外键保证只能引用本人配置；先恢复选择再删连接。来源编码固定
BUILTIN=0、BYOK=1。密钥仅以带独立 nonce 的 AES-GCM 密文保存，附加认证数据绑定用户及配置 UUID。

每天按 Asia/Shanghai 分桶。调用前短事务原子占额：内置服务先锁全局日期，再锁用户；所有个人配置共享同一来源用量。外部 HTTP
不占事务。占额后失败、超时或进程中断仍保留次数，不自动重试；中断可能使成功/失败计数未更新。Token 仅累计上游返回的已知数值，NULL
表示尚未获得，不代表完整账单。连接测试不保存测试正文和模型回复；训练规划仅按上文会话规则保存必要对话与结构化草稿，不估算金额。90
天前的用量记录每小时分批清理，每轮最多 500 行。

## 网络与错误

默认仅允许公网 HTTPS。`AI_ALLOW_LOCAL_API=true` 时额外允许回环和私有局域网地址，HTTP 仅允许这些本地地址；公网
HTTP、链路本地和其他特殊地址仍被拒绝。此开关适用于所有登录用户的 AI 配置，开启后他们可请求后端所在网络的服务，仅在可信环境开启。预检查与实际
HTTP DNS 解析均执行地址校验，拒绝 URL 凭据、查询参数、片段，禁止自动重定向、重试及系统代理，保留 TLS 验证。返回体限制 1 MiB。

本机 Ollama 的自带密钥配置：先在后端环境启用开关并重启后端，然后在账号 AI 页面添加配置，Base URL 填
`http://127.0.0.1:11434/v1`，API Key 填 `ollama`，模型填 `qwen3.5:4b`。`/v1` 必须手动填写；地址相对于后端进程，远程或容器后端的 `
127.0.0.1` 不是用户电脑。保存自带密钥还需要配置 `AI_ENCRYPTION_KEY`。

Windows Docker Desktop 后端访问宿主机 Ollama 时，Base URL 使用 `http://host.docker.internal:11434/v1`，并在 `
backend/.env.docker.local` 设置 `AI_ALLOW_LOCAL_API=true
`。若开关已开启却仍提示仅支持公网 HTTPS，检查是否仍运行不支持该开关的旧镜像，按[Docker 本地启动说明](development.md)重新构建镜像。2026-11-01 已验证更新后的本地容器健康检查为 UP，并从容器取得 Ollama 的 `
qwen3.5:4b` 模型列表；配置保存与生成测试由用户在页面验收。

本机排查经验：先确认前端代理的 8080 端口由 Windows 进程还是 Docker 容器监听，再确认运行中的进程已载入新代码及开关。普通本地后端读取
`backend/.env`，Docker 本地后端通过 Compose 读取 `backend/.env.docker.local`
；修改后需重新创建容器，步骤见[开发环境](development.md#2-后端)。Docker Desktop 容器如需访问宿主机 Ollama，可检查
`host.docker.internal:11434` 是否可达，并使用 `http://host.docker.internal:11434/v1`；访问能力取决于实际网络配置。

错误沿用 ProblemDetail 和中英文资源；上游认证错误映射为 502 + AI_UPSTREAM_AUTH_FAILED，不作为 Ji 的登录失效。额度耗尽返回
429，未配置返回 503，上游超时返回 504。每实例模型请求达到 `AI_UPSTREAM_MAX_CONCURRENCY` 时返回 503 + `AI_UPSTREAM_BUSY` 和
`Retry-After: 5`，不自动重试、不重放模型；任务 live 或账号事件流达到连接上限时返回 429 + `AI_STREAM_LIMIT` 和
`Retry-After: 5`，客户端至少等待该时长后重连并继续快照降级。普通前端请求仍为 8 秒超时，模型获取为 10 秒，连接测试为 125 秒；本地
HTTP 模型的后端生成测试为 120 秒，其他来源仍为 20 秒。

## 验证状态

2026-10-31 本地实现，前端生产构建与 Java 25 后端跳过测试打包通过。新增加密防篡改、地址校验、用户隔离、选择与删除、测试失效、失败计数、并发个人额度及平台预算回归，未在本地执行。提交
024c1db 的 [GitHub CI](https://github.com/DaYZ316/Ji/actions/runs/41175217408) 中，前端完整检查、后端测试与打包、提交文档版本检查全部通过；该提交的
Vercel 部署成功。Render 部署尚未核验，真实服务商调用与页面体验仍待验收。

尚未应用真实数据库迁移、配置线上密钥、执行真实服务商请求或部署。真实验收应使用专用测试密钥，覆盖未配置内置、配置增删改、模型发现、正常生成、无效密钥、超时、额度、跨用户访问，以及两种主题、窄屏和键盘。页面体验由用户验收。上线前备份数据库、核对
Flyway 历史；代码回退不删除新增表，不使用 Flyway clean。

参考：[CC Switch 配置管理](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/en/2-providers/2.1-add.md)、[Spring HTTP 客户端](https://docs.spring.io/spring-framework/reference/integration/rest-clients.html)。
