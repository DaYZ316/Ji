# 动作库

2026-10-29 国际化阶段进度：页面界面文案及固定标签支持中英文；V13 增加系统动作及素材翻译表，从数据库现有值迁入中文与已有英文名称，英文教学内容仍为空。应用尚未读写翻译表，完整双语内容与维护流程尚待实现。当前发布校验仍是原规则。

本模块为后续训练计划、按组记录与历史统计提供稳定动作 ID。本期实现动作查询与个人管理，不保存实际训练数据。实现与验收状态见[本轮记录](verification/2026-10-27-exercises.md)。

## 使用与权限

- 登录后进入 `/exercises`，可以搜索、按主要肌群 / 器械 / 类别 / 记录类型组合筛选，查看全部、收藏或个人动作。默认每页 30 条，URL 保存查询条件与分页。
- 详情为 `/exercises/:id`，返回时保留原列表条件；可收藏、取消收藏或复制为个人动作。
- 自建动作仅本人可读写，支持编辑、归档、恢复。归档不删除收藏，默认列表及收藏视图排除归档动作；本人仍可访问详情。
- 管理员进入 `/admin/exercises`，维护系统动作草稿、内容、署名与发布状态。系统动作下架后普通用户不可访问，重新发布恢复原收藏关系。
- 普通用户不能修改系统动作，也不能读写或收藏他人的个人动作，统一返回 404。后台接口由服务端管理员权限保护；前端角色展示不代替授权。
- 本期向所有登录用户开放，没有会员门槛、个人分组或用户素材上传。

## 数据与内容来源

初始版本包含 **705 个动作、49 种动作模式**：力量 597、有氧 14、热身 25、活动度 29、拉伸 40。共 312 条与 wger 候选记录建立来源对应，其余独立整理。中文说明以动作模式为基础，按器械、角度、单侧形式及特定动作补充步骤；不代表已获专业教练逐条审核。

完整数量、主要肌群及器械分布、100 个核心动作的演示缺口由[覆盖清单](../scripts/exercises/coverage.json)维护。本次不是经验覆盖率调查，不宣称覆盖某个百分比。

内容源包括[逐条动作目录](../scripts/exercises/definitions.mjs)、[特定动作说明](../scripts/exercises/technique.mjs)和[wger 对应及授权快照](../scripts/exercises/sources.json)。使用 wger 提供的动作名称与来源元数据，没有运行时第三方 API 请求；不直接复制训记内容，也不使用 free-exercise-db 配图。

### 英文名称与教学内容审校

2026-10-29 用户要求动作库英文翻译以资料核对，尤其是动作名称和教学内容；不能将英文名称非空、机器翻译或资源键完整等同于翻译正确。按动作逐条对照器械、姿势、动作轨迹、角度、单侧形式与安全提示，优先核查训练机构的动作示范和可追溯的原始资料；有歧义时保留待审校状态，不能虚构动作细节。外部资料仅作为核对依据，使用其文字或图片须单独确认许可与署名。

