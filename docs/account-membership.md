# 账号与会员

## 当前能力

用户名密码注册、登录、自动续期、退出、个人信息与修改密码；管理员身份与只读用户列表；普通用户、会员、高级会员等级判断及订阅历史。
本轮页面只保证可用，不含找回密码、支付、计费周期、价格或具体训练/饮食/AI 权益。
训练和饮食尚未实现。实现及验证状态见[路线图](roadmap.md)。

## 账号与认证协议

- 用户名为 3～32 位英文字母、数字或下划线，大小写不敏感，保留注册时显示形式；数据库对规范化用户名建立唯一约束。
- 密码为 12～128 个字符，不裁剪空格，使用 Spring Security PBKDF2 v5_8，保存算法标识及盐。注册即登录。普通服务启动不创建默认账号；管理员通过下述受控命令初始化。登录允许 1～128 位密码以兼容初始凭据，注册和修改新密码仍要求 12～128 位。
- 连续失败 5 次后锁定账号登录 15 分钟；解锁后重新计数，登录成功清零。不存在账号与错误密码提示一致。
- Access JWT 15 分钟，issuer=ji，sub 为用户 UUID，sid 为会话 UUID。每次认证还检查数据库会话的用户归属、撤销及有效期。
- Refresh Token 为 32 字节安全随机值，数据库只保存 SHA-256 摘要及上一次摘要。每次使用轮换，绝对有效期为创建后 30 天。
- 同一旧 Refresh Token 的并发请求，一次成功，后续返回 409/REFRESH_SUPERSEDED；更旧或失效凭据返回 401。不自动撤销整个会话，不在失败响应中清除或覆盖 Cookie。
- Refresh Cookie 为 ji_refresh，HttpOnly、SameSite=Lax、无 Domain、Path=/api/v1/auth；prod 强制 Secure。退出清除 Cookie 并撤销当前会话，重复退出返回 204。
- 修改密码验证原密码，锁定用户及活动会话后更新密码并撤销全部会话；所有设备必须重新登录。
- 写请求使用 CookieCsrfTokenRepository；GET /api/v1/auth/csrf 返回掩码 Token 和 headerName，随后写请求附带该请求头及 Cookie。CSRF Cookie 同样为 HttpOnly，前端不直接读取 Cookie。
- 前端 Access Token 仅在内存，启动时通过刷新会话恢复；请求遇到 401 最多续期并重试一次。网络错误不自动重放写请求，不把网络故障直接当成退出。
- 同页合并刷新，支持 Web Locks 的浏览器跨标签页协调 Cookie 操作；不支持时依赖服务端冲突保护与一次重试。BroadcastChannel 同步登录状态变更，不传输凭据。
- 认证和会员响应 Cache-Control: no-store。服务端不记录密码、凭据或 Cookie。开发 Swagger 可用，生产文档关闭。

| 方法和路径（均以 /api/v1 开头） | 请求/响应 |
| --- | --- |
| GET /auth/csrf | 返回 token、headerName；匿名允许 |
| POST /auth/register | username、password；201 返回 accessToken、expiresAt，Cookie 保存刷新凭据 |
| POST /auth/login | 同注册请求；200 返回访问凭据 |
| POST /auth/refresh | 通过 Cookie 接收刷新凭据；200 返回访问凭据及轮换 Cookie |
| POST /auth/logout | 无请求体；204 |
| POST /auth/change-password | currentPassword、newPassword；需认证；204 |
| GET /users/me | 当前用户 id、username、createdAt、role |
| GET /membership/me | tier、status、subscriptionTier、startsAt、expiresAt |

错误为 Spring ProblemDetail，带稳定 code；字段校验错误带 fields。认证响应不在 JSON 中返回刷新凭据。
前端路径为 /login、/register、/account、/membership、/users；returnTo 只接受站内路径。

## 会员规则与数据

FREE（普通用户）＜MEMBER（会员）＜PREMIUM（高级会员），高级会员包含会员资格，会员不等于管理员。
新用户没有订阅。会员模块内部 MembershipService 保留 current、hasAtLeast、require；跨模块读取使用 api 中的 MembershipQueries，不能直接访问内部服务或仓储。
公开 MembershipView 与 MembershipStatus 提供稳定的状态类型，HTTP 字段和值保持不变；目录与依赖约束见[架构约定](architecture.md)。
没有面向普通用户的开通或等级修改 HTTP 接口，不能使用前端等级作为授权依据。

