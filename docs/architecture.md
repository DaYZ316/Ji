# 架构约定

## Flyway 前端浏览契约（2026-11-01，2026-11-12 更新）

管理员入口为 /admin/flyway，仅管理员可访问；匿名和普通用户分别返回 401、403。页面只读，不提供迁移执行、repair 或
clean。实际数据库及页面仍需部署后验收。

GET /api/v1/admin/flyway 接受 page、size、query、status、refresh 参数，只返回当前页的迁移元数据，不返回 SQL 正文。响应包含
schema、currentVersion（可空）、pendingCount、validation（VALID / INVALID）、checkedAt（ISO
时间）、states、allCount、page、size、totalElements、totalPages 和 migrations 数组；每项含稳定 id、可空
version、description、script、state、installedOn、installedBy、executionTimeMs、checksum，执行相关字段可空。服务端将 Flyway 元数据缓存
30 秒，refresh=true 时强制重新读取；响应继续禁用浏览器缓存。

GET /api/v1/admin/flyway/{id} 返回单条迁移及 sql。SQL 只从包内固定迁移目录按 Flyway 记录的文件名读取，脚本不存在时返回
sql: null；其余执行信息仍保留。前端列表在服务端筛选和分页，筛选、状态和页码写入查询参数；每行“查看详情”进入 /admin/flyway/:id
只读详情页，进入后才请求该条 SQL，返回时保留筛选与页码。详情页对超过 128 KiB 的脚本关闭逐 token
语法高亮，避免大文本阻塞主线程；脚本缺失时仍保留执行信息。

## 当前边界

一个 React 网页应用，一个 Spring Boot 应用，一套 PostgreSQL 数据库。
已实现工程基础、账号登录闭环、会员框架、动作库及训练计划 /
逐组记录代码。训练的验证状态见[训练记录](verification/2026-11-03-training.md)，饮食业务见[饮食模块](nutrition.md)。

不添加占位业务接口、示例账号、模拟 Token、空业务服务或预设业务表。
个人资料使用可选 Redis 缓存；AI 可复用云端 Redis Streams 分发已提交事件的唤醒通知，PostgreSQL
保持历史和游标的唯一依据。暂不引入独立消息队列服务、向量库或 AI SDK。

## 技术依据

前端为 React、TypeScript、Vite、React Router、CSS Modules 与原生 Fetch；目录与代码约定见[前端工程规范](frontend-standards.md)
，AI 日常入口见[前端协作入口](../frontend/AGENTS.md)。
后端为 Temurin Java 25 LTS、Spring Boot 4.1.2、Spring Security、MyBatis-Plus 3.5.17（Spring Boot 4 Starter）；
Spring Modulith 2.1.1 的 API 用于声明模块，架构分析依赖仅在测试期使用，不启用预览特性或事件持久化。
本地及集成测试存储为 PostgreSQL 18，生产目标为 Supabase PostgreSQL；表结构均由 Flyway 管理，文档和健康检查采用
springdoc-openapi 与 Actuator。
准确的依赖解析结果分别见[前端锁文件](../frontend/pnpm-lock.yaml)和[后端 POM](../backend/pom.xml)。