初步资料：[ACE 的上斜推胸](https://www.acefitness.org/resources/everyone/exercise-library/25/incline-chest-press/)明确使用上斜凳和哑铃；其动作库列出 Barbell、Dumbbells、Resistance Bands/Cables、Stability Ball、Medicine Ball 等器械术语。这可用于核对相关术语和姿势，不代表已逐条核验本库 705 个动作。当前“器械辅助引体向上”的英文 `Pull Ups on Machine` 未体现辅助，需在后续动作英文审校中核对修订；`PARALLETTES` 在现有目录同时用于支架俯卧撑与双杠动作，不能简单将器械名称当作两个动作的精确同义词。

现有目录以初始英文名称派生动作 UUID，V7 也固化了英文名称。修订时先建立与既有 UUID 的稳定映射，再通过新增迁移处理存量数据和管理员修订冲突；禁止直接改写已执行的 V7，或只改初始英文名称导致 UUID 改变。逐条审校、翻译和迁移均尚未完成。

### 演示素材与署名

- 当前发布 130 张 WebP，覆盖 87 个动作，其中核心清单 33 / 100 已配图；其余明确显示“演示素材待补充”。素材总量约 2.53 MB（十进制），最大边 640 像素，按需加载。
- 逐文件记录来源 URL、作者、许可名称 / URL、转换修改说明，详情页显示署名；可独立查看[素材署名清单](../frontend/public/exercise-media/ATTRIBUTION.json)。
- 沿用上游逐文件声明的 CC BY / CC BY-SA 许可；素材转换保留动作画面，线稿透明背景合成白底以支持深浅主题。派生素材继续遵守其原有许可。独立编写的动作文本采用 CC BY 4.0，引用 wger 的条目保留对应来源许可及修改说明。
- 不导入缺少署名或标为 AI 生成的图片；本轮检查后还排除了明显带第三方站点 / 版权水印、或不适合作为动作教学示意的九张候选。上游来源与许可声明随快照保存，不能把上传者声明写成独立确权结论。
- 素材只从 `/exercise-media/` 静态发布，不依赖 Render 的临时磁盘。后台只能引用后端随包白名单中的现有素材，不能填写任意外部图片地址。

## 存储与接口

`training` 模块拥有八张表：`exercise`、`exercise_alias`、`exercise_muscle`、`exercise_equipment`、`exercise_media`、`exercise_favorite`、`exercise_translation` 和 `exercise_media_translation`。翻译表目前仅由 V13 初始化，尚未接入应用读写。系统和个人动作共用稳定 UUID，所有者和来源由服务端指定；收藏使用用户 + 动作唯一约束。保存动作、关系和状态在同一事务中完成，写操作锁定用户与目标动作。

V6 新建表结构；V7 仅首次导入初始数据。Flyway 已执行的迁移不得重新生成或修改。应用启动不会重建动作库或覆盖后台修订。新增内容批次须建立后续迁移，后台日常修改不回写初始清单。

| 接口 | 说明 |
| --- | --- |
| `GET /api/v1/exercises` | query、view（ALL / FAVORITES / MINE）、archived（仅 MINE）、muscle、equipment、category、recordType、page、size |
| `GET /api/v1/exercises/metadata` | 固定肌群、器械、类别、记录类型的代码与请求语言标签 |
| `GET /api/v1/exercises/{id}` | 当前用户可访问的详情、署名及收藏状态 |
| `POST /api/v1/exercises`、`PUT /api/v1/exercises/{id}` | 创建 / 编辑本人动作；创建时可指定 copiedFromId，来源及演示署名由服务端继承 |
| `PUT /api/v1/exercises/{id}/status` | 本人动作 ACTIVE / ARCHIVED |
| `PUT` / `DELETE /api/v1/exercises/{id}/favorite` | 幂等收藏 / 取消收藏 |
| `GET` / `POST /api/v1/admin/exercises` | 系统动作列表 / 创建草稿 |
| `GET` / `PUT /api/v1/admin/exercises/{id}` | 系统详情 / 内容及素材修订 |
| `PUT /api/v1/admin/exercises/{id}/status` | DRAFT / ACTIVE / ARCHIVED；发布检查英文名、说明、要点、常见错误及来源署名 |

HTTP 页码从 0 起，size 为 1–100，默认 30。搜索先规范大小写、转义 LIKE 特殊字符，再参数绑定；中文和英文名称精确匹配优先，其次名称包含匹配，最后别名。相同优先级按规范名称及 ID 稳定排序。肌群筛选针对主要肌群。

现有 705 条目录采用数据库过滤、服务端内存相关度排序和分页，仅批量加载当前页关系与素材，不逐条查询。该选择用于当前小型目录，不为后续大规模数据预建搜索引擎。管理员列表只查询系统动作。

错误沿用 ProblemDetail；写入沿用 CSRF 与现有会话机制。复制后的个人文本继续保留来源署名，用户不能借客户端 ownerId / origin 改变所有权。记录类型只描述未来输入：重量次数、自重次数、辅助重量次数、时长、重量时长、距离时长。

## 内容整理与检查工具

初次整理阶段使用以下工具；其中联网准备命令只接受显式来源快照，不纳入 CI 或应用运行。不要对已经执行的 V7 重新生成 SQL。

~~~powershell
node scripts/exercises/prepare-sources.mjs <wger快照.json> <授权字典.json> <临时图片目录>
python scripts/exercises/convert-media.py <临时图片目录>
node scripts/exercises/catalog.mjs --write
node scripts/exercises/catalog.mjs --verify
~~~

`--verify` 检查必需内容、去重、署名、素材存在及迁移与初始清单一致，输出覆盖情况。素材哈希及尺寸见[媒体清单](../scripts/exercises/media.json)。新图片发布时同步前端静态资源、素材署名与后端白名单，不能只向数据库添加不存在的路径。

针对性回归已纳入 CI：前端 `pnpm test:exercises` 覆盖内容、API 序列化、请求取消、重复提交与卸载；后端 `ExerciseLibraryTests` 覆盖真实 Cookie 路径的 CSRF、账号隔离、管理员发布、收藏与迁移保留。具体执行边界见[测试说明](testing.md)。
