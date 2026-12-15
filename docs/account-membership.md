# 账号与会员

## 当前能力

用户名密码注册、登录、GitHub OAuth 登录、自动续期、退出、个人信息与修改密码。管理员身份、用户列表、详情与普通用户启停管理。普通用户、会员、高级会员等级判断及订阅历史。
GitHub 接入已实现，OAuth App 已注册并保存线上 / 本地两条精确回调，本机后端凭据已配置。2026-10-28 Render 云端凭据与线上回调已配置，部署后平台列表已显示 GitHub，实际 GitHub 登录仍待用户验收。
页面不提供找回密码或在线支付开通流程；会员展示已覆盖 Free / Go / Plus / Direct 四档参考定价与权益说明，AI 积分与渠道规则见[AI 接入](ai.md#会员-ai-权益双层路由与-fefo-双池积分2026-11-28-更新)。
训练和饮食尚未实现。实现及验证状态见[路线图](roadmap.md)。

## 账号与认证协议

- 新注册用户名为 6～32 位英文字母、数字或下划线（2026-10-27 将上限从 16 放宽至 32），大小写不敏感，保留注册时显示形式。数据库对规范化用户名建立唯一约束。登录保留 3～32 位用户名以兼容已有账号与管理员。数据库原有 3～32 位约束不变，无需迁移。
- 注册和修改新密码要求 8～64 个字符，不裁剪空格，使用 Spring Security PBKDF2 v5_8，保存算法标识及盐。密码上限取 64，依据 [OWASP 认证指南](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)关于至少允许 64 个字符以支持长口令的建议。8 位下限按本项目于 2026-10-26 确认的需求设置，不代表采用该指南的全部密码策略。注册即登录。普通服务启动不创建默认账号。管理员通过下述受控命令初始化。登录和修改密码时的原密码允许 1～128 位，以兼容初始凭据与历史密码。
- 连续失败 5 次后锁定账号登录 15 分钟。解锁后重新计数，登录成功清零。不存在账号与错误密码提示一致。
- Access JWT 15 分钟，issuer=ji，sub 为用户 UUID，sid 为会话 UUID。每次认证还检查数据库会话的用户归属、撤销及有效期。
- Refresh Token 为 32 字节安全随机值，数据库只保存 SHA-256 摘要及上一次摘要。每次使用轮换，绝对有效期为创建后 30 天。
- 同一旧 Refresh Token 的并发请求，一次成功，后续返回 409/REFRESH_SUPERSEDED。更旧或失效凭据返回 401。不自动撤销整个会话，不在失败响应中清除或覆盖 Cookie。
- Refresh Cookie 为 ji_refresh，HttpOnly、SameSite=Lax、无 Domain、Path=/api/v1/auth。prod 强制 Secure。退出清除 Cookie 并撤销当前会话，重复退出返回 204。
- 修改密码验证原密码，锁定用户及活动会话后更新密码并撤销全部会话。所有设备必须重新登录。
- 写请求使用 CookieCsrfTokenRepository。GET /api/v1/auth/csrf 返回掩码 Token 和 headerName，随后写请求附带该请求头及 Cookie。CSRF Cookie 为 ji_csrf，Path=/api/v1，保留 HttpOnly、SameSite=Lax 和生产 Secure。获取 Token 时清理旧 Path=/api/v1/auth 的 XSRF-TOKEN。刷新 Cookie 仍只覆盖认证路径，前端不直接读取 Cookie。
- 前端 Access Token 仅在内存，启动时通过刷新会话恢复。请求遇到 401 最多续期并重试一次。网络错误不自动重放写请求，不把网络故障直接当成退出。
- 同页合并刷新，支持 Web Locks 的浏览器跨标签页协调 Cookie 操作。不支持时依赖服务端冲突保护与一次重试。BroadcastChannel 同步登录状态变更，不传输凭据。
- 认证和会员响应 Cache-Control: no-store。服务端不记录密码、凭据或 Cookie。开发 Swagger 可用，生产文档关闭。

| 方法和路径（均以 /api/v1 开头） | 请求/响应                                                                                       |
|---------------------------------|-------------------------------------------------------------------------------------------------|
| GET /auth/csrf                  | 返回 token、headerName；匿名允许                                                                |
| POST /auth/register             | username、password；201 返回 accessToken、expiresAt，Cookie 保存刷新凭据                        |
| POST /auth/login                | 同注册请求；200 返回访问凭据                                                                    |
| POST /auth/github               | returnTo（可选）；需 CSRF，匿名允许；返回 authorizationUrl 并设置短期授权 Cookie                |
| GET /auth/github/callback       | 接收 GitHub code、state 或 error；匿名允许；已绑定时写入刷新 Cookie；未绑定或管理用途进入完成页 |
| POST /auth/refresh              | 通过 Cookie 接收刷新凭据；200 返回访问凭据及轮换 Cookie                                         |
| POST /auth/logout               | 无请求体；204                                                                                   |
| POST /auth/change-password      | currentPassword、newPassword；需认证；204                                                       |
| GET /users/me                   | 当前用户 id、username、createdAt、role、nickname、status、passwordEnabled                       |
| GET /users/me/profile           | 当前用户昵称及可选身体档案，未填写返回 null                                                     |
| PUT /users/me/profile           | 完整替换昵称、邮箱、身体及下文四项训练资料；null 清空                                           |
| POST /users/me/avatar           | 上传并裁剪头像（multipart/form-data `file`），清洗后写入 R2 并返回 `{ avatarUrl }`                |
| DELETE /users/me/avatar         | 恢复默认像素头像（置空 `avatar_url`，尽力清理托管旧 R2 对象）                                   |
| GET /membership/me              | tier、status、subscriptionTier、startsAt、expiresAt                                             |

错误为 Spring ProblemDetail，带稳定 code。字段校验错误带 fields。认证响应不在 JSON 中返回刷新凭据。
前端路径为 /pricing、/login、/register、/welcome、/home、/profile、/account、/membership、/users、/users/:id。/pricing 与 /membership 均支持未登录匿名浏览四档参考定价、权益细项对照与规则说明，未登录时不请求账号或会员私有接口，点击 Go / Plus / Direct 订阅操作跳转登录页（带 `returnTo=/membership`），登录后再读取当前会员等级与实时双池积分余额；手机端权益对照折叠为单方案能力清单并配对比区作用域内吸底切换栏。/home 是独立的登录后主页，登录默认进入该页，未完成引导的账号先进入资料引导，returnTo 只接受安全站内路径。公开首页 / 不随登录状态切换为业务主页。已登录但尚未完成引导时先进入 welcome，完成后返回原目标。个人资料由 `/profile` 管理，设置由 `/account` 承载（`/settings` 重定向至此）。第三方绑定及密码相关回跳仍为 `/account` 。页面边界见[视觉设计](visual-design.md#首页结构与产品构想)。

## 个人训练资料（2026-11-04）

用户确认将常用且不易变化的训练条件放入个人资料，供 AI 规划直接读取：主要训练目标（自由文本，最多 200 字）、训练经验（刚开始 / 有一定经验 / 长期规律训练）、常用训练场景（最多 200 字，提供家里 / 健身房 / 户外建议）和长期训练限制（最多 500 字）。均可选，空白归一为 NULL。没有限制须本人明确填写，不能把缺失视为没有限制。已有身体资料继续复用，不新增频率或其他未确认的必填项。

`GET /users/me/profile` 返回四个字段，`PUT` 完整替换，`PATCH` 仅更新传入字段，显式 null 清空。引导中的部分保存保留已有训练资料。沿用本人认证、字段校验、资料缓存和提交后失效。V23 新增四列，历史账号保持 NULL，不推断或回填。

个人主页展示并可编辑这些资料。新增中文界面使用 training namespace 回退，不补英文副本。AI 通过 `TrainingProfileQueries` 只读获取本人身体与训练资料，不接收昵称、邮箱或生日原值。本次对话优先，时长、临时变化和重量安排仍逐次确认。场景代替器械清单，细则见[AI 训练规划](ai.md#已确认的追问与数据边界) 。本轮代码与回归已补充，尚未执行测试、构建、实际迁移或页面验收。

## GitHub OAuth 登录（2026-10-27）

当前仅接入 GitHub。已绑定身份可直接登录对应迹账号。首次授权不再自动创建账号，而是在 `/welcome` 提供“绑定已有账号”“注册并绑定”“取消”。绑定完成才签发目标账号会话。注册与绑定在同一事务完成，取消不创建账号。注册沿用现有用户名 / 密码规则与 USER / ACTIVE 默认值，不创建会员订阅。

### 绑定与账号归属

- 所有已有账号的新增绑定、覆盖和解绑均要求验证迹账号用户名与密码。已登录也不能跳过。密码校验复用统一错误、PBKDF2 和失败锁定，独立事务保存失败次数。后续绑定事务重新锁定用户并检查密码散列未变、账号未停用或锁定。
- 每个迹账号每个平台只绑定一个身份，每个“平台＋稳定身份标识”只能属于一个迹账号。不按邮箱、昵称或平台登录名自动合并，不允许跨迹账号转移身份。
- 覆盖前返回原绑定标识、原平台账号、新平台账号及目标用户名供确认。确认时再次验证凭据，并比较原绑定标识。旧绑定变化或被删除时拒绝覆盖。保留原绑定、取消授权均不改写绑定。重复绑定同一身份按成功处理。
- 设置页可查看绑定、发起新增绑定或验证密码后解除绑定，不提供直接更换入口。已有授权流程中的覆盖确认规则仍然保留。解绑需要匹配当前绑定标识，并始终保留密码登录。覆盖、解绑、补设密码会撤销原会话并签发当前浏览器的新会话，其他设备的旧凭据失效。普通新增绑定保留其他设备会话。
- 历史无本地密码账号保留原用户、用户名和数据，仍可通过绑定平台登录。需从个人中心重新授权 **同一个已绑定身份**后补设 8～64 字符的本地密码，再管理绑定。不允许使用其他平台身份绕过此验证，也不提供密码找回或账号合并。
- 授权用途为 LOGIN、BIND、PASSWORD_SETUP。后两种在发起时要求认证及匹配的刷新会话，并在服务端记录用户与会话。回调、提交时检查会话未变化。管理回调不会登录到其他迹账号。

### 协议与存储

- GitHub 适配器使用授权码流程、state 与 PKCE S256，每次通过 `/user` 读取当前身份，并申请 `user:email` 权限，通过 `/user/emails` 读取已验证的主邮箱。未取得邮箱时允许继续，不申请仓库权限。GitHub 数值 ID 在适配器内转为字符串，通用服务只接收平台代码、稳定 subject 和显示名。
- `OAuthProvider` 与注册表负责平台扩展，`OAuthFlows` 管理授权状态，`OAuthAccounts` 管理账号归属及事务。新平台增加适配器、配置与展示元数据，不在通用流程硬编码平台判断。Google 使用同一平台接口。
- V5 将 V4 的 github_id 迁入 oauth_identity，移除用户表专属字段与旧约束。旧 github_login_attempt 替换为 oauth_flow。保留既有用户、密码、会员和资料。迁移时旧授权失效，重新授权即可。唯一约束分别覆盖 `(provider, subject)` 与 `(user_id, provider)`，外键与过期查询有对应索引。
- 每次授权独立生成 32 字节 handle、state 和 verifier，10 分钟有效。数据库只保存这些凭据的 SHA-256 摘要、用途、状态、身份结果、安全回跳及发起会话。Cookie 为 ji_oauth_flow，HttpOnly、SameSite=Lax、Path=/api/v1/auth、无 Domain，prod Secure。前端不读取凭据，URL 不携带待绑定凭据。
- 流程为 AUTHORIZING → EXCHANGING → PENDING 或完成。回调在短事务内锁定并消费授权状态，再调用平台。外部网络请求不占用数据库事务。最终操作按用户 → 流程 → 绑定 / 会话加锁，依靠唯一约束处理并发抢绑，失败事务回滚账号和绑定变更。不自动重放写请求。
- 无效或重放回调不会删除仍有效的待绑定流程。已消费的取消或失败流程会清理。完成或主动取消清除流程 Cookie。回调 no-store / no-referrer，错误只返回固定标识，不回显授权码、供应方响应或凭据。平台 Token 不落库、不传前端、不进入日志。
- 已绑定登录继续写入 ji_refresh 并回到 `/login?oauth=success&returnTo=...` 恢复会话。待处理身份进入 `/welcome` 。完成页以中文承载选择与确认，密码仅保留在表单内存，取消、完成或离开后清除。失败采用全局通知。登录页现有 GitHub、Google、微信按钮展示、样式、顺序及动效保持不变，Google 在完成配置后可用，微信仍提示未开放。

| 方法与路径（均以 /api/v1 开头）              | 语义                                                                                                        |
|----------------------------------------------|-------------------------------------------------------------------------------------------------------------|
| GET /auth/oauth/providers                    | 当前已注册且配置可用的平台元数据；匿名可读，供管理区使用                                                    |
| POST /auth/oauth/{provider}/start            | returnTo、purpose；默认 LOGIN，管理用途需认证；返回 authorizationUrl                                        |
| GET /auth/oauth/{provider}/callback          | 通用回调；GitHub 已注册地址继续使用下述兼容入口                                                             |
| POST /auth/github、GET /auth/github/callback | GitHub 兼容入口，沿用已有 OAuth App 回调和配置                                                              |
| GET /auth/oauth/pending                      | 同浏览器待处理身份、用途、目标用户名（如有）、安全回跳与到期时间                                            |
| POST /auth/oauth/pending/bind                | username、password、replace、expectedBindingId；需要覆盖确认时返回 replacement，成功返回访问凭据及 returnTo |
| POST /auth/oauth/pending/register            | username、password；原子创建账号并绑定，返回访问凭据及 returnTo                                             |
| POST /auth/oauth/pending/password            | password；需当前认证会话及同身份重新授权，设置历史账号初始密码                                              |
| DELETE /auth/oauth/pending                   | 需 CSRF；清理浏览器待处理流程，不改变绑定或账号                                                             |
| GET /users/me/oauth-identities               | 当前用户绑定列表，仅含绑定标识、平台和显示名称                                                              |
| DELETE /auth/oauth/bindings/{provider}       | username、password、expectedBindingId；需认证及 CSRF；解绑后返回新访问凭据与刷新 Cookie                     |

写接口均需 CSRF，所有响应 no-store。解绑有意置于 `/auth` 下，以接收限定该路径的刷新 Cookie。客户端不能靠手工拼 Cookie 绕过真实路径规则。未配置或未知平台注册入口返回 OAUTH_PROVIDER_UNAVAILABLE，普通密码登录继续可用。

配置步骤见[开发环境](development.md#github-oauth-配置)，初次接入事实见[原记录](verification/2026-10-27-github-oauth.md) ，当前绑定与扩展实现边界见[本轮记录](verification/2026-10-27-oauth-bindings.md) 。协议依据：[GitHub 官方 OAuth 文档](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)。

## 会员规则与数据

## 会员规则与数据

- `FREE`（Free）＜ `MEMBER`（Go）＜ `PREMIUM`（Plus）为积分递进路线（Plus 包含 Go 资格）；`DIRECT`（Direct）为**平行的永久第三方直连路线**，`MembershipTier.includes` 仅包含自身与 `FREE`，不包含 `MEMBER` 或 `PREMIUM`。会员不等于管理员。
- 新用户没有订阅，按 Free 计算。会员模块内部 `MembershipService` 保留 `current`、`hasAtLeast`、`require`。跨模块读取使用 `api` 中的 `MembershipQueries`，不能直接访问内部服务或仓储。
- 当前 AI 权益（2026-12-15 四档与 7 天周期重置升级）：Free（¥0 参考）含一次性 600 永久体验积分与每日 15 积分（滚动 7 天有效）；Go（¥6/月参考）含每 7 天 2,000 积分与每日 50 积分，仅官方渠道；Plus（¥18/月参考）含每 7 天 7,000 积分、每日 150 积分并开放自定义渠道；Direct（¥68 永久参考）永久开放自定义渠道（自有 0 消耗）并保留官方应急兜底（1,000 永久应急分 + 每日 30 积分），全档位另支持永久积分加油包兑换叠加，详见[AI 接入](ai.md#会员-ai-权益双层路由与-fefo-积分账本2026-12-15-更新)。
- 会员等级只决定权益，账号角色（USER / ADMIN）独立；管理员维护 AI 官方渠道时保留例外，不代表拥有 Plus / Direct 订阅。
- 公开 `MembershipView` 与 `MembershipStatus` 提供稳定的状态类型，HTTP 字段和值保持不变。目录与依赖约束见[架构约定](architecture.md)。
- 没有面向普通用户的开通或等级修改 HTTP 接口，不能使用前端等级作为授权依据。

订阅记录包含用户、等级、起止时间、撤销时间、创建时间、开通原因与撤销原因，保留历史。
数据库外键、等级与时间约束，以及未撤销记录的部分唯一索引保证每个用户最多一条当前记录。
变更时通过账号模块 UserDirectory 在调用方事务中锁定用户，再在同一事务中撤销旧记录、创建新记录。指定未来生效时间会立即替换旧订阅，在新订阅生效前按普通用户计算。不实现预约续费队列。

状态由服务端时钟即时计算：NONE、SCHEDULED、ACTIVE、EXPIRED、REVOKED。有效区间为 startsAt ≤ now < expiresAt。
只有 ACTIVE 返回付费等级，其余返回 FREE。expiresAt 为空表示未设期限，不代表提供永久会员商品。
到期无需定时任务，也不依赖 JWT 内的会员声明。历史记录仅供后端保留，当前页面不提供订阅历史列表。

## 受控会员命令

命令在独立进程运行，不监听 HTTP。必须同时显式启用 membership-cli profile 和 command-enabled 开关，普通服务默认不运行命令。
从 backend 目录使用当前构建的 Jar，先确认数据库环境变量指向正确目标。生产使用 prod,membership-cli，并提供完整生产配置及 AUTH_SIGNING_KEY。

~~~bash java -jar target/ji-backend-0.1.0.jar \ --spring.profiles.active=dev,membership-cli \ --app.membership.command-enabled=true \ --action=grant --user-id=<用户UUID> --tier=MEMBER --reason=人工开通

java -jar target/ji-backend-0.1.0.jar \ --spring.profiles.active=dev,membership-cli \ --app.membership.command-enabled=true \ --action=revoke --user-id=<用户UUID> --reason=人工撤销 ~~~

grant 同样用于更换等级。可选 --starts-at 与 --expires-at 均使用 ISO-8601 UTC 时间，例如 2026-11-01T00:00:00Z。
未指定 starts-at 时立即生效。未指定 expires-at 时不设置期限。命令要求存在的用户 UUID 和非空原因，不接受 FREE 作为开通等级。
成功后进程退出码为 0。参数错误或数据库失败时退出非零。仅输出成功用户 ID，不输出认证凭据。
认证、会员的物理表结构由 Flyway 维护，禁止绕过服务直接手改等级；管理员网页与受控命令都通过会员服务完成变更。

运行配置见[开发环境](development.md)，验证方法见[测试说明](testing.md)。

## 管理员与用户列表

用户角色为 USER、ADMIN，与 FREE/MEMBER/PREMIUM 会员等级独立。V2 迁移为存量和新用户默认设置 USER。注册请求不能授予角色。每次 Access Token 认证结合数据库中的当前角色进行授权，提升或降回 USER 后旧 Token 的权限随即变化。

GET /api/v1/admin/users 仅 ADMIN 可读，匿名 401、普通用户 403，Cache-Control 为 no-store。前端 /users 同样检查角色，但服务端才是最终授权边界。普通用户导航不显示用户列表。

参数 query 是不区分大小写、去除首尾空白的用户名包含搜索（最多 128 字符），% 与 _ 按普通字符匹配。page 从 0 开始，size 默认 10、范围 1～100，用户管理页面请求每页 10 条。非法参数返回 400。固定按 createdAt、id 倒序。超出页码返回空 items。返回 items、page、size、totalElements、totalPages，增加可选 status=ACTIVE/DISABLED 筛选，不提供时查询全部。每行只含 id、username、nickname、status、role、tier、createdAt。tier 批量读取当前页订阅，使用服务端即时生效区间，无逐用户查询。

identity-cli 必须同时启用专用 profile 和 app.identity.command-enabled=true。它是不监听 HTTP 的独立命令进程。initialize 创建 admin，密码由 ADMIN_INITIAL_PASSWORD 环境变量传入。同名账号（大小写不敏感）存在则退出失败，不覆盖密码也不提升。promote 按用户 UUID 提升已有账号，不改密码。并发初始化由唯一用户名约束保护。使用方法见[开发环境](development.md)。

GET /api/v1/admin/users/{id} 返回 user（账号信息及 latestStatusChange）和 membership。不含身体档案、密码散列或会话凭据。PUT /api/v1/admin/users/{id}/status 接收 status 与去除首尾空白后 1～200 字的 reason，返回更新后的同形详情。两个接口均只允许 ADMIN，写入事务内再次确认目标角色为 USER。管理员账号返回 403/ADMIN_ACCOUNT_PROTECTED，用户不存在返回 404。操作者 UUID 来自认证身份，不接受客户端指定。

停用与会话撤销、变更记录在同一事务提交。重复设置相同状态成功但不新增记录。变更记录保留目标、操作者、前后状态、原因和时间。数据库生成 change_order 解决相同时间戳下最近记录的顺序问题。启用不恢复旧会话，不清空登录失败次数或临时锁定，也不更改会员订阅。登录对停用账号仍返回统一 INVALID_CREDENTIALS。Token 认证、续期与资料写入也检查当前状态。刷新、改密及停用统一先锁用户，再锁会话，避免逆序锁与并发停用后新增有效会话。CLI 不允许提升停用用户，需先由管理员启用。

本期不提供角色修改、邮件/短信找回密码和管理员重置密码的网页写操作；已上线普通账号 JSON 数据导出、自助永久注销、兑换码自助开通会员，以及管理员后台调整会员等级与管理兑换码。

### 账号数据导出与自助注销（2026-12-11）

- **个人数据导出**：`GET /api/v1/users/me/export` 对当前登录用户汇总返回账号信息、个人/身体/训练档案、订阅历史、个人动作库、训练计划、周课表/小周期、全部训练场次及饮食/体重数据（JSON 文件下载，脱敏密码散列、密钥与 OAuth Token），受独立固定窗口限流（`account_export`）。
- **自助永久注销**：`DELETE /api/v1/users/me` 仅开放普通 `USER` 账号调用，管理员账号受保护禁止通过网页端自删（403）；校验 CSRF、确认输入，按固定顺序经 `identity::api.AccountDataPurger` SPI 在事务中依次清理 `ai`、`nutrition`、`training`、`membership`、`oauth_identity`、会话与用户记录（并清理/置空兑换码用户外键引用），提交后撤销本地刷新 Cookie 并在事务外尽力删除 Cloudflare R2 托管头像，受限流（`account_delete`）保护；设置页 `/account#security-title` 提供导出与注销确认弹窗入口。
- **密码找回边界**：无本地密码的第三方登录账号仅可从个人中心重新授权**同一个已绑定 OAuth 身份**来补设本地密码；不提供邮件、短信找回或管理员代重置密码，登录页与设置页明确展示该恢复规则。

### 会员与积分兑换码自助开通与管理（V51 / V54 / V55，2026-12-15 更新）

- **会员方案码核销**：`POST /api/v1/membership/redeem`（需登录、CSRF 与 `membership_redeem` 限流保护）校验并核销 16 位不混肴字符兑换码（忽略大小写与连字符）。在锁用户并更新兑换码状态为 `REDEEMED`（防并发重复兑换）后创建或续期订阅：
  - 同档位（Go / Plus）有效期内续期保留原 `startsAt` 锚点并顺延 `expiresAt`，避免触发同一 7 天周期内重复发分；
  - 禁止从活跃 `PREMIUM`（Plus）降级核销 `MEMBER`（Go）兑换码；
  - 切换进入或离开 `DIRECT` 永久方案涉及 BYOK 路由与 7 天周期规则变更，须传 `confirmSwitch=true`，否则返回 `REDEMPTION_SWITCH_CONFIRM_REQUIRED` 由前端勾选确认后重试；
  - `/membership` 页面提供会员码与积分码弹窗核销入口（含 Direct 确认后衔接兑换），核销后即时刷新账户、会员与积分账本缓存。
- **积分加油包兑换码（V54）**：`POST /api/v1/ai/points/redeem`（需登录、CSRF，在 `RateLimitFilter` 中复用 `membership_redeem` 严格限流；管理员返回 403）支持任意普通用户跨档位核销 16 位积分码，向 `ai_point_grant` 写入永久有效的 `TOPUP_PACK`（面额 100–1,000,000 积分，参考档 ¥6/3,000、¥18/10,000、¥48/30,000），在 FEFO 扣费中最后消耗。
- **管理员兑换码后台**：会员码接口 `POST /api/v1/admin/membership/codes`（单次 1–50 个；`MEMBER`/`PREMIUM` 须指定 1–3650 天，`DIRECT` 时长为永久）、`GET /api/v1/admin/membership/codes`、`DELETE /api/v1/admin/membership/codes/{id}` 与积分加油码接口 `POST /api/v1/admin/ai/point-codes`、`GET /api/v1/admin/ai/point-codes`、`DELETE /api/v1/admin/ai/point-codes/{id}` 均仅限 `ADMIN`；V55 起新生成兑换码同步保存 `code_plain` 供管理员二次查看，列表接口随记录返回可空 `code` 字段，管理后台 `/admin/redemption-codes` 列表视觉仍仅显示脱敏摘要（`XXXX-****-****-XXXX`），并在每行提供一键复制明文按钮（V55 之前的历史存量兑换码 `code` 为空，保持不可复制禁用提示）。

### 管理员调整会员等级（2026-11-19；2026-11-28 更新）

- `PUT /api/v1/admin/users/{id}/membership` 接收 `{tier: FREE|MEMBER|PREMIUM|DIRECT}`，仅 ADMIN 可调用，保留 CSRF 校验，返回与详情接口相同的 `user` 与 `membership`。角色、状态与会员等级独立，调整等级不改变账号启停或管理员身份。
- `FREE` 撤销当前 ACTIVE / SCHEDULED 订阅；NONE、EXPIRED 或 REVOKED 已按 Free 计算，不新增记录。`MEMBER` / `PREMIUM` / `DIRECT` 立即生效并新建订阅；当前订阅已 ACTIVE 且等级相同时直接返回，不重复写入历史；SCHEDULED 的相同等级会立即生效。
- 切换到 `MEMBER` / `PREMIUM` 时保留原订阅仍在有效期内的 `expiresAt`，不延长或缩短已购期限；切换到 `DIRECT` 时强制清空 `expiresAt`（永久有效）；原订阅已到期或撤销时新订阅不继承旧期限。FREE 不写入 FREE 订阅行，继续以撤销记录保存历史。
- 变更原因为 `管理员调整会员等级（操作者 <UUID>）`，写入订阅或撤销原因；不新增操作者字段、表或迁移。用户详情页提供 Free / Go / Plus / Direct 选择与保存按钮，切换到 Free 或 Direct 时展示对应影响提示；用户列表不提供行内修改。

## 个人资料与身体档案

邮箱为可选资料，去除首尾空白后最多 254 字符，空白保存为 null，不要求唯一。用户可在注册引导和个人中心填写、修改或清空，手动修改不代表已验证。昵称去除首尾空白后最多 32 字符，空白保存为 null，不要求唯一。显示名优先使用昵称，未填写时回退用户名。默认头像不再使用首字，视觉规则见[视觉设计](visual-design.md#字体形状与布局) 。登录用户名不随昵称改变。个人资料接口只操作当前认证用户，不接受角色、会员等级或目标用户 ID 等敏感写入字段。完整保存采用最后一次成功提交覆盖，null 或未提供的可选字段会清空原值。

性别为 MALE/FEMALE/OTHER/null。出生日期为不晚于服务端当天的日期。身高单位厘米，范围 (0,300]，最多一位小数。体重单位千克，范围 (0,1000]，最多两位小数。所有字段均可选，不阻挡注册和使用。日期校验复用应用 Clock，身体数据使用 BigDecimal/numeric，更新时间使用 UTC Instant/timestamptz。仅保存当前值，不生成历史曲线、BMI、热量或训练计划。

V3 为 app_user 增加昵称、默认 ACTIVE 的状态。user_profile 首次保存时创建，user_id 同时为主键和用户外键。user_status_change 保存启停历史。存量角色、密码、会话及会员数据保留，不补填虚构资料。身体档案仅本人接口返回，不进入管理员详情或应用日志。个人中心支持保存与取消，保存失败保留输入。成功后同步当前用户上下文，过期会话回调不能覆盖新会话。

本轮实现与检查边界见[用户模块验收记录](verification/2026-10-26-user-module.md)。

2026-10-29 个人主页 `/profile` 与设置 `/account` 分离，资料编辑与头像管理移到个人主页，密码、退出和第三方绑定留在设置。2026-10-27 的身份卡与资料分区交互继续保留，视觉规则见[个人中心设计](visual-design.md#个人中心设计2026-10-27) 。资料默认只读，点击编辑后仍完整提交原五个可选字段。取消不发请求，保存失败保留草稿，成功退出编辑并同步当前用户昵称。UUID 收入账号详情折叠区，第三方绑定状态常显，修改密码默认收起，收起即清除表单值与反馈。原 API、密码与会话撤销、OAuth 验证规则不变。此次未运行构建、测试或真实页面验收。

## 个人资料缓存（2026-11-02）

仅 `GET /api/v1/users/me/profile` 的资料读取使用 Redis。账号状态仍在读取缓存前实时查库，认证过滤器、角色、会话、用户摘要、管理员查询及会员不缓存。响应结构与 `Cache-Control: no-store` 保持不变，不增加数据库迁移。

identity 内部的 `UserProfileCache` 通过 Lettuce / StringRedisTemplate 保存明确类型的 JSON，键为 `<namespace>:user-profile:v1:<用户UUID>`，包含资料、用户 ID 和绝对过期时刻，不保存账号实体、密码、Token 或 Cookie。有效期固定为数据库读取开始后 60 秒，命中不续期。回填只设置剩余有效期，读取时也检查绝对截止时间，慢查询超过截止时间不回填。不同环境使用不同 namespace，不对不存在或无权访问的账号做负缓存。

PUT、PATCH、引导进度、OAuth 注册资料与头像写入在所属事务成功提交后删除缓存。回滚不删除。写事务内的所有资料读取绕过缓存，包括 PATCH 和引导流程内部的写后读取。并发旧读取在删除后回填、删除失败或跨实例竞争时，允许旧值保留到其原始 60 秒截止时间。不承诺严格即时一致。

Redis TCP 连接超时为 2 秒并启用 TCP Keep-Alive（15 秒空闲探测、每 5 秒重试、最多 3 次）、命令超时为 2 秒，请求内不重试。最初的 500ms 命令时限在真实云端 TLS 连接中连续超时，用户于 2026-11-02 确认放宽到 2 秒；2026-12-09 同步放宽连接超时至 2 秒并补齐 Keep-Alive，避免云端冷建连与空闲断连触发告警。故障时单条命令最多等待该时限后查库。读取连接失败直接查库，本次请求不再尝试填充。损坏数据按未命中重新加载，写入及删除失败不影响已成功的数据库操作。日志仅包含缓存操作和异常类型，不包含资料或异常原始消息。启用时在应用就绪后优先执行只读 PING 预热（先于 AI 流式通知启动），冷启动失败时间隔 1 秒最多重试两次（共 3 次），成功记录 `User profile cache connected`，最终失败只记录类型，不阻止启动。预热重试不用于业务请求。Redis 不参与应用健康状态，关闭缓存开关即可回退查库，不改变数据库资料。

连接、免费实例及上线方式见[开发环境](development.md#云端个人资料缓存) ，检查边界见[缓存验收记录](verification/2026-11-02-user-profile-cache.md)。

## 长度规则本地检查（2026-10-26）

- 前端 `pnpm check` 通过，包含格式、静态检查、既有回归测试、类型检查与生产构建。未进行浏览器验收。
- Java 25 下执行 `mvnw.cmd -Dtest=AuthValidationTests,InternationalizationTests,IdentityCommandTests,TokenConfigurationTests,ModularityTests clean verify` ，15 项测试及打包通过。新增边界测试覆盖注册用户名 6/16 位、密码 8/64 位、相邻越界值、修改新密码及旧凭据的校验兼容。错误响应检查确认中英文提示使用新范围。
- 完整 `mvnw.cmd verify` 因 Docker 引擎不可用而未通过。新增 HTTP 注册、改密与历史长凭据回归已编译，数据库集成运行仍待 Docker 可用后执行。单元测试与构建结果不代表真实账号或云端验收。

## 注册引导与头像（2026-10-28）

引导进度按账号保存在服务端：新注册为 `IDENTITY`，保存昵称与邮箱后为 `BODY`，保存或跳过身体档案后为 `COMPLETED` 。中途关闭或换设备后，登录及会话恢复从已保存步骤继续。未提交的输入不保存。V10 将迁移前的账号视为已完成，CLI 初始化管理员也直接完成。
`GET /users/me` 和资料响应返回 `onboardingStep`。引导专用 `PUT /users/me/onboarding/identity`、 `PUT /users/me/onboarding/body`、`POST /users/me/onboarding/skip` 在同一事务中保存资料和推进进度，完成后的重复请求不覆盖资料。个人中心资料修改不改变进度。

首次 GitHub 授权在 `/welcome` 右上角展示平台公开资料。用户先独立选择绑定或注册方向，再填写对应账号信息。

- **选择阶段**：不挂载账号表单，也不发起账号写请求。返回选择清空凭据及覆盖确认。
- **个人中心入口**：发起绑定或补设密码时，直接进入指定信息步骤。
- **两步引导**：普通注册和 OAuth 注册成功后进入头像昵称、身体档案两步。
  - 昵称必填，去除首尾空白后 1～32 字符。
  - 头像昵称步骤不可跳过，身体档案可跳过。
- **实时预览**：右上角统一展示迹账号资料，昵称、邮箱、性别、出生日期、身高与体重随输入即时预览，空值整行隐藏。
  - 保存后使用服务端返回的昵称，不再延续 GitHub 资料快照。
  - 页面与分支流程规则见[注册引导视觉约定](visual-design.md#注册引导2026-10-28)。
- **入口与预填**：GitHub 授权页显示平台头像，新注册默认保存平台头像。
  - GitHub 用户名符合迹注册规则时预填；资料引导预填 GitHub 显示名或登录名。
  - 绑定已有账号保留原资料。
- **默认头像与自定义上传**：无头像或图片加载失败时使用共享默认头像（按账号 ID 本地生成的 Minidenticons 单色对称像素头像，规则见[视觉设计](visual-design.md#字体形状与布局)）。2026-12-09 新增个人头像上传与恢复默认能力：个人主页 `/profile` 与注册引导页 `/welcome` 均支持选择图片、交互式圆形裁剪并经后端代传至 Cloudflare R2（详见[Cloudflare R2 头像存储配置](development.md#cloudflare-r2-头像存储配置)）。
  - 后端先校验魔数（仅 JPEG/PNG/GIF）与解压前像素边界（最大 `4096×4096`、总像素 ≤ 16MP），再重编码为干净 JPEG（最大 `512×512`，剥离 EXIF）后通过 S3 SigV4 写入 R2（键格式 `{prefix}/{userId}/{uuid}.jpg`，响应头 `Cache-Control: public, max-age=31536000, immutable`）；`POST` / `DELETE /users/me/avatar` 受请求体上限（默认 `2 MiB`）与固定窗口限流（默认每用户 `10` 次 / `5m`）保护。
  - R2 网络写入与清理均在数据库短事务外执行；若写库失败则回滚清理刚上传的新对象，写库或恢复默认成功后仅尽力清理严格匹配当前用户 R2 前缀的旧托管对象，不误删 OAuth 外部头像链接。开关 `AVATAR_STORAGE_ENABLED` 默认关闭，未配置时上传返回 `503 AVATAR_STORAGE_UNAVAILABLE`，恢复默认仍可清空已有头像地址。
  - 历史账号不批量修改；`PUT / PATCH /users/me/profile` 仍不允许直接修改或清空 `avatarUrl`。
- **兼容**：旧 `/oauth/complete` 重定向保留查询参数。
`PATCH /users/me/profile` 仅更新提供的字段，null 清空。V8 为用户及短期授权流程增加可空资料字段。

授权确认页展示 GitHub 显示名、登录名、头像、公开主页及已读取的邮箱，空白的昵称和邮箱不显示标签。

- @ 后显示标识：授权页为 GitHub 登录名，注册完成后为迹用户名。
- 权限范围：GitHub 授权申请邮箱读取权限。
- 邮箱用途：首次注册仅将已验证主邮箱作为可选资料保存。
  - 不用于登录、找回密码、账号合并或身份判断。
  - 绑定已有账号不覆盖邮箱。
- 验证状态：上述调整仅完成本地代码修改，既有回归断言已同步。未运行测试、构建或浏览器验收。

## Google OAuth 登录

Google 复用通用 OAuth 登录和账号绑定流程，使用 OpenID Connect 稳定身份，不按邮箱自动绑定账号。新账号可预填已验证邮箱、昵称和头像，绑定已有账号保留原资料。Google 应用和回调配置见[开发环境](development.md#google-oauth-配置)。代码和真实授权状态以实际部署及验收为准。