数据库容器名为 J-postgres，由[本项目 Compose](../infra/compose.yaml)管理。
J-redis 同样由本项目 Compose 管理，复用外部数据卷 docker_redisdata；当前资料缓存使用云端
Upstash，连接及降级见[个人资料缓存](account-membership.md#个人资料缓存2026-11-02)。

## 接口与数据

- 后续业务接口统一置于 /api/v1；健康检查与 OpenAPI 文档采用框架标准路径。
- JSON 为默认交互格式；后端错误使用 Spring ProblemDetail，校验错误由 Spring MVC 处理。接口按 Accept-Language 返回中英文错误并设置
  Content-Language，保持 code、fields 及状态码；资源与边界统一见[国际化架构](internationalization.md)。
- 每个 API 响应带 `X-Request-ID`；非法来访值被替换为服务端生成的 UUID，ProblemDetail 可选携带 `requestId`。SSE 连接超限返回
  429 `AI_STREAM_LIMIT` 与 `Retry-After: 5`，上游容量拒绝返回 503 `AI_UPSTREAM_BUSY` 与 `Retry-After: 5`，两种拒绝都不自动重试。
- 前端统一通过 frontend/src/shared/api/client.ts 请求，集中处理地址、超时、取消和 HTTP 错误；页面私有 API 随业务路由组放置，跨组
  API 和 DTO 放共享层。
- 网页默认同源访问。开发期使用 Vite 代理，生产期使用反向代理，当前不开放跨域白名单。
- 云端目标为 Vercel 网页及同源代理、Render Docker 后端、Supabase Session pooler
  数据库；配置与人工部署步骤见[开发环境](development.md)。Supabase 不承担应用身份认证，前端不直连数据库。
- 当前为开发阶段，云端统一使用免费套餐；Spring prod 和平台 Production 仅表示部署配置及目标，不代表项目已进入正式运营。
- 表结构由 Flyway 版本化 SQL 管理；MyBatis-Plus 只进行数据访问，不自动建表或修改结构。
- Flyway 迁移文件的描述统一使用中文；V1–V10 已仅重命名，SQL
  内容不变。已有数据库须先按[中文迁移描述与历史同步说明](../backend/src/main/resources/db/migration/README.md#中文迁移描述2026-10-29)
  同步历史元数据，再启动本次代码；后续已执行迁移仍不可改写。
- dev 使用 public schema；prod 使用独立 ji schema，由 Flyway 创建，MyBatis-Plus 生成 SQL 使用同一 schema，禁止自动
  baseline。生产连接池最大 5、最小空闲 1，数据库连接参数必须显式提供。
- 前后端分别保留自己的环境变量示例，实际 .env 不进入版本控制。

| 入口                      | dev                                        | prod               |
|---------------------------|--------------------------------------------|--------------------|
| /actuator/health          | 匿名可读，包含数据库状态，但不暴露组件详情 | 同左               |
| /actuator/health/liveness | 匿名可读，仅反映应用存活                   | 同左               |
| /swagger-ui/index.html    | 可访问                                     | 关闭并拒绝匿名访问 |
| /v3/api-docs              | 可访问，包含账号与会员接口                 | 关闭并拒绝匿名访问 |
| /api/**                   | 仅必要认证入口匿名可用，其余显式授权       | 同左               |

未公开的 API 对匿名请求返回 401；缺少 CSRF Token 的写请求返回 403，均使用 application/problem+json。
使用真实 Token 签发、会话撤销与轮换；普通服务不初始化默认用户，没有表单登录或 Basic 登录。identity-cli
可显式创建管理员；用户角色与会员等级分别授权，管理员用户列表与详情仅开放 GET，普通用户启停通过显式授权的 PUT 接口执行。
Flyway V1 创建 app_user、login_session、membership_subscription 三张业务表，V2 增加用户角色；V3 增加昵称、账号状态、user_profile
和 user_status_change；V4 增加 GitHub 专属身份与短期授权记录；V5 迁为通用 oauth_identity、oauth_flow，移除 GitHub
专属字段及短期表；V6 新增六张动作库表，V7 首次导入动作清单；V8 增加用户头像及授权公开资料字段；V9 为用户资料及临时 OAuth
流程增加可选邮箱；V10 增加账号引导进度并保留存量账号的完成状态；V11 加强字段边界、会话清理索引与临时流程的会话删除语义；V12
转换固定业务枚举为数字编码；V13 增加两张动作翻译表，V14 增加四张 AI 接入表，截至 V14 共十九张应用表；V15 增加来源表，V20 /
V21 再增加十七张，V22 增加两张 AI 规划表，V24 演进原规划表并新增三张小迹表，V25 增加工具及授权两张表，V26 增加流式事件及通知两张表，V31
增加连接用量聚合表，当前为四十七张应用表，另有五个只读动作视图及两个旧规划兼容视图。动作翻译已接入应用读写；不启用其他自动
DDL。
具体认证协议、权限边界、会员数据规则及运维入口统一维护在[账号与会员](account-membership.md)。

## 模块职责

| 业务包边界     | 后续职责                                                                                                   |
|----------------|------------------------------------------------------------------------------------------------------------|
| identity       | 自建账号密码注册、OAuth 登录及绑定、平台适配、Token 校验与续期、退出、用户目录与事务内用户锁               |
| administration | 通过账号和会员公开接口组合用户列表、详情与普通用户启停                                                     |
| shared         | 通用业务异常、统一错误响应、时钟与全局网页配置                                                             |
| training       | 官方 / 个人动作分库、收藏与复制来源，手动计划、逐组记录、组间休息与暂停、历史快照                              |
| nutrition      | 营养目标、每日汇总、训练日加成、餐食与常吃、油量换算、练后补给建议、体重记录与 EMA 趋势、自适应 TDEE        |
| membership     | 服务端会员状态与权益判断；支付另行设计                                                                     |
| ai             | 连接、限额、小迹任务编排、历史与确认记忆；通过公开接口读取资料和训练、确认更新资料、保存计划及应用本次调整 |
| integration    | 对外 API 授权、访问范围与额度，复用业务服务及用户权限                                                      |

identity、membership、administration、training、nutrition、ai 和 shared
已实现当前范围；其他模块保留为未来职责边界，不创建占位实现。动作模块的数据及接口规则见[动作库](exercises.md)，饮食规则见[饮食模块](nutrition.md)。
用户身份校验与会员权益判断分别处理；不能把前端会员标识当作服务端授权依据。
对外开放 API 未来复用同一业务层，不能绕过用户数据隔离。

## 后端目录与依赖规则

根包为 io.github.dayz316.ji，JiApplication 保持在根包；单个 Maven 工程、单个部署产物。
包名采用反向域名或个人代码托管命名空间加项目名，当前根包由维护者确认使用 io.github.dayz316.ji；Maven groupId
与根包一致。包名各段仅使用小写英文字母和必要数字，不使用大写、下划线、连字符或版本号，目录必须对应 package 声明。
按业务模块组织，api 为显式命名的公开接口，internal 中使用常见分层名；只在有代码时创建目录，不建立全局
controller/service/mapper 目录。

| 内部包名    | 职责                                            |
|-------------|-------------------------------------------------|
| controller  | HTTP 控制器、该接口使用的请求与响应类型         |
| service     | 业务服务、模块公开接口的内部实现                |
| mapper      | MyBatis-Plus Mapper 接口                        |
| entity      | 数据库持久化实体                                |
| config      | Spring 配置类，包括账号安全配置、OpenAPI 和时钟 |
| security    | Token 签发、校验及认证过滤器                    |
| handler     | 全局异常处理                                    |
| filter      | 非认证的 Servlet 过滤器，如缓存响应头           |
| typehandler | MyBatis JDBC 类型转换器                         |
| cli         | 显式启用的运维命令入口                          |

例如 io.github.dayz316.ji.identity.internal.mapper.UserMapper 与同模块 internal.entity.UserAccount 分开存放；公开模块 API
保留在 identity.api，不为接口默认增加无实际用途的 impl 层。
实体与 BaseMapper 只由所属模块使用；共享包不放业务服务或通用仓储基类。

| 模块           | 允许依赖                                                   |
|----------------|------------------------------------------------------------|
| identity       | shared::api                                                |
| membership     | identity::api、shared::api                                 |
| administration | identity::api、membership::api、training::api              |
| training       | identity::api、shared::api                                 |
| nutrition      | identity::api、training::api、shared::api                  |
| ai             | identity::api、membership::api、training::api、nutrition::api、shared::api |
| shared         | 无业务模块依赖                                             |

UserDirectory 提供包含昵称和状态、支持状态筛选的分页用户摘要和 lockExisting；锁定方法要求已有事务（MANDATORY），锁一直保持到调用方事务结束。
TrainingProfileQueries 只向规划提供本人性别、年龄、身高、体重和更新时间；不扩展管理员 UserManagement
的身体资料权限。TrainingPlanning 提供本人训练摘要、活动动作草稿校验和计划创建；ai 只访问这些公开接口及
ExerciseCatalog，不访问训练或账号 Mapper。
MembershipQueries 提供 current 和 tiersFor，公开等级、状态及视图类型；批量查询对未生效或无订阅用户返回 FREE，空集合不访问数据库。
UserManagement 公开账号详情与启停命令，DTO 不含身体档案；identity 内部维护资料、状态、会话撤销及启停记录，administration
不能访问其 Mapper 或实体。管理员查询先获取用户页，再批量获取该页等级，保留分页和原有字段并增加昵称、状态。会员写入通过
UserDirectory 锁定用户，账号模块不依赖会员。

每个模块使用 package-info.java 声明 allowedDependencies，api 使用 NamedInterface；内部包不开放。
ModularityTests 在 verify 中检查实际生产模块无循环、无越界访问、只使用声明接口；独立反例检查这些规则确实会拒绝违规代码。
测试中的单元测试跟随模块目录，跨模块及 HTTP 验收位于 acceptance，公共测试设施位于 support；反例放在应用根包之外的
io.github.dayz316.modularityfixtures 包，避免污染生产模块扫描。
架构测试同时约束包名小写以及 Controller、Mapper、实体和配置类的分层位置。
resources 中的 application 配置和 db/migration 保持标准路径，不移动或重写既有迁移。

## 配置、资源与请求关联（2026-11-13）

同一职责的运行参数集中在所属模块的 `internal.config`，使用 `@ConfigurationProperties` 记录和启动校验；环境变量在
`application.yml` 显式映射，业务服务通过构造器接收配置对象，不读取 `Environment`。动态配额覆盖键集中在 `AiLimits`
适配器。配置错误在启动时失败，错误信息只指出变量名，不输出密钥、密码或完整配置对象。

AI 执行器按任务、上游请求、SSE、回复保存和 Redis 唤醒分别命名并由 Spring 管理，服务不自行创建静态线程池。任务容量、上游容量和两类
SSE 连接上限按实例保护：SSE 超限返回 429、`AI_STREAM_LIMIT` 和 `Retry-After: 5`；上游容量拒绝返回 503、`AI_UPSTREAM_BUSY` 和
`Retry-After: 5`。`AI_TASK_ACTIVE_TIMEOUT` 派生处理租约，不另开放容易矛盾的 lease 参数。

每个 HTTP 响应带 `X-Request-ID`，只接受 1–64 位字母、数字、`._-`，否则生成新值；ProblemDetail 增加可选 `requestId`。异步和 SSE
任务从请求线程复制关联 ID，任务结束清除。指标只使用协议、结果、操作类别等有限标签，不以用户、任务、模型名或完整 URL 为标签。

认证写入口（注册、登录、OAuth 启动、刷新）与 AI 写入口受内置固定窗口限流保护（`app.security.rate-limit`，超限返回 `429 RATE_LIMITED` 与 `Retry-After`）；`SECURITY_TRUST_PROXY_HOPS` 控制解析 `X-Forwarded-For` 时从右侧信任的代理跳数（生产默认 `1`），防止客户端伪造来源 IP。`/api/**` 写请求受单请求体字节上限约束（`app.security.body-limit`，普通接口默认 `256 KiB`，`meal-parse` 识图接口默认 `4 MiB`，超限返回 `413 PAYLOAD_TOO_LARGE`）；后端与 Vercel 前端统一下发 `X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy` 与 `Permissions-Policy`，生产 `AI_ALLOW_LOCAL_API` 强制禁止开启，且 `application-prod.yml` 为官方 AI 预设默认全局日上限（`AI_LIMIT_BUILTIN_GLOBAL=2000`）。

## 数据访问约定

普通 CRUD 使用 BaseMapper、LambdaQueryWrapper、LambdaUpdateWrapper 与 MP Page 编写 Java 数据访问；涉及聚合、窗口或复杂关联的查询允许在所属
Mapper 内使用固定、参数化的 SQL。禁止拼接用户输入、动态表名和未审查的动态排序片段。已有 XML Mapper 保持原样，不新增第二套数据访问框架。
实体位于所属模块 internal.entity，Mapper 位于 internal.mapper；使用 TableName 与 INPUT 类型的
TableId。固定业务枚举通过显式数字编码持久化，接口仍使用名称；编码表见[数据库规范](database-standards.md#固定业务枚举编码)
。跨模块 API 不返回持久化实体。
固定行锁通过 Wrapper.last ("FOR UPDATE") 表达；只允许该类开发时确定的固定 SQL 片段，不能接收请求参数作为片段。
用户名包含搜索先转义 PostgreSQL LIKE 的反斜杠、% 与 _，再交给 Wrapper 参数绑定；排序字段固定，分页沿用原有校验，HTTP 页码 0
起、MP 页码 1 起。

MP 更新不会跟踪实体字段变更；业务必须显式调用 insert/update。登录失败计数、锁定时间清空、角色变更、刷新轮换与退出撤销均由
LambdaUpdateWrapper 写入。
账号认证的业务异常继续按原 noRollbackFor 规则提交失败计数；会员变更在同一用户锁事务中先更新撤销记录，再插入新订阅。
会话保留 version 字段，刷新时带版本条件并递增；撤销同样递增。MyBatis 一级缓存使用 STATEMENT，关闭二级缓存，避免认证与锁查询读取会话级缓存。
共享配置仅负责 PostgreSQL 分页拦截器及 UUID TypeHandler，枚举使用 MyBatis-Plus 的 EnumValue 映射。dev 使用默认 public；prod
的 MP db-config.schema 与 Flyway 都为 ji，业务迁移继续集中在 db/migration。
不再依赖 JPA/Hibernate ORM，也不再提供 Hibernate 启动结构校验；迁移校验与真实表、约束、读写兼容由 Flyway 和集成测试验证。

## 数据库结构审阅（2026-10-29）

初次静态检查 V1–V10 迁移及相关业务读写代码，基于 `cf6d9d1`；当时未连接实际数据库、检查存量数据、执行迁移或查询计划，不代表云端结构与数据已验收。后续本地增加
V11 及清理实现，当前规则以[数据库规范](database-standards.md)
为准，实际检查见[本轮记录](verification/2026-10-29-database-integrity.md)。主外键、用户名与 OAuth
身份唯一约束、收藏去重及会员单条未撤销记录约束保留，不重建表结构。

- 生命周期：新增认证临时数据清理，先处理过期 `oauth_flow`，再分批处理过期或撤销满 7 天的会话；OAuth
  流程的会话外键随会话删除级联清理。授权请求不再承担全量清理；运行时机、开关及批次限制见数据库规范。
- 数据库兜底：V11 补齐邮箱及动作文本等稳定边界与会话版本约束；生日动态校验、动作 Unicode
  规范化仍由应用负责。邮箱是资料字段，不增加唯一约束。新增迁移前先运行只读巡检，不自动清洗存量数据。
- 登录方式：V5 移除了旧的跨字段登录方式约束；解绑服务检查密码是否存在，但数据库本身允许无密码且无 OAuth 身份的账号。跨表规则不能通过普通
  CHECK 完整表达，优先保留事务内业务保护和一致性巡检，不为兜底直接引入复杂触发器。
- 查询规模：动作搜索读取过滤后的全部动作，再在 Java 排序分页；现有小目录可保留。数据增长后优先评估数据库排序分页与包含搜索的查询计划，不能仅增加普通
  B-tree 索引便宣称解决 `%关键词%` 搜索。
- 运维边界：最小权限运行账号、私有 schema 的 API 暴露核对与备份恢复演练按[开发环境](development.md)维护；文档中的开发期状态不能代替实际平台核验。

后续优化使用新增 Flyway 迁移，不能修改已执行的历史 SQL；补充约束前检查历史数据，性能索引按实际查询与执行计划决定。

## 跨平台方向

先完成响应式网页。之后 iOS/Android 使用 Capacitor，Windows 使用 Tauri，
复用网页代码和后端 API，系统通知、安全凭据存储等能力在需要时分别适配。

本阶段不安装原生封装依赖、不生成安装包、不开发离线缓存或同步。
iOS 原生构建阶段需要 macOS/Xcode 环境；封装成功与真机适配验收分别记录。

产品范围见[产品说明](product.md)，协作入口见[核心目录](../AGENTS.md)。

## AI 接入（2026-10-31）

独立 ai 模块通过 RestClient 与 Apache HttpClient 5 实现发现、固定测试与非流式规划调用，暂不引入 Spring AI。V14 新增四张 AI
接入表；V22 新增两张规划表并增加 training::api 依赖，V24
演进为任务及操作并增加历史、成果版本与记忆。模型调用在数据库事务之外执行；小迹通过数据库排队和处理租约恢复，确认保存 /
应用与任务关联在短事务完成；规则和验证边界见 [AI 接入](ai.md)。

## 缓存策略与边界（2026-12-04）

- **统一红线**：认证凭据、会话、账号状态、角色与会员权益判断不缓存；`/api/**` 继续下发 `Cache-Control: no-store`；个人业务数据不落 `localStorage`；执行中的训练会话（`/api/v1/workouts/{id}`）不读旧缓存。
- **前端内存 SWR 缓存**：`frontend/src/shared/api/queryCache.ts` 维护 200 条 LRU、可配置 `staleMs` / `maxAgeMs`、in-flight 请求去重与共享取消保护、按业务标签局部失效及领域事件失效桥；`client.ts` 在登录、登出、OAuth 换 Token 与跨标签页认证事件时清空缓存并推进 epoch，防止旧请求回填或跨账号串数据。
- **Vercel 静态资源缓存**：`frontend/vercel.json` 为 `/assets/(.*)` 与 `/fonts/(.*)` 配置 `public, max-age=31536000, immutable`，为 `/exercise-media/(.*)` 与 `/brand/(.*)` 配置带 `stale-while-revalidate=86400` 的长期缓存，`/api/:path*` 保持无缓存。
- **后端进程内有界缓存**：个人资料继续使用可选 Redis 缓存（见[个人资料缓存](account-membership.md#个人资料缓存2026-11-02)）；官方动作目录（`ExerciseCatalogCache`，1000 条 LRU / 10m TTL、写事务绕过、`afterCommit` 失效且不存个人收藏）、动作元数据（`ExercisesController` 按语言缓存）、AI 渠道额度（`AiQuotaService`，512 条 LRU / 30m 滞留）、官方通道公开摘要（`AiOfficialChannels.builtin()` 30s TTL，不含密钥）与管理员 Flyway 静态 SQL（`AdminFlywayController`）采用进程内有界缓存。
