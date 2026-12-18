# 数据库开发与运维规范

适用于本项目 PostgreSQL、Flyway 和 MyBatis-Plus。架构边界见[架构约定](architecture.md)
，环境连接见[开发环境](development.md)，验证分工见[测试说明](testing.md)。

## 建模与约束

- 表、列、索引和约束使用小写蛇形命名；新增约束显式命名为 `表名_规则`，索引为 `表名_用途_idx`。迁移文件使用递增版本和简短中文描述，UTF-8
  编码。
- 每个字段明确类型、可空语义、默认值、单位和范围。业务记录沿用应用生成的 UUID；绝对时间用 timestamptz，生日用 date，身高 cm、体重
  kg 使用 numeric，不使用浮点数保存需要精确约束的数值。
- text 是正常类型选择；需要业务长度限制时使用具名 CHECK，不为性能统一改成 varchar。可选资料缺失使用
  NULL；动作草稿与个人动作的可选文本沿用现有空串语义。新增默认值必须说明对历史行和新行各自的影响。
- 主键、外键、NOT NULL、UNIQUE 和稳定的 CHECK 优先由数据库保证；接口仍需校验，数据库错误不能替代字段提示。CHECK 为 NULL
  时不会拒绝该行，要求必填时必须配合 NOT NULL 或显式判空。
- CHECK 只依赖当前行和稳定规则；不引用其他表，也不依赖 CURRENT_DATE/now ()
  判断随时间变化的资格。生日不能晚于今天由应用校验；无登录方式等跨表异常通过事务保护和只读巡检发现，不引入复杂触发器。
- 用户名保留现有规范化及唯一约束。动作规范化仍由 Java 维护，不假定数据库 lower () 与 Java Unicode
  大小写及空白处理完全一致。邮箱仅为资料，允许不同账号填写相同邮箱，不作为账号身份依据。
- 外键必须说明删除语义：账号、会员、状态操作记录阻止意外删除；动作的附属关系和收藏随动作删除；OAuth
  临时流程依附会话，可随被删除会话级联清理。不统一放宽为级联删除。

## 固定业务枚举编码

V12 将固定业务枚举保存为 smallint，接口仍使用英文枚举名称。编码按下表从左至右从 0 开始固定；Java 枚举显式声明数值，不使用
ordinal，已分配的编码不可修改或复用。

| 枚举                | 编码顺序                                                                                                                                                                                                                                                       |
|---------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 用户角色            | USER、ADMIN                                                                                                                                                                                                                                                    |
| 账号状态            | ACTIVE、DISABLED                                                                                                                                                                                                                                               |
| 性别                | MALE、FEMALE、OTHER                                                                                                                                                                                                                                            |
| 训练经验（V23）     | BEGINNER、SOME、REGULAR                                                                                                                                                                                                                                        |
| 引导进度            | IDENTITY、BODY、COMPLETED                                                                                                                                                                                                                                      |
| OAuth 用途          | LOGIN、BIND、PASSWORD_SETUP                                                                                                                                                                                                                                    |
| OAuth 阶段          | AUTHORIZING、EXCHANGING、PENDING                                                                                                                                                                                                                               |
| 会员等级            | FREE、MEMBER、PREMIUM、DIRECT                                                                                                                                                                                                                                  |
| 动作来源            | SYSTEM、CUSTOM                                                                                                                                                                                                                                                 |
| 动作状态            | DRAFT、ACTIVE、ARCHIVED                                                                                                                                                                                                                                        |
| 动作分类            | STRENGTH、CARDIO、WARMUP、MOBILITY、STRETCHING                                                                                                                                                                                                                 |
| 记录类型            | WEIGHT_REPS、BODYWEIGHT_REPS、ASSISTED_REPS、DURATION、WEIGHT_DURATION、DISTANCE_DURATION                                                                                                                                                                      |
| AI 连接协议（V29）  | CHAT_COMPLETIONS、RESPONSES、ANTHROPIC_MESSAGES                                                                                                                                                                                                                |
| 训练场次状态（V21） | IN_PROGRESS、PAUSED、COMPLETED、ENDED_EARLY、ABANDONED                                                                                                                                                                                                         |
| 训练组状态（V21）   | PENDING、RUNNING、COMPLETED、SKIPPED、UNFINISHED                                                                                                                                                                                                               |
| 周课表日类型（V40） | TRAINING、REST |
| 训练提示音效（V47） | CHIME、BEEP、BELL、SOFT |
| 训练休息提醒方式（V57） | ONCE、INTERVAL、LOOP |
| 营养目标（V38）     | CUT、MAINTAIN、BULK                                                                                                                                                                                                                                             |
| 餐次（V38）         | BREAKFAST、LUNCH、DINNER、SNACK、POST_WORKOUT                                                                                                                                                                                                                    |
| 油量口径（V38）     | LIGHT、NORMAL、HEAVY                                                                                                                                                                                                                                            |
| 饮食来源（V38）     | MANUAL、AI_TEXT、AI_IMAGE、TEMPLATE、POST_WORKOUT_PRESET                                                                                                                                                                                                         |
| 识别把握（V38）     | LOW、MEDIUM、HIGH                                                                                                                                                                                                                                               |
| 肌群                | CHEST、BACK、SHOULDERS、BICEPS、TRICEPS、FOREARMS、GLUTES、QUADRICEPS、HAMSTRINGS、CALVES、CORE、ADDUCTORS、ABDUCTORS、FULL_BODY、NECK                                                                                                                         |
| 器械                | BARBELL、DUMBBELL、CABLE、SMITH、MACHINE、BODYWEIGHT、KETTLEBELL、BAND、BENCH、PULL_UP_BAR、PARALLETTES、RINGS、SUSPENSION、MEDICINE_BALL、STABILITY_BALL、AB_WHEEL、FOAM_ROLLER、BOX、CARDIO_MACHINE、ROPE、LANDMINE、TRAP_BAR、PLATE、EZ_BAR、OTHER、UNKNOWN |

