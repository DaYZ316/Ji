# 动作库

## 前端浏览与管理布局（2026-11-01）

动作浏览区使用独立纯色面板、紧凑搜索与筛选，视图切换、管理状态及编辑分区采用共享 SegmentedControl，样式与滑块过渡参照个人主页 / 设置切换。选中动作使用柔和品牌底色，与中性悬停区分；收藏操作保留在详情与预览中，列表暂不提供收藏按钮（2026-11-03 用户要求先放一放）。教学预览突出名称、演示与双列基本信息，空素材区域缩小，手机沿用单栏入口。下拉使用共享 SearchSelect，按[组件规范](ui-components.md#可搜索下拉选择2026-11-01)选择性开启输入匹配，少量选项保留普通下拉，内部列表沿用全局细线滚动条。

2026-11-02 用户撤回隐藏筛选的调整，保留原有筛选、归档和清空入口。搜索框与搜索按钮改为底边对齐，按钮最小高度使用 `control-height`，避免浮动标签容器的顶部留白使按钮位置偏高。本轮未运行构建、测试或浏览器验收。

用户端未选中动作时采用通栏列表，桌面选中后与教学预览并排，手机进入独立详情。URL 保留搜索、筛选、分页及 selected；列表独立滚动位置在当前页面会话内恢复。肌群、器械、类别与记录类型四项筛选直接展示。详情与预览收藏成功后重新读取数据，收藏视图同步移除已取消的动作。

用户端动作列表按列宽自适应，仅保留纵向滚动；横向溢出裁切，不显示横向滚动条，避免行入场和翻页位移期间出现底部横条（2026-11-03 用户要求）。本次仅检查代码差异，未运行构建或浏览器验收。

2026-11-03 item 排版优化：以 Claude `frontend-design` skill 为设计依据，延续 Ji 的语义色、MiSans / Manrope 与细线分隔。按用户后续纠正，item 仅显示接口按当前语言返回的名称，不再同时附带另一语言名称；电脑端条目保持单行，名称与个人 / 归档标记同行，主要肌群、器械、动作类别、记录类型作为常用参考词条，按共享列轨道与 subgrid 对齐，条目最小高度 64px。类别标签按用户最新要求使用主题反色：button-background 底色与 button-foreground 字色，文字按用户要求使用 weight-semibold（600），浅色深底浅字、深色浅底深字，兼容手机；词条均使用现有接口与本地化元数据，不虚构难度或训练参数；列表收藏按钮暂移除，空间用于参考信息。预览展开后的窄列表仍保持单行，容器内容宽度不超过 760px 时收紧间距。手机端（不超过 767px）隐藏表头，名称一行、四项参考词条并列一行，最小高度 76px；有缩略图时跨两行呈现。长名称和属性使用单行省略，完整内容保留在详情与预览中；字段标签对读屏保留，不再单独占一行。选中项仅保留整行底色与键盘焦点，不再显示左侧粗线。表头、行背景、分隔线和分页边线铺满外框，移除容器水平留白与预留滚动条空槽，文字和分页控件仍保留内边距，外框圆角统一裁切。仅完成代码审阅、格式整理与差异检查，未运行构建、测试或浏览器验收，明暗主题及真实页面效果由用户本地体验确认。

2026-11-03 翻页动画与加载骨架：同一组条件下翻页时，上一页结果保留到退场结束，按 18ms 一拍逆着翻页方向滑出 16px 并淡出（下一页向左、上一页向右，motion-move），新页从翻页方向的对侧滑入；搜索、筛选、视图与语言变化仍沿用自左侧分道入场，旧结果只淡出。数据先于退场到达时直接播放新页入场；退场期间旧行设为 inert，不响应点击。翻页期间结果总数与分页栏保持显示并沿用上一页的总页数，避免点击后按钮卸载丢失焦点和高度跳动；条件变化仍等待新总数。列表滚动位置在退场结束或新数据到达后再按目标页恢复。列表骨架按真实列轨道排布缩略图、名称、肌群、器械、类别胶囊与记录类型，名称和词条宽度按行错落，手机同步两行重排；行数取目标页的预计条数，延迟 120ms 后随行拍淡入，流光逐行延后 80ms 形成自上而下的波纹。详情页与桌面预览骨架复用真实布局类名，包含标题、标记、操作按钮、基础信息 6 行、4:3 素材与步骤行，并补齐行高使占位与文字等高；管理员详情加载时同时保留管理导航，返回链接位于详情容器内以沿用悬停样式；预览入场动画只播放于真实内容。减少动态时取消退场、入场与骨架淡入，直接切换。仅运行 Prettier、Stylelint、ESLint、TypeScript 类型检查与 `git diff --check`（ExercisesPage 仍有 HEAD 已存在的 9 条 react-hooks/refs 报错，本次未新增），未构建、测试或浏览器验收，效果待用户本地体验。

动作条目悬停不显示文字下划线（2026-11-03 用户纠正），由整行背景提供反馈，键盘焦点轮廓继续保留；局部显式覆盖全局 `a:hover`，避免链接默认样式影响整行文字。

2026-11-03 详情布局优化：独立详情在桌面使用左侧演示与教学、右侧训练信息的两栏布局，基础信息侧栏在滚动时保持可见；不超过 959px 时改为信息在前、教学在后的单栏。列表内预览使用同一详情组件的紧凑布局，基础信息直接显示为双列，不再默认折叠；名称只显示当前语言，来源与真实状态以轻量标记呈现，收藏、复制和编辑入口集中在标题旁或下方。没有演示时只保留一条提示，不再展示重复名称的大块占位；步骤使用有序列表，要点和常见错误使用无序列表，来源署名保留在页末及对应图片下。详情使用独立 CSS Module，避免影响动作编辑页；颜色、字体与过渡沿用主题变量，按钮同时处理悬停进入、离开与减少动态。仅整理格式并检查差异，未运行构建、测试或浏览器验收，实际布局与交互待用户本地体验。

预览滚动与工具栏（2026-11-03 截图纠正）：卡片外层保留圆角并裁切溢出，工具栏固定在滚动区外；正文由内缩 8px 的独立容器滚动，避免原生滚动条伸到卡片圆角外。按用户后续纠正，左侧恢复“打开独立详情 ↗”文字入口，右侧保留带全局 Tooltip 的 44px 关闭按钮，完整详情路由与返回条件不变。文字入口悬停或键盘聚焦时不加下划线，按用户要求改为 14px 短 SVG 箭头，向上移出、第二枚从下方补入，离开时反向衔接；使用系统 motion-move / ease-out，减少动态时取消过渡。仅整理格式并检查差异，未运行浏览器验收。

预览布局过渡（2026-11-03）：列表与详情使用相同结构的双列网格，在右列 0fr / 1fr 和列间距之间按 motion-resize 平滑展开、收起；卡片同步淡入、淡出和轻微横向位移。按后续截图修复，展开高度固定为 min(78dvh, 100dvh - space-12)，正文在卡片内部滚动；不再依赖异步正文高度测量，避免测量为零时只剩工具栏和极窄正文。每次选中或切换动作都将正文滚动复位至顶部，加载完成不继承旧动作的中间位置。关闭立即设置 inert / aria-hidden，保留原内容至退出过渡结束后卸载；重新打开会取消原关闭定时器，清理回调检查最新选择，避免快速反向操作移除新内容。减少动态或切到手机布局时立即结束等待；卸载清理偏好监听和定时器。仅整理格式并检查差异，未运行构建、测试或浏览器验收。

管理员列表使用独立页面组件与响应式表格，通过管理导航进入用户管理、动作管理和数据库迁移。详情顶部提供状态操作，发布缺项可跳转至编辑字段。编辑分区保留草稿与原生字段校验，肌群和器械使用复选项；保存与发布仍为独立操作。页面实现尚待用户体验验收，本轮未执行构建、测试或浏览器验收。

2026-11-02：应用已接入动作翻译表的批量读取和管理员双语编辑；动作文本翻译缺口与开源数据导入规则见下文。保留现有布局与控件。

本模块为后续训练计划、按组记录与历史统计提供稳定动作 ID。本期实现动作查询与个人管理，不保存实际训练数据。实现与验收状态见[本轮记录](verification/2026-10-27-exercises.md)。

## 使用与权限

- 登录后进入 `/exercises`，可以搜索、按主要肌群 / 器械 / 类别 / 记录类型组合筛选，查看全部、收藏或个人动作。每页 10 条，URL 保存查询条件与分页。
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

`training` 模块拥有九张表：`exercise`、`exercise_alias`、`exercise_muscle`、`exercise_equipment`、`exercise_media`、`exercise_favorite`、`exercise_translation`、`exercise_media_translation` 和 `exercise_source`。动作翻译由应用读取和后台维护；素材翻译表暂未接入，既有素材署名保留原文。系统和个人动作共用稳定 UUID，所有者和来源由服务端指定；收藏使用用户 + 动作唯一约束。保存动作、关系和状态在同一事务中完成，写操作锁定用户与目标动作。

V6 新建表结构；V7 仅首次导入初始数据。Flyway 已执行的迁移不得重新生成或修改。应用启动不会重建动作库或覆盖后台修订。新增内容批次须建立后续迁移，后台日常修改不回写初始清单。

| 接口 | 说明 |
| --- | --- |
| `GET /api/v1/exercises` | query、view（ALL / FAVORITES / MINE）、archived（仅 MINE）、muscle、equipment、category、recordType、page、size |
| `GET /api/v1/exercises/metadata` | 固定肌群、器械、类别、记录类型、难度的代码与请求语言标签 |
| `GET /api/v1/exercises/{id}` | 当前用户可访问的详情、署名及收藏状态 |
| `POST /api/v1/exercises`、`PUT /api/v1/exercises/{id}` | 创建 / 编辑本人动作；创建时可指定 copiedFromId，来源及演示署名由服务端继承 |
| `PUT /api/v1/exercises/{id}/status` | 本人动作 ACTIVE / ARCHIVED |
| `PUT` / `DELETE /api/v1/exercises/{id}/favorite` | 幂等收藏 / 取消收藏 |
| `GET` / `POST /api/v1/admin/exercises` | 系统动作列表 / 创建草稿 |
| `GET` / `PUT /api/v1/admin/exercises/{id}` | 系统详情 / 内容及素材修订 |
| `PUT /api/v1/admin/exercises/{id}/status` | DRAFT / ACTIVE / ARCHIVED；自建系统草稿发布检查保持不变；已导入动作允许上游缺失教学字段 |

HTTP 页码从 0 起，size 为 1–100，默认 10；用户端与管理员动作列表均请求每页 10 条。搜索先规范大小写、转义 LIKE 特殊字符，再参数绑定；中文和英文名称精确匹配优先，其次名称包含匹配，最后别名。相同优先级按规范名称及 ID 稳定排序。肌群筛选针对主要肌群。

列表在数据库过滤、按相关度排序和分页，显式执行 count 查询；只批量加载当前页关系、翻译、来源及素材，不逐条查询。名称、翻译名称和别名均参与后端查询，结果按当前语言显示；管理员列表只查询系统动作。包含搜索仍使用 LIKE，后续扩大规模应通过 EXPLAIN 决定是否增加 pg_trgm，未引入搜索引擎。

错误沿用 ProblemDetail；写入沿用 CSRF 与现有会话机制。复制后的个人文本继续保留来源署名，用户不能借客户端 ownerId / origin 改变所有权。记录类型只描述未来输入：重量次数、自重次数、辅助重量次数、时长、重量时长、距离时长。

## 内容整理与检查工具

初次整理阶段使用以下工具；其中联网准备命令只接受显式来源快照，不纳入 CI 或应用运行。不要对已经执行的 V7 重新生成 SQL。

~~~powershell
node scripts/exercises/prepare-sources.mjs <wger快照.json> <授权字典.json> <临时图片目录>
python scripts/exercises/convert-media.py <临时图片目录>
node scripts/exercises/catalog.mjs --verify
~~~

旧目录只用于 V7 历史复现与 V17 精确清理清单，不再参与新动作导入；`--write` 已禁用。`--verify` 检查历史内容、去重、署名、素材存在及迁移与初始清单一致。素材哈希及尺寸见[媒体清单](../scripts/exercises/media.json)。已有个人复制品可能引用相同静态文件，因此不批量删除素材文件或白名单。

针对性回归已纳入 CI：前端 `pnpm test:exercises` 覆盖内容、API 序列化、请求取消、重复提交与卸载；后端 `ExerciseLibraryTests` 覆盖真实 Cookie 路径的 CSRF、账号隔离、管理员发布、收藏与迁移保留。具体执行边界见[测试说明](testing.md)。

## 标准开源文本库（2026-11-02）

主数据源为 [free-exercise-db](https://github.com/yuhonas/free-exercise-db)，固定提交 `f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5`。README 声明 Public Domain，仓库 LICENSE.md 为 Unlicense；本地保留[许可证](../scripts/exercises/free-exercise-db.LICENSE)及去除 images 字段的[文本快照](../scripts/exercises/free-exercise-db.json)。V16 仅导入 JSON 文本，图片由后续 V19 单独补入（见下文），不在生产运行时请求 GitHub。既有 wger 素材继续遵循逐文件许可，不能用本次 Unlicense 替代原署名。

876 条来源记录中，22 条通过[显式映射](../scripts/exercises/free-exercise-mapping.json)复用旧 UUID，854 条生成来源命名空间下的确定 UUID。V16 曾保留 683 条未匹配旧动作，合计 1559 条；[原迁移报告](../scripts/exercises/free-exercise-report.json)保留该阶段的历史证据。用户随后明确要求“只清理旧动作及其旧翻译、旧内容回退，保留全站中英文”，现在由 V17 清理：未引用且未修订的旧种子实际删除；被收藏或修订的旧种子归档，保留 ID / 收藏及人工内容，不进入有效动作库。干净基线最终为 876 条。新导入工具只读取独立身份映射，不再读取旧目录教学或继承旧中文。旧名称被改动且尚无来源关联时放弃复用，不模糊匹配；已有来源关联始终优先，实际删除 / 归档数以迁移 NOTICE 为准。

`exercise_source` 以 `(source, source_id)` 唯一标识来源，`exercise_id` 唯一且外键阻止误删，另存固定 revision、难度与原始文本 payload。原始英文名始终保留在 payload；展示翻译不改变动作 ID。原表的 SYSTEM/CUSTOM 表示所有权，不与外部来源混用。肌群和器械沿用语言无关枚举与关系表，来源更细分类保存在 payload：背部子类收敛 BACK，斜方肌收敛 SHOULDERS，新增 NECK、EZ_BAR、OTHER、UNKNOWN；77 条器械缺省使用 UNKNOWN，不猜成自重。powerlifting、strongman、olympic weightlifting、plyometrics 收敛 STRENGTH，来源分类仍可追溯。

V15 建立来源、语言偏好与新增枚举约束；V16 首次导入；V17 使用固定 705 个旧种子 UUID，排除个人动作和其他来源，不能按 SYSTEM 来源全表删除。删除前保护收藏及文本修订，字段指纹匹配才移除旧译文与旧教学；人工新译文保留。22 个采用来源的旧 ID 保持稳定，原中文名 / 英文名及已审核别名继续用于搜索，展示采用来源英文或独立新译文。精确移除旧种子媒体关系，不动个人复制品的独立媒体记录。重复导入不新增重复动作，不重新继承旧译文；新关系只在创建时写入。历史 SQL 不可重写。

~~~sh
node scripts/exercises/import-free-exercise-db.mjs --verify
node scripts/exercises/cleanup-legacy.mjs --verify
node --test scripts/exercises/import-free-exercise-db.test.mjs
node scripts/exercises/import-free-exercise-db.mjs --sql /tmp/ji-exercise-import.sql --report /tmp/ji-exercise-report.json
~~~

运行生成 SQL 前备份目标 schema，设置正确 search_path，使用 `psql -v ON_ERROR_STOP=1 -f /tmp/ji-exercise-import.sql`；脚本自带事务、锁等待、超时及导入统计。`--input` 接收同结构静态 JSON，`--revision` 要求 40 位提交 SHA。`--translations` 接收以 sourceId 为键、含 name/instructions/tips/mistakes 的离线中文映射；可用[空映射入口](../scripts/exercises/free-exercise-translations.json)人工维护。当前生成器以完整映射集校验完整快照，不支持任意裁剪批次。`--write-snapshot` 已禁用；`--verify` 核对已发布 V16 的固定 SHA256，不要求新版导入器复制旧译文。重复导入不覆盖人工翻译；已有文本修订使用管理员编辑页 / API。

系统动作教学集中读取当前语言译文，再回退英文，不再回退主表旧教学；名称保留非空规范名称兜底。英文缺教学时显示本地化缺省提示。V17 删除继承旧译文后中文曾全部缺失；本地 V18 以独立离线译文补空，中文名称覆盖 876 / 876，中文步骤覆盖全部 871 条有英文步骤的动作。上游另外 5 条缺步骤，中文同样保持空白（见报告）。若数据库已有独立人工译文，V17 / V18 均按字段保留。全站 i18next、中英文 UI、语言切换和账号偏好均保留，没有运行时 AI 翻译。系统后台详情返回原始兼容字段及 translations，编辑页维护中文 / 英文；个人动作保留用户原文。

详情新增 source/sourceId/difficulty/sourceCredit，可同时显示原有内容署名与导入来源；既有字段和接口路径保留。`Accept-Language` 经统一解析器决定读取语言，API 返回 Content-Language 并禁止缓存；语言切换触发动作数据重读，取消旧请求并隐藏旧语言结果。

AI 接入点为 `training.api.ExerciseCatalog`，提供分页候选、稳定 UUID 读取和唯一精确名称 / 翻译 / 别名匹配；缺失或歧义返回空，不自动创建标准动作。当前没有训练计划和训练历史表，现有持久动作引用只有收藏；V17 对收藏保护并归档旧 ID，22 个采用来源的 ID 不变。将来新增引用表时须扩展迁移保护，不能直接复用仅检查收藏的删除规则。实际测试和剩余人工工作见[本次验收记录](verification/2026-11-02-exercise-source-i18n.md)。

## 开源动作演示图片（2026-11-03）

用户要求补入同一固定版本的演示图片。上游 876 个动作中 873 个各含两张 JPG，共 1746 张；`Kettlebell_Halo`、`Kettlebell_Halo_With_Overhead_Extension`、`Kettlebell_Overhead_Triceps_Extension` 原始 `images` 为空，保留缺省提示，不以其他动作图片替代。图片已等比缩放至最长边不超过 640px 并转换为 WebP，不裁切或修改姿势，本地文件总计 51,356,576 字节（约 49 MiB）。

图片放在 `frontend/public/exercise-media/free-exercise-db/`；[图片清单](../scripts/exercises/free-exercise-media.json)记录来源 ID、原路径、原图 SHA256、输出路径、输出哈希、尺寸及字节数。[公开署名](../frontend/public/exercise-media/free-exercise-db/ATTRIBUTION.json)记录每张图的固定版本原始地址，目录内保留[Unlicense 全文](../frontend/public/exercise-media/free-exercise-db/LICENSE.txt)。这是仓库声明的来源许可记录，不能代替既有 wger 文件的独立许可。图片由前端同源静态托管，运行时不下载上游素材。

V19 通过 `(source, source_id, revision)` 查找现有系统动作，只给完全没有媒体的动作补入两张有序图片；任意已有媒体都会使该动作整组跳过，以保留后台维护内容。个人动作、其他来源、不同来源版本及无图动作不变，动作 ID、分类、翻译、收藏和来源 payload 均不修改。事务设置锁等待和语句超时，并锁定媒体表防止同时写入；重复执行不新增或覆盖媒体。V7 / V16–V18 历史迁移保持原样。

后端白名单在保留旧素材的基础上追加新路径，后台保存和个人复制沿用现有校验及继承逻辑。列表现有 `thumbnail` 自动取第一张；独立详情和预览沿用现有双图布局及逐图署名。历史导入署名中固定的“未导入媒体”说明在接口展示时改为提示查看独立媒体署名，不改写数据库原始说明或人工文本。导入文本仍保持独立快照，不为补图片重新导入文本或翻译。

离线准备与校验：先将固定提交的仓库压缩包解压至仓库外临时目录，再执行以下命令。准备脚本要求 Pillow，校验固定 `dist/exercises.json` 的 SHA256 和已有许可证；转换任一图片失败时停止，不生成缺图迁移。生成器不联网、不连接数据库，禁止用新快照覆盖已发布迁移。

~~~sh
python scripts/exercises/prepare-free-exercise-media.py /tmp/free-exercise-db-f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5
node scripts/exercises/import-free-exercise-media.mjs --verify
~~~

本轮文件哈希、WebP 解码、尺寸、来源映射、白名单及 V19 生成一致性检查通过。新增迁移保护及列表 / 详情 API 的回归断言，未运行本地测试、构建或浏览器验收；未直接修改开发或云端业务数据库。后端下次正常启动由 Flyway 应用 V19 后，现有页面即可读取媒体；云端需部署本次前后端资源后生效。

## 离线中文翻译交接（2026-11-02）

用户选择自行用豆包翻译，由项目导出清单和提示词。运行 `node scripts/exercises/export-translation-list.mjs work/exercise-translation`，按现有中文映射筛选待翻译字段，导出完整英文步骤及器械 / 肌群等辨义上下文、CSV 名称索引、最多 20 条且约 12000 字符一批的 JSON，以及[提示词](../scripts/exercises/translation-prompt.md)。输出目录必须不存在，以免覆盖用户已回传的译文；生成文件位于被 Git 忽略的 work 下。当前译文已收齐，重新导出待翻译集为空，这是预期行为。

输入使用不变的 sourceId；输出直接采用 `{sourceId: {name, instructions}}`，步骤为换行分隔的字符串；疑点单独交 review JSON，不能混入展示译文。原始五条无步骤动作保持空串，不凭名称编教程。收齐结果后先检查 ID 集合、重复键、步骤对齐、数字、术语和长度，再新增迁移补空并保护人工内容。当前导入的 `ON CONFLICT DO NOTHING` 不补已有空行，不能把拿到翻译文件当作数据库已更新，也不得重放 V16 恢复旧译文。

初次交接实际导出并校验 876 个唯一 sourceId、3736 个原始步骤和 77 批完整对齐。用户回传后用[独立验收脚本](../scripts/exercises/validate-translations.py)严格解析每个 JSON（拒绝重复键），校验唯一 ID、字段类型 / 长度、步骤对齐及 review；数值差异生成报告后逐项检查，不能把数字字符串不同自动认作错译。回传的自检脚本或摘要不能替代独立验收。

~~~sh
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s scripts/exercises -p 'test_validate_translations.py'
python3 scripts/exercises/validate-translations.py work/Ji动作库中文翻译结果-原始回传.zip --report work/translation-review.json
node scripts/exercises/fill-translations.mjs --verify
~~~

[正式中文映射](../scripts/exercises/free-exercise-translations.json)只存名称与步骤；[审校记录](../scripts/exercises/free-exercise-translation-review.json)单独保存 18 个动作的修正前后值、30 处数值差异的复核结论和 3 个上游内容疑点。对原始回传包执行 `--output` 可合并正式映射，但始终保留已有非空内容；后续人工修改直接维护正式映射或后台编辑，不能重放 V18 覆盖人工内容。译文仍属于离线模型稿，本次技术和术语验收不等于专业教练逐条审校。

V18 由[补空生成器](../scripts/exercises/fill-translations.mjs)生成，经现有 `exercise_source` 关联，只补系统动作缺失的中文名称 / 步骤。不会创建或修改动作、英文、分类、收藏、个人数据或其他翻译字段。重复执行不改变已填内容；普通来源导入器仍是 `DO NOTHING`，新库首次导入会携带中文，已有库必须正常应用 V18。V7–V17 历史 SQL 保持不变。

验收后清理临时批次目录、重复导出包、重复提示词 / 名称索引 / 全量输入及回传的临时校验脚本，仅在被忽略的 work 保留一份原始回传 ZIP。可复用导出器、提示词、英文快照、正式译文、审校记录、历史迁移及被个人动作共享的媒体均保留。实际测试及生产边界见[验收记录](verification/2026-11-02-exercise-source-i18n.md#中文译文验收与接入同日v18)。
