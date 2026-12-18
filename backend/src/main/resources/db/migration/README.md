# 数据库迁移

## 标题生成中状态（V33）

V33 为 `ai_task` 增加非空 boolean `title_generating`，默认 false，只供任务响应和页头标题骨架判断标题请求是否仍在进行；不修改
V32 的认领标记与固定目标字段。历史任务默认不在生成中，新小迹对话在提交首条消息时与认领一同置为 true，成功、失败或超时后清除。规则见
[AI 接入](../../../../../../docs/ai.md#会话标题自动生成2026-11-13)，结构与生命周期见[数据库规范](../../../../../../docs/database-standards.md#会话标题生成标记v32)。

## AI 输出显示偏好（V30）

V30 为原 AI 偏好表增加三个非空 boolean
列，历史及新账号默认收起思考、收起工具详情、开启完成后自动收起，保留既有授权和版本号。字段约束与接口规则见[数据库规范](../../../../../../docs/database-standards.md#ai-输出显示偏好v30)。

## 模型连接图标（V28）

V28 为 ai_connection 增加可空 icon_data，保存配置时按接口站点自动取回的 logo（data URI），约束限定为 data:image/ 前缀且不超过
200000
字符。仅新增列与约束，不回填旧数据，不新增表或索引。取回时机、失败规则与展示回退见[AI 接入](../../../../../../docs/ai.md#接口与数据)
，结构与生命周期见[数据库规范](../../../../../../docs/database-standards.md#模型连接图标v28)。

## 聊天与站内通知（V26）

V26 增加流式事件和持久站内通知，扩展操作确认上下文与条目 /
工具关联；历史记录不补造关联。来源会话删除级联事件，通知仅清空来源并保留真实摘要。结构和保留规则见[数据库规范](../../../../../../docs/database-standards.md#聊天与站内通知v26)
，接口及执行边界见[AI 接入](../../../../../../docs/ai.md)。沿用向前迁移、锁等待和语句时限，不修改已执行 SQL。

## 小迹任务与记忆（V24）

V24 将 V22 两张物理表演进为 ai_task、ai_task_operation，新增任务时间线、成果版本及用户确认记忆三张表。保留原
UUID，迁移实际存在的模型草稿和最新快照；原表名保留为可更新兼容视图，部署切换期间旧请求仍访问同一份数据。解除每人一个未完成规划的限制，停止按
90 天删除历史；过期执行租约只标记中断。

任务、时间线与成果使用归属约束；任务删除级联过程与成果，但不删除训练计划 /
训练记录。记忆独立存在，来源任务删除默认仅置空来源，也可由显式请求一并删除来源额外记忆。个人资料不是额外记忆副本。

先备份并确认目标 schema，再随新版后端启动迁移；仍设置 5 秒锁等待及 30 秒语句超时。V1–V23 原样保留，隔离回归覆盖从 V23
升级及重复迁移。检查和云端状态见[小迹记录](../../../../../../docs/verification/2026-11-04-jio.md)。下文各版本描述为当时迁移行为，现行生命周期以
V24 和[AI 接入](../../../../../../docs/ai.md)为准。

此目录由 Flyway 扫描。V1__初始化账号与会员.sql 创建账号、登录会话与会员订阅表。
V2__增加用户角色.sql 为用户增加角色，默认 USER，管理员由受控命令显式设置。
V3__增加用户资料与账号状态.sql 为账号增加昵称与状态，并创建可选身体档案及启停变更记录；存量用户默认 ACTIVE，原有凭据与订阅不变。
迁移使用环境配置指定的 schema，dev 为 public，prod 为 ji，不在 SQL 中硬编码。
V6 创建动作、别名、肌群、器械、演示素材与收藏六张表；V7 一次性导入初始动作数据。运行时不重新灌入目录，后台修改不会被应用重启覆盖；已执行后不得重新生成
V7，内容补充使用后续迁移。来源、许可与生成工具见[动作模块](../../../../../../docs/exercises.md)。
V9 为个人资料和短期授权流程新增可选邮箱，不增加唯一约束。
已经执行的迁移不可修改，应添加后续版本。MyBatis-Plus 只执行数据访问，不负责建表；表结构与约束由 Flyway 迁移和集成测试验证。

V11 补充九项稳定字段约束、两个会话清理索引及 OAuth 流程的会话级联删除；不新增表，不清洗存量数据。升级前数据库须已达到
V10，运行[只读巡检](../../../../../../scripts/database/check-integrity.sql)，确认九项 `v11_*` 计数均为
0。非零先人工调查；校验或锁等待超时会使 V11
整批回滚，不关闭约束或自动截断数据。完整规则及生产边界见[数据库规范](../../../../../../docs/database-standards.md)。

## 中文迁移描述（2026-10-29）

Flyway 的 `flyway_schema_history.description` 来自文件名 `V版本__描述.sql` 中的描述部分，描述里的下划线会转换为空格。PostgreSQL
与 Flyway 支持中文；本项目后续迁移统一使用简短中文描述，SQL 文件保持 UTF-8。`version`、表名和列名等技术标识不翻译，描述也不随应用界面语言切换。

本次仅将 V1–V10 的文件名描述改为中文，SQL 文件内容逐字节不变，因此校验和不变。V7 生成工具及其校验入口已同步新路径；依然禁止重新生成或改写已执行的
SQL。

| 版本 | 中文描述                   |
|------|----------------------------|
| V1   | 初始化账号与会员           |
| V2   | 增加用户角色               |
| V3   | 增加用户资料与账号状态     |
| V4   | 接入GitHub授权登录         |
| V5   | 支持通用授权账号绑定       |
| V6   | 创建动作库                 |
| V7   | 导入初始动作目录           |
| V8   | 增加用户头像与授权公开资料 |
| V9   | 增加资料与授权流程邮箱     |
| V10  | 增加账号引导进度           |

### 已有数据库的一次性升级

旧数据库的英文描述不会因为文件改名自动变化。直接运行新后端会出现 description
mismatch；只修改历史表而继续运行旧后端也会不匹配。新建数据库无需以下步骤，首次迁移会直接记录中文。

1. 停止连接该数据库的所有后端实例，备份对应 schema 的 `flyway_schema_history`，并确认待部署代码是本次中文文件名版本。
2. 使用数据库管理连接，在 **同一会话**中先执行 `SET search_path TO public;`（本地 dev）或 `SET search_path TO ji;`
   （prod），再完整执行[历史描述同步脚本](../../../../../../scripts/database/localize-flyway-history.sql)
   。不将该脚本加入迁移目录，也不在每次启动时执行。
3. 脚本只匹配 V1–V10，核对执行成功、SQL 类型、原始校验和及已知描述与文件名；不一致时整批回滚。仅更新 `description` 和
   `script`，保留版本、校验和、执行时间与业务数据；尚未执行的版本不补造记录，重复执行不重复更新。
4. 清除旧构建资源后打包新后端（`backend` 中运行 `.\mvnw.cmd clean package -DskipTests`），避免旧英文文件与新中文文件同时出现在
   classpath。启动时核对 Flyway validate 通过；新旧代码与历史元数据必须成套切换，应用回退前也须恢复对应历史元数据。

不要关闭 Flyway 校验，也不要用无条件 `repair` 掩盖真正的 SQL 内容变化。本脚本只用于本次已核对校验和的重命名，后续业务结构变更仍新增版本迁移。

本轮已核对全部十个 SQL 的内容及 Flyway 校验和与 HEAD 一致（忽略 Git 工作区 CRLF/LF 差异），同步脚本中的校验和也全部一致；文档链接与
`git diff --check` 通过，Java 25 下 `clean package -DskipTests` 成功，无构建错误或警告。本机 Docker 未运行，未执行本地测试或本地数据库迁移验证。

### 云端同步结果（2026-10-29）

用户提供数据库连接信息后，通过 SSL 连接 Supabase PostgreSQL 17.11，确认目标为 `ji.flyway_schema_history`，数据库编码
UTF8。同步前在表锁保护下备份完整历史记录，并生成元数据还原 SQL；备份保存在仓库外本地目录，不含数据库密码，不纳入版本控制。

已提交 V1–V10 共十条记录的中文描述与脚本名更新，逐字段核对确认版本、SQL 校验和、安装顺序、执行人、执行时间、耗时和成功状态均保持不变，Flyway
自动生成的 schema 创建记录也未修改；未执行业务迁移或修改业务表数据。

独立数据库连接上的 Flyway 校验通过。验证期间工作区另有尚未应用的 V11，首次独立 `validate`
因待执行迁移而失败，程序随即恢复原历史元数据；随后仅在本次独立验证工具中使用 `*:pending`（保留默认 `*:future`
）忽略未应用迁移，重新同步并验证已执行迁移，最终通过。应用配置未关闭或放宽校验，V11 未在本次操作中执行。

此次没有提交、推送或重启云端后端。数据库现在使用中文元数据，下一次部署或重启必须使用本次中文文件名代码；如果需要继续使用旧英文文件名代码，先恢复相应历史元数据，不能直接重启旧版。

## 固定业务枚举数字编码（V12）

V12 将固定枚举列从文本转换为 smallint，编码见[数据库规范](../../../../../../docs/database-standards.md#固定业务枚举编码)
。保留既有历史迁移及 V7 动作目录，未知旧值使迁移失败，所有变更在事务中回滚。V12 设置锁等待 5 秒、单语句超时 30 秒；性别 NULL
和原业务约束继续保留。

部署前先通过 CI，备份目标 schema，在同一会话设置 search_path
后执行 [只读枚举巡检](../../../../../../scripts/database/check-enum-codes.sql)，所有计数必须为
0。停止所有旧版后端及清理任务，再执行迁移并启动新版；迁移后核对
Flyway、字段类型和服务启动状态。旧版无法读取新字段，不可混跑或直接回退旧二进制；失败时保持停机排查，必要时成套恢复备份与旧代码。本次仅提供迁移，不代表数据库已应用。

## 开源动作文本与语言偏好（V15–V16）

V15 增加 exercise_source、账号可选 locale、动作难度及附加肌群 / 器械编码，扩展动作翻译 locale 约束并同步旧后台中文修订。V16
从固定本地 free-exercise-db 快照导入 876 条来源记录，其中 22 条明确映射复用旧 ID，其余新增，所有旧动作保留。重复 SQL
保留个人数据及非空人工修订；应用启动仍只由 Flyway 执行一次。

后续不得重写 V16。离线工具可生成事务化独立导入
SQL，重复导入与新数据审核流程、许可、映射和内容缺口统一见[动作库](../../../../../../docs/exercises.md#标准开源文本库2026-11-02)
。生产应用前备份并核对目标 schema；本轮验证只在隔离 PostgreSQL 测试数据库执行，未修改用户本地或云端业务库。

## 清理旧动作与旧译文（V17）

按用户确认保留全站中英文，仅清理旧动作内容。固定清单匹配 V7 的 705 个
UUID：未采用来源、无收藏且原内容未修订的旧种子删除；有收藏或文本修订的旧种子归档，保留用户引用与人工内容。22 个采用来源的
UUID 保留。以字段指纹移除旧中文、主表教学及精确旧媒体关系；个人复制品、管理员自建动作、独立人工译文不删除。干净基线删除 683
条，剩余 876 条来源动作；真实统计以 NOTICE 为准。

V7 / V13 / V15 / V16 均已发布，不能为清理改写历史。新库重复导入不再继承旧译文，V16 重放仅用于历史回归，不能作为当前运维导入方式。升级前备份
schema，正常启动由 Flyway 应用 V17；应用回退不撤销数据清理，数据恢复必须使用备份。旧静态素材仍可能被个人复制品引用，不批量删除文件。

## 开源动作中文补空（V18）

V18 使用独立离线中文映射，经已有来源 ID 关联，仅填补系统动作空白中文名称 / 步骤，覆盖 876 个名称、871
份步骤。冲突时逐字段保留非空人工修订，不修改其他翻译字段、英文、主表、分类、收藏、个人动作或来源
ID。五条原始缺步骤仍为空。重复执行只统计实际新增 / 补空行，不重复创建动作。

升级前备份目标 schema，正常启动由 Flyway 一次应用；不要改写 V16 或通过来源导入器的 DO NOTHING 代替 V18。生成校验为
`node scripts/exercises/fill-translations.mjs --verify`
；验收与审校疑点见[动作库](../../../../../../docs/exercises.md#离线中文翻译交接2026-11-02)。本地隔离测试不表示用户开发库或生产已应用。

## 开源动作演示图片（V19）

V19 为固定 free-exercise-db 版本中尚无媒体的系统动作补入本地 WebP 关联，干净基线为 873 个动作、1746
张图片。任意已有媒体、个人动作、其他来源或不同 revision 均跳过，不覆盖人工维护，不改动动作、翻译、收藏及来源身份。媒体表写锁、5
秒锁等待和 60 秒语句超时保护批次；重复执行不新增重复记录。上游三个无图动作仍无媒体。

升级前备份目标 schema，确保前端新静态图片随版本部署，再由正常后端启动执行
Flyway；本次未直接应用到开发或云端业务库。图片、许可、生成方式及验证边界统一见[动作库](../../../../../../docs/exercises.md#开源动作演示图片2026-11-03)。

## 动作分库与训练（V20、V21）

V20 保留 exercise 及其附属物理表为官方库，将 CUSTOM 行及别名、肌群、器械、媒体和已有翻译移入独立 personal_exercise 系列表，保留
UUID、状态、时间、收藏及素材署名。exercise_identity 保存稳定身份，收藏改为引用身份；只读 catalog
视图合并两库，应用显式向各自物理表写入。官方 / 个人来源与归属不允许由客户端切换。

新复制品保存直接来源、官方根来源与复制时名称，旧复制品不做猜测回填。后续官方导入器先注册官方身份、拒绝个人 ID
冲突，不写个人表。V7–V19 不改写、不重放为当前同步脚本；旧清理只用于历史回归，新清理必须保护计划、训练、收藏与复制来源。

V21 增加九张训练表，持久保存模板、逐组目标 / 实际值、执行教学快照、组间休息、暂停及操作去重。每人单一活动训练由部分唯一索引保证；10
份计划、50 项动作、30 组上限在用户锁事务中检查。删除模板只将历史 plan_id 置空；实际组间休息扣除主动暂停，缺失值不按目标推算。

两次迁移均设置 5 秒锁等待和 30 秒语句超时，失败回滚；先备份目标业务 schema，再随 0.3.0 后端正常启动应用。V20
后不兼容旧版后端直接写个人动作的方式，不能仅回退旧二进制而保留新库结构；失败应修复并向前部署，恢复旧结构需使用升级前备份。测试使用独立容器，不连接实际开发 /
云端业务库；当前结果见[训练验证记录](../../../../../../docs/verification/2026-11-03-training.md)。

## AI 单次训练规划（V22）

V22 增加
ai_plan_session、ai_plan_operation，保存本人规划条件、问题、对话轮次、可编辑草稿、处理期限、版本与去重信息。部分唯一索引限制每人一个未完成规划；操作通过会话与用户的复合外键限制归属。状态固定编码为会话
ACTIVE=0 / SAVED=1 / DISCARDED=2，操作 PROCESSING=0 / SUCCEEDED=1 / FAILED=2。

确认保存后关联 training_plan，删除训练模板只置空 saved_plan_id，不删除规划数据或重建模板。会话按最后更新时间保留 90
天，分批删除并级联其操作；训练计划独立保留。模型网络请求不持有事务，最终计划与会话关联在同一事务提交。

V1–V21 不变。备份并核对目标 schema 后，由新版后端正常启动执行 V22；设置 5 秒锁等待、30
秒语句超时，失败整体回滚。本轮未连接或迁移实际业务库，隔离升级回归与验收边界见[AI 规划记录](../../../../../../docs/verification/2026-11-04-ai-training-planning.md)。

## 个人训练资料（V23）

V23 在 user_profile 增加 training_goal（可空文本，1–200 字）、training_experience（可空 smallint，BEGINNER=0 / SOME=1 /
REGULAR=2）、training_location（可空文本，1–200 字）及 training_limitations（可空文本，1–500 字）。文本用具名 CHECK 拒绝空白，缺失为
NULL，不预填“无伤病”或具体场景；不更改既有资料、账号和训练记录，不增加无查询需求的索引。

保留 V1–V22 原样，先备份并确认目标 schema，再由新版后端正常启动应用；设置 5 秒锁等待、30 秒语句超时，失败回滚。本轮未应用到实际业务库；新增隔离回归覆盖
V22→V23、重复启动、旧资料保留、空字段与约束，尚未运行。业务规则见[个人训练资料](../../../../../../docs/account-membership.md#个人训练资料2026-11-04)。

## Agent 工具与授权（V25）

V25 在 V24 任务体系上增量增加默认 /
对话信任等级、工具调用及运行进度，不改写旧任务和成果。编码、复合归属约束及数据保留见[数据库规范](../../../../../../docs/database-standards.md#agent-工具记录v25)
，业务授权见[AI 接入](../../../../../../docs/ai.md#小迹-agent-与工具授权2026-11-05)。新代码启动时由 Flyway 应用；迁移前备份目标业务
schema。旧 HTTP 兼容入口保留，但旧应用版本不能解释新增 Agent 类型和工具状态，回退须先停止 Agent 写入并核对兼容性，不能假定数据库随代码回滚。

## 公开资料与检索配额（V27）

V27 增加公开来源缓存、用户/平台日计数及操作内搜索/文档/耗时计数，旧行默认0。沿用5秒锁等待、30秒语句超时，不修改历史业务结构或引用快照。缓存仅公开资料、默认7天，用户与平台日限额在后端短事务占用；新库及V26升级约束由
DatabaseIntegrityTests 和 ResearchIntegrationTests
覆盖。配置及交付边界见[AI 接入](../../../../../../docs/ai.md#按需查阅与来源快照)。

## AI 连接用量与额度（V31）

V31 增加 ai_connection_usage，按用户、自然日、来源、连接标识、模型和请求类型聚合调用次数、成功 / 失败、已知 Token 与未知 Token
次数。连接标识为 UUID、builtin 或 unsaved；删除连接只标记快照，不删除历史。沿用 5 秒锁等待、30 秒语句超时和 90 天分批清理，不修改
ai_daily_usage 或既有接口。结构与接口见[数据库规范](../../../../../../docs/database-standards.md#ai-连接用量与额度v31)
和[AI 接入](../../../../../../docs/ai.md#用量与额度2026-11-12)。

## AI 回复评价（V34）

V34 增加回复评价字段，不修改历史内容；默认值、约束和接口见[AI 接入](../../../../../../docs/ai.md#回复时间复制与评价2026-11-14)。迁移由后端启动时的 Flyway 应用；回退代码不删除已保存的评价。

## 饮食目标与记录（V38）

V38 增加营养目标、常吃模板与明细、餐食与明细、饮食操作去重六张表。固定枚举使用 smallint 并具名 CHECK；模板与餐食明细位置唯一，食材最多 30 项；餐食引用模板或训练场次，来源删除后置空，明细随模板或餐食级联删除。沿用 5 秒锁等待、30 秒语句超时，不修改既有动作、训练或 AI 结构。

迁移由后端启动时的 Flyway 应用；升级前备份目标 schema。业务规则、油量换算、训练日加成与 AI 识图边界见[饮食模块](../../../../../../docs/nutrition.md)，字段与索引见[数据库规范](../../../../../../docs/database-standards.md#饮食目标与记录v38)。本轮未连接实际业务库，隔离升级回归见 DatabaseIntegrityTests 的 V38 用例。

## 体重记录与趋势（V39）

V39 增加 `body_weight_entry` 一张表：每人每天一条体重，`(user_id, entry_date)` 具名唯一约束兼作查询索引；体重 20–500 kg（一位小数）、日期不早于 2000-01-01、备注可空且非空时 1–200 字、版本从 1 起，外键 `on delete restrict` 阻止账号删除。沿用 5 秒锁等待、30 秒语句超时，不修改既有饮食、训练或 AI 结构。

迁移由后端启动时的 Flyway 应用；升级前备份目标 schema。EMA 趋势、自适应 TDEE 与资料体重同步规则见[饮食模块](../../../../../../docs/nutrition.md#体重记录与自适应-tdeeem3)，字段与约束见[数据库规范](../../../../../../docs/database-standards.md#体重记录v39)。隔离升级回归见 DatabaseIntegrityTests 的 V39 用例；本轮未连接实际业务库。

## 周训练计划排期（V40）

V40 增加 `training_weekly_schedule` 与 `training_weekly_schedule_day` 两张表：`training_weekly_schedule` 为每人至多一份周课表（`user_id` 唯一，外键 `on delete restrict`），`training_weekly_schedule_day` 存周一至周日（`day_of_week 1..7`）的 `day_type`（`TRAINING=0`、`REST=1`）与可空 `plan_id`（引用 `training_plan(id) on delete set null`）。`REST` 强制清空 `plan_id` 与 `label`，`TRAINING` 允许因模板删除置空后待指派；沿用 5 秒锁等待与 30 秒语句超时，不修改既有历史记录或计划结构。

迁移由后端启动时 Flyway 执行，升级前备份目标 schema。隔离升级与约束回归见 `DatabaseIntegrityTests` 与 `EnumMigrationTests` 的 V40 用例，字段细节见[数据库规范](../../../../../../docs/database-standards.md#周训练计划排期v40)。

## 双层 AI 路由与轻量体验计数（V41）

V41 在 `ai_official_channel`、`ai_official_selection`、`ai_connection`、`ai_selection` 增量增加双层模型/渠道字段（`role` / `fast_model` / `fast_channel_id`），并在 `ai_daily_usage` 增加 `fast_calls`（`>= 0`）统计 Free 用户每日 `FAST_STRUCTURED` 免费体验次数（默认 3 次/日）。沿用 5 秒锁等待、30 秒语句超时，不修改历史用量或积分流水；业务规则见[AI 接入](../../../../../../docs/ai.md)。

## 身体指标扩展与每周代谢校准报告（V42）

V42 将 `body_weight_entry.weight_kg` 调整为可空，并增量增加 `body_fat_pct` 及 5 项围度字段（`chest_cm`、`waist_cm`、`hip_cm`、`arm_cm`、`thigh_cm`）与至少一项非空约束；新增 `nutrition_weekly_report` 表（按 `(user_id, week_start_date)` 唯一，状态 `READY=0 / INSUFFICIENT_DATA=1`），在每周一按需懒生成本周真实消耗与推荐目标。沿用 5 秒锁等待、30 秒语句超时；业务规则见[饮食模块](../../../../../../docs/nutrition.md)。

## 训练小周期与周度负荷建议（V43）

V43 新增 `training_mesocycle`（4–8 周、`ACTIVE=0 / COMPLETED=1 / ARCHIVED=2`，每人至多一个活动周期的部分唯一索引）、`training_mesocycle_week`（`ACCUMULATION=0 / INTENSIFICATION=1 / DELOAD=2`、目标 RIR、容量与强度倍率）及 `training_weekly_progression`（`PENDING=0 / APPLIED=1 / DISMISSED=2`，`suggestions_json` 校验为 JSON 数组），均设 5 秒锁等待与 30 秒语句超时；业务规则见[训练模块](../../../../../../docs/training.md)。

## 移除 AI 独立轻量渠道选择（V45）

V45 从 `ai_official_selection` 删除 `fast_channel_id` 及其外键/配置约束，并从 `ai_selection` 删除 `fast_source`、`fast_connection_id` 及其约束，使 `FAST_STRUCTURED` 轻量请求统一跟随主渠道；`ai_daily_usage.fast_attempts` 与 `ai_connection_usage.request_kind`（含 `4`）保持不变。均设 5 秒锁等待与 30 秒语句超时；业务规则见[AI 接入](../../../../../../docs/ai.md)。

## 四档会员与积分批次账本（V46）

V46 将 `membership_subscription_tier_code_check` 放宽为 `tier >= 1 AND tier <= 3`（纳入 `DIRECT=3` 永久直连方案），并新增 `ai_point_grant` 表承担 Free / Go / Plus 的 FEFO 积分批次账本（`FREE_WELCOME=0`、`SUBSCRIPTION_MONTHLY=1`、`DAILY_BONUS=2`）；`ai_daily_usage` 原有字段保持不变以兼容滚动发布与日统计。设 5 秒锁等待与 30 秒语句超时；表结构见[数据库规范](../../../../../../docs/database-standards.md#四档会员与积分批次账本v46)，业务规则见[AI 接入](../../../../../../docs/ai.md#会员-ai-权益双层路由与-fefo-双池积分2026-11-28-更新)。

## 训练提示音偏好（V47）

V47 新增 `training_preference` 表，按账号保存训练提示音默认开关（`true`）、音效预设（`CHIME=0 / BEEP=1 / BELL=2 / SOFT=3`）、音量（`10..100`，默认 `75`）、节点提醒开关、震动开关与乐观版本（`>= 1`），外键使用 `ON DELETE RESTRICT`，设 5 秒锁等待与 30 秒语句超时；业务规则见[训练模块](../../../../../../docs/training.md)。

## 会员兑换码（V51）

V51 新增 `membership_redemption_code` 表，按 SHA-256 摘要（`code_hash` 唯一）与 `XXXX-****-****-XXXX` 脱敏摘要保存自助会员兑换码，固定编码 `tier` `1..3`（Go / Plus / Direct）与 `status`（`ACTIVE=0 / REDEEMED=1 / REVOKED=2`），`created_by` / `redeemed_by` 使用 `ON DELETE SET NULL` 以兼容自助账号注销，设 5 秒锁等待与 30 秒语句超时；表约束见[数据库规范](../../../../../../docs/database-standards.md#会员兑换码v51)，业务规则见[账号与会员](../../../../../../docs/account-membership.md#会员兑换码自助开通与管理v512026-12-11)。

## 训练一键记录标记（V52）

V52 为 `workout` 表增量增加 `quick_logged boolean not null default false`，标识记录是否由训练计划按设定一键生成（`false` 表示普通计时训练与历史存量行）。设 5 秒锁等待与 30 秒语句超时；业务规则见[训练模块](../../../../../../docs/training.md)。

## 积分兑换码与永久加油包批次（V54）

V54 放宽 `ai_point_grant_type_check` 至 `0..3`（纳入 `TOPUP_PACK=3` 永久积分加油包批次），并新增 `ai_point_redemption_code` 表保存直购积分加油包兑换码（SHA-256 摘要 `code_hash` 唯一、`code_mask` 掩码、`points` 范围 `100..1,000,000`、`status` `0..2`，`created_by` / `redeemed_by` 使用 `ON DELETE SET NULL` 兼容账号自助注销）。设 5 秒锁等待与 30 秒语句超时；业务规则见[AI 接入](../../../../../../docs/ai.md)。

## 兑换码明文二次查看（V55）

V55 为 `membership_redemption_code` 与 `ai_point_redemption_code` 新增可空 `code_plain` 列（具名 CHECK 约束 `code_plain IS NULL OR char_length(trim(code_plain)) BETWEEN 16 AND 32`），保存格式化的 `XXXX-XXXX-XXXX-XXXX` 明文供管理员二次查看与复制；存量历史行保留 `NULL` 不回填。设 5 秒锁等待与 30 秒语句超时；业务规则见[账号与会员](../../../../../../docs/account-membership.md)。

## AI 渠道识图能力与对话图片附件（V56）

V56 为 `ai_connection` 与 `ai_official_channel` 新增 `vision_supported boolean not null default false` 与 `vision_checked_at timestamptz`，记录渠道保存或测试时校验的识图模态支持状态；同时新增 `ai_task_image` 表存储小迹自由对话用户上传的图片附件（每条消息 0–3 号位最多 4 张，限 JPEG/PNG/WebP 且单张不超过 2 MiB，通过 `(task_id, user_id)` 与 `entry_id` 级联删除）。设 5 秒锁等待与 30 秒语句超时；业务规则见[AI 接入](../../../../../../docs/ai.md)。