性别缺失仍为 NULL；会员订阅只存 MEMBER=1、PREMIUM=2、DIRECT=3（V46 放宽约束为 `1..3`），FREE=0 表示无有效订阅。布尔字段仍使用 boolean，OAuth provider 保持可扩展字符串。迁移和切换要求见[迁移说明](../backend/src/main/resources/db/migration/README.md#固定业务枚举数字编码v12)。

## 当前字段边界

V11 不增加业务表，不改变现有字段类型；对已有接口规则补充数据库兜底。长度均为 PostgreSQL 字符数，应用仍按自身校验规则处理输入。

| 表 / 字段                                                      | 数据库规则                                                                                                                |
|----------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| app_user.avatar_url                                            | 可空，最多 2048                                                                                                           |
| user_profile.email、oauth_flow.email                           | 可空，存在时长度 1–254，不唯一；格式在应用校验                                                                            |
| login_session.version                                          | 非负                                                                                                                      |
| oauth_flow.provider                                            | 与 oauth_identity 相同的 provider 格式：小写字母开头，后接小写字母、数字、下划线或短横线，总长 1–64                       |
| oauth_flow.return_to / profile_name / avatar_url / profile_url | 回跳地址 1–2048；其余可空，上限依次 256 / 2048 / 2048；安全地址仍由应用校验                                               |
| membership_subscription.reason / revocation_reason             | reason 保留原非空白约束并限制最多 500；仅撤销后才能有 revocation_reason，且撤销后必须有非空白原因，最多 500               |
| exercise.english_name / instructions / tips / mistakes         | 允许空串，上限依次 160 / 5000 / 3000 / 3000                                                                               |
| exercise.normalized_name、exercise_alias.normalized_name       | 不得为空或纯空白；不增加与 lower(name) 的等式约束                                                                         |
| exercise_alias.name                                            | 1–100，且不得为纯空白                                                                                                     |
| exercise、exercise_media 的来源署名                            | source_name 160、source_url 1000、author 300、license 120、license_url 1000、changes 1000；保留现有是否允许为空的业务规则 |
| exercise_media.path / caption                                  | path 上限 300 并保留原路径前缀约束；caption 1–200，且不得为纯空白                                                         |

现有角色、状态、动作类型范围、会员唯一性、收藏去重、身高体重范围及主外键继续有效。主要肌群/器械非空、发布资料完整性等跨行规则仍由业务事务保证。

## 查询、索引与事务

V20 官方 / 个人动作通过独立物理表保存内容，身份表只承载稳定引用；V21 训练使用独立模板与执行快照、精确 numeric 数值、UTC
时间点及事务内操作去重。容量由用户事务锁保护，单一活动训练使用部分唯一索引兜底；版本检查与操作日志必须在同一事务提交。规则见[训练模块](training.md)
及[迁移说明](../backend/src/main/resources/db/migration/README.md#动作分库与训练v20v21)。

- 外键不会自动获得引用侧索引；检查现有联合索引是否以引用列开头，再决定是否新增。主键和唯一约束已经提供的索引不得重复创建。暂不因没有查询需求的操作人外键单独增加索引。
- 索引对应实际 WHERE、连接和排序；部分索引使用稳定条件，例如 revoked_at IS NOT NULL，不在谓词中写 now ()。V11
  的两个会话索引专用于按到期/撤销时间及 ID 选择清理批次。
- 动作目录使用数据库过滤、相关度排序及分页，单独 count 并批量读取当前页关系。规模或耗时出现问题后，收集实际查询和
  EXPLAIN，再决定 pg_trgm 等包含搜索优化；普通 B-tree 不能直接解决任意 `%关键词%` 搜索。
- 保持短事务、固定锁顺序，不在持锁事务中执行外部 HTTP 调用。后台批量任务限制批次、事务时长和每轮工作量，失败只回滚当前批次。
- 业务数据访问继续使用 MyBatis-Plus，禁止拼接请求输入。清理选择允许固定 `LIMIT 500 FOR UPDATE SKIP LOCKED`
  片段；先取主键、再按主键删除，不使用 DELETE LIMIT，不新增 XML 或注解业务 SQL。

## 认证临时数据生命周期

普通后端默认启用 `AUTH_CLEANUP_ENABLED=true`；测试和 identity-cli / membership-cli 关闭调度。启动约 60
秒后首次执行，以每轮完成后再间隔一小时的方式执行；休眠期间不会执行，恢复后的调度继续处理，不依赖任务精确准点运行。

1. 清理 expires_at 不晚于本轮开始时间的 OAuth 临时流程。
2. 清理 expires_at 不晚于本轮开始时间减 7 天的会话。
3. 清理 revoked_at 非空且不晚于相同 7 天截止时间的会话。

会话只要过期或撤销之一已满 7 天即符合条件；边界时刻包含在内。每类每批最多 500 条、每轮最多 10 批；多实例通过行锁与 SKIP
LOCKED 避免争抢同一批数据。每批独立事务，超时 10 秒；满额或跳过的行留给后续轮次，不承诺一次清空积压。会话删除只级联其 OAuth
临时流程，不删除账号、资料、会员或操作记录。

授权请求不再顺带全量清理历史流程。任务日志只包含类别、删除数量、耗时和异常类型，不输出异常原始消息、SQL
参数、Token、邮箱、密码或连接串；异常类型不足以定位时，在隔离环境中进一步排查。

## 迁移与只读巡检

已经执行的 SQL 不再修改或重新生成；结构调整通过新增版本向前迁移，禁止 Flyway clean、自动 baseline、关闭校验或用无条件 repair
掩盖历史差异。已有中文重命名的兼容步骤单独按[迁移说明](../backend/src/main/resources/db/migration/README.md)
执行，本规范不再次改写历史。

V11 前在已达到 V10 的库上运行[只读巡检 SQL](../scripts/database/check-integrity.sql)。在 **同一会话**先明确
`SET search_path TO public;`（本地）或 `SET search_path TO ji;`（云端）；用 psql 时开启 `ON_ERROR_STOP`
，连接密码通过安全输入或受控环境提供。脚本使用只读一致性事务，设置 30 秒语句超时，返回 12 项规则及计数，每项最多 20 个记录
ID；不会输出个人资料或原始凭据。

- `v11_*` 九项为新增 CHECK 的预检查，必须全部为 0；非零时停止升级，由人确认修复方式，禁止自动截断、删除或重写存量数据。
- 另三项是无登录方式账号、OAuth 发起人与会话所属人不一致、未来出生日期；需要人工调查，不将其当作自动删改依据。
- 巡检不证明线上 schema、索引、权限或 Flyway 历史已符合预期；升级后还需核验迁移版本、约束、两个索引与会话外键的级联范围。
- V11 在事务内增加并立即验证约束，设置 5 秒锁等待和 30 秒语句超时；失败整批回滚。适用于当前小型数据规模；大表变更须另行设计分阶段验证或非事务索引构建，不能照搬到大表后关闭超时。

## 生产使用前必须完成

这些是部署要求，不代表本轮已在云端执行：

- 分离对象所有者/迁移账号与运行账号。运行账号不是对象所有者或超级用户，没有 BYPASSRLS、CREATE、ALTER、DROP、TRUNCATE
  或授权能力；按实际业务仅授予目标 schema 的 USAGE、必要表的 SELECT/INSERT/UPDATE/DELETE
  和必要序列权限。默认权限由创建对象的迁移角色设置，核查未来新增对象同样受限。
- 现有启动 Flyway 与业务共享数据源。切换最小权限账号前，必须先选择并验证独立部署迁移步骤（业务进程关闭 Flyway），或单独配置
  Flyway 迁移数据源；不能仅替换 DB_USERNAME 后假定启动迁移仍能工作。
- 云端应用 schema 不加入 Data API exposed schemas，不授予匿名/前端角色不需要的访问。项目使用自建认证，不直接套用 Supabase
  auth.uid () 策略；需要 RLS 时按实际后端身份模型另行设计和验证。
- 使用加密连接，连接池保持既有小规模上限。数据库、签名及 OAuth 凭据只保存在受控环境，不进入仓库、日志或前端变量。后台账号启停、会员与授权记录按现有权限访问。
- 一旦保存需要保留的数据，至少每日备份一次；结构变更前额外备份。导出业务 schema 的结构、数据及 Flyway
  历史，并记录恢复所需角色/权限配置；保存在仓库以外的受限存储。导出不覆盖平台管理的 auth/storage 系统 schema。
- 使用兼容服务端版本的 pg_dump；首次正式使用前及以后每季度在隔离库恢复，核验 Flyway
  历史、约束、记录数和应用读取。保留演练日期和结果。回退应用不会自动回退数据库，不删除数据库来回滚。

## 官方依据与验证状态

2026-10-29
已核对：[PostgreSQL 约束](https://www.postgresql.org/docs/18/ddl-constraints.html)、[字符类型](https://www.postgresql.org/docs/18/datatype-character.html)、[分批删除](https://www.postgresql.org/docs/18/sql-delete.html)、[权限](https://www.postgresql.org/docs/18/ddl-priv.html)、[逻辑备份](https://www.postgresql.org/docs/18/backup-dump.html)、[Flyway 版本迁移](https://documentation.red-gate.com/flyway/flyway-concepts/migrations/versioned-migrations)、[Spring 调度](https://docs.spring.io/spring-framework/reference/integration/scheduling.html)。

本轮实现及验证范围由[数据库优化记录](verification/2026-10-29-database-integrity.md)维护，构建成功不等同于迁移、清理或真实业务已验收。

## AI 接入数据

V14 新增连接、选择、个人日用量、平台日计数。来源编码 BUILTIN=0、BYOK=1；加密、复合归属外键、短事务占额与 90
天清理规则见 [AI 接入](ai.md)。真实迁移未验证。

## Agent 工具记录（V25）

V25 增加 `ai_agent_preference`、`ai_tool_call`，在 `ai_task` 保存对话信任等级、在 `ai_task_operation` 保存模型协议消息与执行计数。任务类型增加
AGENT=2，旧编码不重排。信任等级 READ_ONLY=0 / CONFIRM=1 / TRUSTED=2；工具状态 NEW=0 / WAITING=1 / SUCCEEDED=2 / FAILED=3 /
DENIED=4 / INVALIDATED=5 / CLIENT=6 / SUGGESTED=7，均显式编码。

调用通过任务和操作的复合归属外键绑定用户，随任务删除；协议调用 ID 和调用顺序分别在操作内唯一。参数、预览、结果为经服务端校验的
JSON
文本，预览修订与目标前值保护并发，业务写入和成功记录同事务提交。等待确认不持锁，模型网络请求在事务外运行。沿用历史长期保留规则，不向应用日志写入工具正文或个人资料。执行限制与授权定义统一见 [AI 接入](ai.md#小迹-agent-与工具授权2026-11-05)。

## 聊天与站内通知（V26）

V26 增加 `ai_chat_event`、`ai_notification`，操作保存受限确认上下文，过程条目和工具分别增加可空操作 / 回复关联；旧记录默认
NULL，不伪造关联。事件 ID 为 bigint identity，接口按字符串游标传输；用户事务锁使同一用户的游标分配与提交顺序一致，订阅短查询后释放连接。文字快照与事件同事务保存，事件读取仅覆盖最近
24 小时，每小时最多清理十批、每批 500 条，正文历史不随事件清理。

通知 UUID、绝对时间和 JSON 文本遵循现有约定，outcome 编码固定 COMPLETED=0 / FAILED=1 / PARTIAL=2；`read_at` 为 NULL
表示未读。原操作 ID 唯一，重试更新同一通知；通知与终态事件在用户锁内提交。来源复合外键保护归属，删除会话只清空通知的
task_id，保留执行摘要。用户 / 游标、用户 /
时间和未读部分索引对应实际查询；不增加数据库直连前端或额外通知平台。接口和行为见 [AI 接入](ai.md#侧栏-chat流式恢复与通知2026-11-05)。

## 公开资料与检索配额（V27）

V27 增加 ai_research_cache 和 ai_research_daily_usage，以及 ai_task_operation 的三项默认0计数，旧操作与快照不改写。公开来源按
URL 哈希去重，保存 JSON 文本、内容哈希、读取时间、绝对过期时间；过期索引供分批清理，不保存个人信息。每日用量以日期和可空
user_id 唯一（NULL 表示平台），NULLS NOT DISTINCT 防止重复平台行；用户外键另有索引。缓存和用量只能经后端访问。

供应商调用前先锁平台日行、再锁用户，原子检查个人/平台请求数和当前轮预算，预占后释放连接才联网；结算仍在用户锁内。跨实例首次平台行插入竞态单独短事务处理，失败请求消耗日额度。缓存过期删除不清除会话引用快照，任务删除不删除共享公开缓存。读取范围、配置、降级和引用契约统一见[AI 接入](ai.md#按需查阅与来源快照)。

## 模型连接图标（V28）

V28 为 `ai_connection` 增加可空 `icon_data`，保存自动取回的站点 logo（data URI）。约束限定为 `data:image/%` 且不超过 200000
字符，通常约 5～20KB；不新增表或索引，旧配置保持 NULL
并回退到内置图形。图标与连接同生命周期，删除连接即删除；不保存原始地址或抓取响应。取回时机、大小与失败规则见[AI 接入](ai.md#接口与数据)。

## AI 输出显示偏好（V30）

V30 在 `ai_agent_preference` 增加 `expand_reasoning`、`expand_tools`、`auto_collapse` 三个 boolean NOT NULL 列，默认分别为
false、false、true。历史行和新行使用相同默认值，保留原 trust_level、version
和账号归属；不新增表或索引。更新输出偏好与默认授权共用现有用户锁、版本检查和操作幂等，未传部分不变。助手消息思考和修订号存入原
content JSON，不新增消息种类或 SSE 事件种类。接口及显示语义见[AI 接入](ai.md#思考展示与输出设置2026-11-12)。

## 模型连接协议与目录（V29）

V29 为 `ai_connection` 增加 `provider`（非空，默认 `custom`，1–40 字符）、`protocol`（smallint，默认 0，限定 0–2）与可空
`model_catalog_url`（1–2048 字符）。旧连接保留原地址、模型和加密密钥，按默认值继续使用 Chat Completions
且不设置目录覆盖；新列保留默认值，便于部署切换期间旧进程继续插入。协议编码见上文固定业务枚举；接口仍返回枚举名称。不新增表、索引或数据回填，模型目录的默认值由应用按接口前缀生成。

## 动作来源和账号语言（V15）

新增肌群 NECK=14，器械 EZ_BAR=23、OTHER=24、UNKNOWN=25，既有编码不重排；difficulty 为 BEGINNER=0、INTERMEDIATE=1、EXPERT=2，可留空。
`exercise_source` 对 `(source, source_id)` 主键去重，exercise_id 唯一并引用稳定动作，外键默认限制删除；JSONB
保留来源原始文本和细分类，不用其代替现有查询关系表。复用旧动作只添加来源与翻译，保留其用户引用、主表修订及分类。

`app_user.locale` 默认 NULL，允许 zh-CN / en-US；空值表示沿用已有本地偏好或默认中文，不批量改写旧账号。动作翻译 locale
允许未来扩展，当前英文继续使用 en 保持 V13 兼容。V16
为非破坏性文本导入，禁止删除或猜测覆盖旧记录；来源、授权及导入流程见[动作库](exercises.md#标准开源文本库2026-11-02)。

后续 V17 按用户要求清理原种子：只使用精确旧种子 UUID，删除未引用且未修订的旧动作，收藏 /
修订记录归档保留，字段指纹仅移除未改动的旧教学与旧中文。不得使用“系统动作且无来源”作为唯一删除条件，避免误删管理员自建动作。当前引用保护检查收藏；新建引用表时必须一起扩展保护，相关回归须覆盖真实迁移、人工翻译、个人复制品及重复导入。

## AI 连接用量与额度（V31）

V31 增加 `ai_connection_usage`，按用户、自然日、来源、连接标识、模型和请求类型聚合调用次数、成功 / 失败、已知输入 / 输出 Token
与未知 Token 次数。`connection_key` 为连接 UUID、`builtin` 或 `unsaved`；`connection_id` 可空，保存实际连接引用但不设外键，删除连接后保留快照并置
`deleted=true`。名称、供应商和模型为请求开始时的快照，旧行不回填或改写。

主键覆盖完整聚合维度；`(user_id, usage_date)`、`(user_id, connection_id, usage_date)` 和 `usage_date` 索引分别服务区间汇总、连接失效与
90 天分批清理。请求类型编码 MODELS=0、CHECK=1、GENERATE=2、AGENT=3；来源沿用 BUILTIN=0、BYOK=1。新聚合与原 `ai_daily_usage`
占额在同一用户锁短事务写入，外部 HTTP
不持事务。旧来源表及接口保持兼容，历史记录只有来源总量，不补造连接细分。接口与状态语义见[AI 接入](ai.md#用量与额度2026-11-12)。

## 会话标题生成标记（V32）

V32 为 `ai_task` 增加 `title_attempted`（boolean NOT NULL，默认 true）、`title_source`（smallint，可空，0 BUILTIN / 1 BYOK）、
`title_connection_id`（uuid，可空）和 `title_model`（text，可空，1–255 字符）。默认值使历史任务直接视为已处理，不重跑标题生成；新小迹对话由应用显式写入
`false`，其他任务继续使用默认值。会话标题、版本和内部认领标记互不替代。

标题生成成功后只更新 `title` 与 `version`，不改 `updated_at`，避免历史排序变化；`title_attempted` 在提交首条消息时用条件更新认领，失败也保持已尝试。
`title_source`、`title_connection_id` 和 `title_model` 固定提交时选择的连接与模型，连接删除后不设外键、不回填。

V33 另增 `title_generating`（boolean NOT NULL，默认 false），只表示标题请求仍在进行，供任务响应的 `titlePending` 使用；历史任务默认不在生成中。提交时与认领一同置为
`true`，成功后与标题、版本在同一事务清除，失败、超时或无法提交执行时也会清除。规则与失败边界见
[AI 接入](ai.md#会话标题自动生成2026-11-13)。

## 官方 AI 月度积分（V36）

V36 为 `ai_daily_usage` 增加 `points`（bigint NOT NULL，默认 0，非负约束），按日记录官方来源已结算的积分；历史行保持 0，不回填、不估算。
订阅窗口按当前生效订阅的 `startsAt` 计算，汇总窗口内同一用户的 `source=BUILTIN` 行；BYOK 行不写积分。占额、补差与积分检查沿用既有用户锁短事务，外部 HTTP
不持事务。旧 `AI_LIMIT_*` 次数字段与全局预算继续保留为可选运维上限。积分倍率、窗口与接口语义见
[AI 接入](ai.md#会员-ai-权益与月度积分2026-11-19)。

## 饮食目标与记录（V38）

V38 增加 `nutrition_profile`、`personal_meal_template`、`personal_meal_template_item`、`meal_entry`、`meal_entry_item` 与 `nutrition_operation`。营养目标以用户为主键，热量 800–10000、三大营养素 0–1000 / 2000 克，版本从 1 起；餐食保存本地日期、餐次、油量、来源、可空识别把握与不超过 2000 字的原始文字快照，标题 1–100 字、备注不超过 500 字。食材最多 30 项，位置 `(template_id|meal_entry_id, position)` 唯一，克数 0–5000、热量与营养素非负。

模板随账号存在，删除时阻止账号删除；餐食引用模板或训练场次，删除来源后 `template_id` / `workout_id` 置空；食材随模板或餐食级联删除。`(user_id, meal_date, eaten_at, id)` 服务当日读取，非空的外键列另有部分索引。`nutrition_operation` 与训练操作表同构，保存 64 位请求哈希用于幂等。油量三档、训练日加成、食材复用与 AI 识图边界见[饮食模块](nutrition.md)。

## 体重记录（V39）

V39 增加 `body_weight_entry`：每人每天一条体重，`(user_id, entry_date)` 具名唯一约束同时承担区间与最新记录查询索引，不再重复建索引。体重 `numeric(5,1)` 夹在 20–500 kg，日期不早于 2000-01-01（未来上限由应用按用户时区校验到明天），备注可空且非空时 1–200 字非空白，版本从 1 起。外键 `on delete restrict` 阻止账号删除，与饮食各表一致；沿用 5 秒锁等待、30 秒语句超时。

体重写入在饮食模块的用户锁事务内完成，保存或删除最新日期时经 `identity::api` 同步 `user_profile.weight_kg` 并失效资料缓存；不新增 XML 或注解业务 SQL，窗口聚合复用 `meal_entry` 的固定参数化按日汇总。EMA 趋势、自适应 TDEE 门槛与接口规则见[饮食模块](nutrition.md#体重记录与自适应-tdeem3)。

## 周训练计划排期（V40）

V40 增加 `training_weekly_schedule` 与 `training_weekly_schedule_day` 两张表，支持「周一～周日」7 天循环周课表与单日模板复用：

- `training_weekly_schedule`：每人至多一份激活周课表（`training_weekly_schedule_user_uidx` 唯一约束），含 `title`（1–60 字非空白）、可空 `notes`（≤ 500 字）、从 1 起的 `version` 及 `user_id` 外键（`on delete restrict`，阻止误删账号）。
- `training_weekly_schedule_day`：固定为 `day_of_week` `1..7`（周一至周日），同一周课表下 `(schedule_id, day_of_week)` 唯一；`day_type` 为固定编码 `smallint`（`TRAINING=0`、`REST=1`）；`plan_id` 引用 `training_plan(id) on delete set null`，数据库约束 `REST` 时 `plan_id` 与 `label` 必须为空，而允许 `TRAINING` 在所引用单次模板被删除后回落为 `plan_id IS NULL`（待重新指派，不触发外键冲突），可选 `label`（1–40 字非空白）与 `notes`（≤ 200 字）。

周课表读写沿用训练模块既有用户锁事务与 Pure MyBatis-Plus，不新增 XML 或注解 SQL；删除仍被周课表引用的 `training_plan` 时，在同一事务内递增周课表 `version`，通知前端与 `/home` 今日简报刷新。业务交互、AI 多日协同与容量边界见[训练模块](training.md)与[AI 接入](ai.md)。

## 双层 AI、身体指标周报与小周期（V41–V43）

- **V41**：在公式渠道/连接及选区表增加 `FAST_STRUCTURED` 路由字段，并在 `ai_daily_usage` 增加 `fast_calls` 计数，固定编码见[迁移说明](../backend/src/main/resources/db/migration/README.md#双层-ai-路由与轻量体验计数v41)。
- **V45**：移除 `ai_official_selection.fast_channel_id` 与 `ai_selection.fast_source` / `fast_connection_id` 及其约束，轻量请求统一跟随主渠道；保留 `ai_daily_usage.fast_attempts` 与 `ai_connection_usage.request_kind = 4`（`FAST_INLINE`），见[迁移说明](../backend/src/main/resources/db/migration/README.md#移除-ai-独立轻量渠道选择v45)。
- **V42**：`body_weight_entry` 支持可空 `weight_kg` 与体脂/5 项围度（至少一项非空），并新增 `nutrition_weekly_report`（`READY=0 / INSUFFICIENT_DATA=1`），见[迁移说明](../backend/src/main/resources/db/migration/README.md#身体指标扩展与每周代谢校准报告v42)。
- **V43**：新增 `training_mesocycle`（`ACTIVE=0 / COMPLETED=1 / ARCHIVED=2`，每人至多 1 个活动周期）、`training_mesocycle_week`（`ACCUMULATION=0 / INTENSIFICATION=1 / DELOAD=2`）与 `training_weekly_progression`（`PENDING=0 / APPLIED=1 / DISMISSED=2`），见[迁移说明](../backend/src/main/resources/db/migration/README.md#训练小周期与周度负荷建议v43)。

## 四档会员与积分批次账本（V46）

V46 将 `membership_subscription_tier_code_check` 扩展为 `1..3` 以支持 `DIRECT=3` 永久直连方案，并新增 `ai_point_grant` 表管理全部官方 AI 积分批次（`FREE_WELCOME=0`、`SUBSCRIPTION_MONTHLY=1`、`DAILY_BONUS=2`）：

- `(user_id, grant_key)` 具名唯一约束实现幂等懒发放与同日升级补差；`remaining` 具名 CHECK 约束在 `[0, amount]` 内，确保超额补差扣至 0 而不出现负余额。
- `ai_point_grant_active_idx` 部分索引（`WHERE remaining > 0`，按 `(user_id, expires_at NULLS LAST, created_at, id)`）支撑 FEFO（先到期先扣）扣费查询；`ai_point_grant_cleanup_idx`（`WHERE expires_at IS NOT NULL`）仅清理过期超过 90 天的历史批次，永久 `FREE_WELCOME` 批次（`expires_at IS NULL`）永不清理。
- `user_id` 使用 `ON DELETE RESTRICT` 外键阻止误删账号；业务 rule 与参考定价见[AI 接入](ai.md#会员-ai-权益双层路由与-fefo-双池积分2026-11-28-更新)与[迁移说明](../backend/src/main/resources/db/migration/README.md#四档会员与积分批次账本v46)。

## 训练提示音偏好（V47）

V47 新增 `training_preference` 表，按 `user_id`（`ON DELETE RESTRICT`）存储训练提示音总开关（默认 `true`）、音效预设（`CHIME=0`、`BEEP=1`、`BELL=2`、`SOFT=3`）、音量（`10–100`，默认 `75`）、四类节点开关（休息结束、最后 3 秒倒数、完成一组、正常完成训练，均默认 `true`）、触觉震动开关（默认 `true`）及乐观版本号（`>= 1`）。存量账号无需回填，未保存前由接口返回默认配置与 `version=0`。

## 训练课后 AI 报告（V48）

V48 新增 `ai_workout_report` 表，以 `workout_id` 为主键（`REFERENCES workout (id) ON DELETE CASCADE`）持久化每场训练的小迹练后报告；`user_id` 引用 `app_user`（`ON DELETE RESTRICT`），`schema_version >= 1`、`payload` 非空且不超过 32000 字符、`source` 为 `0 | 1`、`model` 非空且不超过 160 字符，并建有 `(user_id, generated_at DESC)` 索引。生成失败不落库，已保存报告在训练删除时随 `workout` 级联清理。

## 会员兑换码（V51）

V51 新增 `membership_redemption_code` 表支持管理员发放与用户核销 Go / Plus / Direct 会员方案，沿用 5 秒锁等待与 30 秒语句超时：

- `id`（`uuid PRIMARY KEY`）、`code_hash`（`varchar(64) NOT NULL`，唯一约束存储规范化 16 位兑换码的 SHA-256 摘要，不存明文）、`code_mask`（`varchar(32) NOT NULL`，保存 `XXXX-****-****-XXXX` 脱敏摘要）、`tier`（`smallint NOT NULL`，具名 CHECK 约束在 `1..3`，`MEMBER=1`、`PREMIUM=2`、`DIRECT=3`）、`duration_days`（可空整数，`DIRECT` 必须为 `NULL`，`MEMBER / PREMIUM` 须在 `1..3650`）。
- `status`（`smallint NOT NULL DEFAULT 0`，具名 CHECK 约束 `ACTIVE=0 / REDEEMED=1 / REVOKED=2`）、`batch_note`、`expires_at`、`created_by` / `redeemed_by`（外键引用 `app_user (id) ON DELETE SET NULL`，保障自助注销账号时历史兑换凭证审计行不断裂）、`created_at` / `redeemed_at` / `revoked_at`。
- 建有 `membership_redemption_code_status_created_idx` 索引及活动未兑换码局部索引，支持管理端状态与方案过滤分页；业务规则见[账号与会员](account-membership.md#会员兑换码自助开通与管理v512026-12-11)与[迁移说明](../backend/src/main/resources/db/migration/README.md#会员兑换码v51)。
- **V55 明文二次查看**：为 `membership_redemption_code` 与 `ai_point_redemption_code` 新增可空 `code_plain` 列（`CHECK (code_plain IS NULL OR char_length(trim(code_plain)) BETWEEN 16 AND 32)`），仅向管理员列表接口返回以支持二次复制；V55 之前的历史存量行保持 `NULL`。

## 训练一键记录标记（V52）

V52 为 `workout` 表增加 `quick_logged`（`boolean NOT NULL DEFAULT false`），历史行与普通计时训练均为 `false`，仅通过一键记录（`POST /api/v1/workouts/quick-log`）生成的记录写入 `true`；设 5 秒锁等待与 30 秒语句超时，业务规则见[训练模块](training.md)。