订阅记录包含用户、等级、起止时间、撤销时间、创建时间、开通原因与撤销原因，保留历史。
数据库外键、等级与时间约束，以及未撤销记录的部分唯一索引保证每个用户最多一条当前记录。
变更时通过账号模块 UserDirectory 在调用方事务中锁定用户，再在同一事务中撤销旧记录、创建新记录。指定未来生效时间会立即替换旧订阅，在新订阅生效前按普通用户计算；不实现预约续费队列。

状态由服务端时钟即时计算：NONE、SCHEDULED、ACTIVE、EXPIRED、REVOKED；有效区间为 startsAt ≤ now < expiresAt。
只有 ACTIVE 返回付费等级，其余返回 FREE。expiresAt 为空表示未设期限，不代表提供永久会员商品。
到期无需定时任务，也不依赖 JWT 内的会员声明。历史记录仅供后端保留，当前页面不提供订阅历史列表。

## 受控会员命令

命令在独立进程运行，不监听 HTTP。必须同时显式启用 membership-cli profile 和 command-enabled 开关，普通服务默认不运行命令。
从 backend 目录使用当前构建的 Jar，先确认数据库环境变量指向正确目标。生产使用 prod,membership-cli，并提供完整生产配置及 AUTH_SIGNING_KEY。

~~~bash
java -jar target/ji-backend-0.1.0.jar \
  --spring.profiles.active=dev,membership-cli \
  --app.membership.command-enabled=true \
  --action=grant --user-id=<用户UUID> --tier=MEMBER --reason=人工开通

java -jar target/ji-backend-0.1.0.jar \
  --spring.profiles.active=dev,membership-cli \
  --app.membership.command-enabled=true \
  --action=revoke --user-id=<用户UUID> --reason=人工撤销
~~~

grant 同样用于更换等级。可选 --starts-at 与 --expires-at 均使用 ISO-8601 UTC 时间，例如 2026-11-01T00:00:00Z。
未指定 starts-at 时立即生效；未指定 expires-at 时不设置期限。命令要求存在的用户 UUID 和非空原因，不接受 FREE 作为开通等级。
成功后进程退出码为 0；参数错误或数据库失败时退出非零。仅输出成功用户 ID，不输出认证凭据。
认证、会员的物理表结构由 Flyway 维护，禁止绕过服务直接手改等级来替代正常维护命令。

运行配置见[开发环境](development.md)，验证方法见[测试说明](testing.md)。

## 管理员与用户列表

用户角色为 USER、ADMIN，与 FREE/MEMBER/PREMIUM 会员等级独立。V2 迁移为存量和新用户默认设置 USER；注册请求不能授予角色。每次 Access Token 认证结合数据库中的当前角色进行授权，提升或降回 USER 后旧 Token 的权限随即变化。

GET /api/v1/admin/users 仅 ADMIN 可读，匿名 401、普通用户 403，Cache-Control 为 no-store。前端 /users 同样检查角色，但服务端才是最终授权边界。普通用户导航不显示用户列表。

参数 query 是不区分大小写、去除首尾空白的用户名包含搜索（最多 128 字符），% 与 _ 按普通字符匹配；page 从 0 开始，size 默认 20、范围 1～100。非法参数返回 400。固定按 createdAt、id 倒序；超出页码返回空 items。返回 items、page、size、totalElements、totalPages，每行只含 id、username、role、tier、createdAt。tier 批量读取当前页订阅，使用服务端即时生效区间，无逐用户查询。

identity-cli 必须同时启用专用 profile 和 app.identity.command-enabled=true；它是不监听 HTTP 的独立命令进程。initialize 创建 admin，密码由 ADMIN_INITIAL_PASSWORD 环境变量传入；同名账号（大小写不敏感）存在则退出失败，不覆盖密码也不提升。promote 按用户 UUID 提升已有账号，不改密码。并发初始化由唯一用户名约束保护。使用方法见[开发环境](development.md)。

本期不提供角色、会员的网页写操作，不包含启禁用、删除和管理员重置密码。
