# 训练计划与逐组记录

2026-11-03
按用户确认方案实现。代码、迁移及回归用例已加入仓库；实际验证与部署状态见[本轮记录](verification/2026-11-03-training.md)
，不能据此宣称页面或真实训练已经验收。

## 计划

- 入口为 /training。每人最多保存 10 份单次训练模板，每份最多 50 项动作；允许同一动作重复出现。
- `/training` 默认显示「计划」，通过页首分段切换到「历史」。「我的计划」沿用服务端摘要顺序，每行显示名称与动作数，提供开始按钮和更多菜单。桌面端点计划名称显示页内预览，包括备注、动作与组数、组间休息和动作清单，可打开完整详情。手机端直接进入完整详情。编辑、复制和删除保留在更多菜单。满 10
  份时禁用新建和复制并说明原因。复制后聚焦副本，删除后优先聚焦相邻计划，删空时聚焦空状态标题。存在未结束训练时页首只显示继续入口；此时点击计划列表的开始按钮会通过全局通知提示先结束当前训练。2026-11-20 按用户要求移除页首的计划开始按钮，开始训练统一使用计划行按钮。未确认当前训练、读取失败或计划没有动作时禁用开始。点击计划列表、周计划或阅读页的「开始训练」时弹出站内确认框（`ConfirmDialog`），确认后才创建训练场次并开始计时（存在未结束训练时仍直接提示先结束当前训练）。列表内写操作互斥，仅实际操作项显示忙碌。布局见[训练页](visual-design.md#训练页2026-11-18)。
- `/training/plans/:id/read` 展示计划概览（动作数、总组数与热身/正式分布、休息合计、目标肌群及组数汇总、所需器械与计划说明）、动作顺序、分列逐组目标（含组类型 `WARMUP / DROP / FAILURE` 与条件 `RPE`）、默认休息与单组覆盖（整份计划最后一组显式标为最后一组）、动作备注，以及保存快照中的可放大示范图片、步骤、技巧、常见错误和来源署名。支持「全部浏览（含一键展开/收起全部或单项教程）」与「逐项精读（含上下动作交接与左右方向键切换）」两种阅读模式；含教程动作的卡片默认收起教程，并在动作模块最右上角提供圆形教学图标按钮，点击后教学内容以按钮中心为圆心圆形扩散并直接覆盖当前动作模块，再次点击或按 Esc 反向收拢还原（2026-12-04）。页首与全部浏览底栏可开始或继续训练、进入编辑及返回计划列表，空计划提供直达编辑入口。旧 `/training?plan=:id` 链接转到该详情。目录按动作项 ID 定位，允许同一动作重复出现；教程字段按当前语言、英文译文、快照原文依次回退，个人动作保留原文。空目标保留缺失标记，零值与零秒覆盖正常展示。休息合计排除整份计划最后一组并精确到秒。页面构图见[计划阅读页](visual-design.md#计划阅读页2026-11-09)。
- 计划列表为空时呈现起步区，说明动作、组数与休息的用途，以「创建第一份计划」进入新建页的手动编排，并以「让小迹帮我制定」进入小迹制定引导页；隐藏页头的重复新建入口和容量计数，保留训练历史与进行中训练的继续入口。仅成功取得空列表时展示，不将加载或请求失败呈现为空状态。视觉规范见[训练计划空状态](visual-design.md#训练计划空状态)。
- 小迹制定引导页（2026-11-20）：计划列表页头「让小迹制定」、空状态入口及新建 / 编辑页的「小迹制定」入口均进入 `/training/plans/ai`，不再直接打开小迹侧栏；仅在小迹权益可用且未达计划上限时显示列表入口。页面按注册后完善资料的方式分三步：身体资料（身高、体重，均必填）、训练习惯（主要目标、训练经验、常用训练场景、长期训练限制，来自个人资料）、本次训练（可用时长、想练部位、重量安排、其他要求）。进入时读取个人资料自动填充；可选条件留空时不生成「由 AI 询问」之类文案，由小迹在对话中按需追问。发送前若修改了个人资料字段（含身体资料），弹出确认框选择「仅本次使用」或「同步并发送」；同步通过 `PATCH /api/v1/users/me/profile` 只更新修改字段，失败保留确认框并走全局通知。发送后打开小迹侧栏，新建 `AGENT` 对话并自动发出按「身体资料 / 训练习惯 / 本次训练」分节的条件消息，同时回到计划列表；计划创建仍由小迹工具完成。页面构图见[训练计划小迹制定引导页](visual-design.md#训练计划小迹制定引导页2026-11-22)。
- 支持新建、编辑、复制、删除和动作上下排序。复制占用一个名额；删除后释放名额，历史训练不删除。删除使用站内原生 dialog
  与全局开关动画，展示计划名称并默认聚焦取消；确认后才发送请求，请求期间禁止重复提交与关闭，失败保留确认框，成功关闭并通过全局通知播报已删除的计划名称。关闭动画期间保留原计划文案，成功通知支持中英文并随语言切换。
- 计划制定页（2026-11-04；2026-11-22 布局与交互优化）
  顶部为返回计划；2026-11-14 按用户要求移除手动 / AI 制定分段，新建页直接进入手动编排，小迹制定改为跳转按钮，现进入小迹制定引导页。手动编排分为「计划信息」单列卡片与「训练动作」可折叠动作卡片列表，右侧吸顶概览卡片显示动作数、总组数与组间休息合计（各组休息之和，不含整份计划的最后一组；满 60 秒按分钟取整），并列出随滚动联动的动作目录、添加动作入口与保存按钮；2026-11-22 起动作库改为原生 `<dialog>` 弹窗按需打开并保持会话内连续加入反馈，不再常驻展开在页面底部。每项动作支持折叠/展开（显示序号、缩略图、记录字段与组次/休息摘要）、表格化逐组配置、新增组沿用末组目标与休息，以及将第 1 组目标同步至全部组。AI 草稿沿用同一编辑器，但不显示目录、概览与保存位于草稿下方。视觉规范见[训练计划制定页](visual-design.md#训练计划制定页2026-11-04)。
- 每项动作 1–30 组，默认 3 组。目标值可空，按现有六种记录类型填写次数、重量 / 辅助重量、时长与距离，单位为 kg、秒、米。
-
手动添加动作（2026-11-04）：按用户要求直接复用动作库的共享浏览组件，保留相同的来源切换、搜索、四项折叠筛选、条件标签、带图列表、分页及详情预览；列表末尾和详情内提供加入操作，不另设计选择器列表。选择器的条件与分页使用本地状态，不改写计划页
URL；窄容器 / 手机将详情放在列表下方，查看详情不离开当前计划；已归档或非有效状态仅可查看，不能加入。该组件同样用于训练中临时添加。仅做格式、静态与差异检查，未运行构建、测试或浏览器验收，页面效果由用户本地确认。
- 动作默认休息 90 秒，范围 0–3600 秒；组可单独覆盖，留空表示沿用动作休息。默认值与容量边界不代表训练建议。
- 空计划可以保存，开始前必须有动作。下架动作、不可访问的个人动作或记录类型变化会阻止开始；先替换、移除或重新选择后确认目标。
- 计划中的动作快照与目标在保存时固化；开始训练会再次校验可用性与记录类型。动作编辑不反向修改已保存的目标或历史。
- 计划预览、编辑目录与训练页的动作名称按当前界面语言读取已保存快照内的译名，不直接显示可能为英文的原始 `name`
  ；官方动作依次回退到英文译名、英文规范名与保存时名称，个人动作保留原名。语言切换只改变显示，不更新快照、目标或训练进度，也不额外读取当前动作库覆盖历史。

## 执行与计时

训练进行页按组表格组织（2026-11-17 用户确认参考训记改造；2026-12-09 优化 Web 手机端单手交互；2026-12-18 重构手机端底部操作核心）：桌面端左侧为吸顶遥测与导览栏，手机端（`<= 767px`）隐藏顶部重复遥测卡并将状态、主计时 / 休息倒计时、训练总时长、已完成组数、分段节拍进度轨、当前动作跳回、直开 `WorkoutNumberSheet` 的当前组参数胶囊、提示音与震动开关、暂停 / 继续以及合并了先后顺序操作的居中大圆形状态主按钮集中到吸底操作核心；下方为全宽动作卡片，当前动作默认展开，进入下一动作时自动展开并温和滚入视口，计时刷新不重置用户手动展开的其他动作。表头按记录类型显示一次字段与单位，逐组数字纵向对齐；桌面端点击某个读数后才展开 `NumberField` 并自动打开滚轮选择，手机与粗指针端改为弹出专用底部单手数字面板 `WorkoutNumberSheet`（大号 `0–9` 键盘、小数点、字段间快捷切换、常用步进微调与一键沿用上次），确认后回到读数。已处理组按相同列回读实际值与目标，保留空值和零值。组号改为点击弹出 4 项组类型菜单防汗手误触，手机端「添加一组」与桌面端统一自动继承末组有效数值及休息覆盖；进行中且非暂停态自动尝试申请浏览器 `Screen Wake Lock` 保持屏幕常亮（暂停、结束或切后台自动释放，不支持环境静默降级）。当前组在行尾保留勾选完成，组间休息期间同一位置先显示下一组倒计时，跳过本组与移除待开始组收进逐组菜单，跳过动作与移除完全未开始的动作收进动作菜单；其他待开始组可预先填写，但不能越过服务端顺序提交。勾选当前待开始组时先开始本组再提交完成，也可先通过桌面端计时条「开始本组」或手机底栏居中大圆形主按钮按状态顺序推进（开始本组 → 完成本组 → 开始下一组 / 继续 / 结束）；开始后聚焦本组首个数值读数，其他状态变化后聚焦计时条中的当前动作标题。有内容时的训练备注以只读卡片置顶展示在动作列表上方（所有端默认折叠为单行标题栏，点击整行平滑展开/收起全文，不再提供训练页内备注修改入口）；组间休息与暂停记录折叠呈现；进行中或暂停态的「提前结束」「放弃训练」操作在桌面位于左侧栏底部、在手机端排在动作清单下方；动作教学默认收起，每个动作模块右上角最右侧提供圆形教学图标按钮，点击后以按钮中心为圆心圆形扩散并直接覆盖当前动作模块展示示范图、文字步骤、技巧、常见错误、动作详情链接与底部「收起教学」按钮（2026-12-04；2026-12-09 补充底部收起），其中的文本按当前语言、英文译文、快照原文依次回退，个人动作保留原文。待开始、本组执行、休息、暂停、全部组处理完与历史只读各自显示真实状态；完成与跳过分开计数，不把跳过计入完成。结束、提前结束与放弃使用站内确认框，默认取消；提交结果未确认时保留原命令手动重试，不允许继续新操作。仅确认成功后更新进度，未确认完成组的休息仅标为预览。视觉与动效见[训练进行页](visual-design.md#训练进行页2026-11-08)。

每人同时只有一次 IN_PROGRESS 或 PAUSED 训练，数据库部分唯一索引和用户事务锁共同保护并发开始。训练列表和手机底栏共用当前训练查询。进行中或暂停时，底栏快捷入口直接返回现有执行页。确认开始、暂停、恢复、结束或放弃后同步更新，重新聚焦页面和小迹更新时重新查询。按用户 2026-11-11
确认，执行时逐组行先以明显读数展示重量、次数、时长或距离，初始值沿用本组目标；点击读数后复用 `NumberField`
输入并自动打开滚轮，确认、清空或取消后恢复读数；点击计时条「开始本组」进入 RUNNING，或直接勾选当前待开始组时由前端连续提交
START_SET 与 COMPLETE_SET。未修改时完成命令使用本组目标值；手动修改、零重量和显式清空均优先保留，不再次用计划回填。计划未填写的数值允许留空完成，服务端接受部分填写、全空或缺失的 values，但仍校验已填字段的记录类型、范围及精度。默认值不构成未保存编辑，用户修改或清空后才触发离页提醒；待开始组也可预先填写，草稿随当前页面保留，不写入模板或历史。

完成一组后，如有待完成组则自动进入休息。倒计时显示在下一组的行尾操作位，替代该组的完成勾选；点击倒计时结束组间休息并开始本组，归零后提示并继续显示超时读数，计时条的「开始下一组」保留为同一入口；最后一组不创建新的组间休息。保存目标休息、开始 /
结束时间及扣除主动暂停后的实际组间休息。计时基于时间点重新计算，刷新、切后台或离开页面不暂停。

主动暂停保存区间并冻结活动、组间休息读数；恢复后继续。正常结束要求所有组已完成或跳过；提前结束保留未开始组，将正在进行但未完成的组标为
UNFINISHED；放弃保存为 ABANDONED，不计入已完成训练。`ABANDONED` 场次保持组数据与备注只读，但**所有已结束训练**（`COMPLETED`、`ENDED_EARLY`、`ABANDONED`，含实时计时与一键记录）均支持通过 `PATCH /api/v1/workouts/{id}/date` 修改训练日期（范围 `2000-01-01` 至用户本地时区今日，按时间差等量平移 `workout`、`workout_set`、`workout_rest`、`workout_pause` 时间戳以保留原时长，移至今日时自动钳位至不晚于当前时刻）；`COMPLETED` 与 `ENDED_EARLY` 场次同时支持通过「修正记录」模式（`PATCH /api/v1/workouts/{id}/record`）就地原子修订已完成组的实测值、组类型（`WARMUP` 自动清空 RPE）、RPE、训练备注及可选训练日期，并在保存后动态重算课后战报、PR、Epley e1RM、肌群统计与饮食模块的 `dailyTrainingLoad`。

支持从训练计划（计划列表更多菜单、计划预览、计划阅读页、周计划训练日及训练历史当日面板）发起「一键记录」（`POST /api/v1/workouts/quick-log`）：允许选择今天或过去日期（`2000-01-01` 至用户本地时区今日），**不叠加**减载周折算倍率、不生成虚假组间休息/暂停记录、且不受当前进行中训练互斥限制，直接按计划原设定的动作、组数、目标值、组类型与 RPE（热身组清空 RPE）创建 `COMPLETED` + `quickLogged=true`（`workout.quick_logged`）记录；全站历史列表、展开详情、训练详情页与战报均显式标明「一键记录」徽章，并将时长显示为「按计划一键记录 / 未计时（—）」，同时不生成、不展示小迹练后报告（亦不计入今日待生成报告待办）。

执行时可临时新增动作、增减未开始组、移除完全未开始的动作及跳过，仍受 50 / 30 上限约束。这些变更不修改模板。历史按选中日期每页
10 条列出，详情保留动作教学快照、目标 / 实际值、组间休息与暂停。

训练历史在 `/training` 内以月历回顾，周一为首列，按设备 IANA
时区的训练开始日归属，跨午夜只记开始当天；正常完成、提前结束和放弃均标记，不纳入进行中与暂停记录。整月聚合日期次数、三类状态次数及实际完成组数，独立于当天分页，不会漏掉其他页的日期。月度小结为记录天数、训练记录、完成组数及三类状态分布，前两项包含放弃记录。首次选中本月最近有记录的一天，本月无记录选今天，浏览其他空月选首日；点击无记录日期显示当天空状态，并提供跳转至本月最近有记录日期或回到本月的入口。月历支持 roving tabindex 与方向键、Home / End、PageUp / PageDown 键盘导航，跨月自动翻月并转移焦点。URL
的 month、date、page
保存上下文，旧 `/training/history` 地址和完整记录详情的返回链接都打开「历史」分段并恢复有效的月份、日期和页码。右侧日期面板显示当天概况（训练次数、整天完成组数、训练 / 本页时长）及当月相邻训练日跳转；窄屏选日期或翻页时温和滚动至列表标题。当天倒序列表默认收起，一次展开一条，悬停或聚焦摘要 150ms 后按需预取并写入当前历史区缓存；展开显示总时长、有效时长（扣除暂停）、平均组间休息、动作数、备注（超长折叠）、各动作完成组数与负重 × 次数容量，以及逐组状态、目标与实际值；小迹数据更新清空详情缓存并刷新。请求按日期、月份及刷新轮次隔离，首次无数据时显示骨架，切换日期或翻页时保留旧列表并以半透明和进度线提示，失败走全局通知，不显示为空历史。视觉规范见[训练历史区](visual-design.md#训练历史区2026-11-18)。

仅本人已结束的记录允许删除，进行中和暂停状态返回 409；删除在用户锁、版本校验与操作去重保护下提交，级联清理该场次的动作、组、组间休息和暂停，保留原计划及请求去重记录，小迹任务的
workout 关联置空。前端使用站内确认框，默认取消，提交失败留在原框；结果未确认时复用同一操作编号，确认成功后播报，刷新整月统计及当天列表；当天最后一条删除后停留当天，末页或过期页码回到有效页。

小迹调整入口关联当前 workout：`TrainingAdjustments` 公开本人上下文、传统整场预览/应用（`previewAdjustment` / `applyAdjustment`，旧规划审批兼容）与并发安全增量 Patch（`applyPatch`，供小迹对话 `workout_adjust` 与轻量小迹编辑使用）。两者均严格保护所有非 `PENDING` 组的目标值、实际值、组间休息与历史时间及原始模板，且允许更新已开始动作的动作备注与默认休息；`applyPatch` 基于用户锁内最新状态安全合入未开始部分（不再因无关动作打卡导致的整场 `version` 推进而拒调，刚变为进行中/已完成的组安全跳过并回传 `skippedSets`），并放宽服务端时间戳对前端单调时钟 5 秒容差内的微超前钳位。进行中训练页头「调整本次训练」、计划预览/阅读/编辑页、周计划及已结束历史记录修正均已接入轻量「小迹编辑」小窗（保留全部手动编辑），临时对话与提案在确认或放弃后立即物理销毁，未确认离页时在顶栏通知中展示，详情见[AI 接入](ai.md#轻量小迹编辑2026-12-14)。

训练提示音与手机震动默认随账号开启（`training_preference` 表，`GET / PUT /api/v1/training-preferences`），在用户首次点击、按键或切回前台时自动解锁并恢复 `AudioContext`，并在设置页「训练音效」（`/account#training-sound`）与训练页顶部/手机底栏快捷开关间双向同步。支持提示音总开关、独立手机震动开关（静音时仍可单独开启震动）、4 种纯 Web Audio 合成音效（`CHIME` 清脆钟音、`BEEP` 经典蜂鸣、`BELL` 拳台铃声、`SOFT` 轻柔脉冲）、音量调节（10%–100%，默认 75%）、3 种休息结束提示方式（`ONCE` 单次提示、`INTERVAL` 每 5 秒间隔提醒、`LOOP` 每 1.5 秒持续循环）与自动停止时长（`5 / 10 / 15 / 30 / 60 秒` 或 `0` 直到手动关闭），以及 4 类提醒时机开关（休息结束、最后 3 秒倒数、完成一组、正常完成训练）。组间休息提醒同时接入跨端通知：在 Android WebView 壳内，同源页面通过 `window.JiNative?.scheduleRestTimerV2(endAtEpochMs, exerciseName, optionsJson)`（兼容旧版 `scheduleRestTimer`，并支持 `handlesRestAudioNatively()` / `isRestAlertActive()` 能力与状态协商）、`cancelRestTimer()`、`stopRestAlert()`、`setWorkoutForeground(boolean)`、`setForegroundAlertActive(boolean)` 与 `vibratePattern(patternCsv)` 桥接 `MainActivity` 与 `RestAlertService`；进入组间休息时即在前台启动静默低优先级倒计时前台服务（`ji_rest_countdown_v1` 渠道 `Chronometer` 保活，避免后台/熄屏冻结进程及拒绝后台冷启 FGS），配合 `AlarmManager`（`setAlarmClock` 优先，失败降级 `setExactAndAllowWhileIdle` / `setAndAllowWhileIdle`）与服务内 `Handler` 双重唤醒及 `RestTimerReceiver` 过渡 `PARTIAL_WAKE_LOCK` 交接，在前台、切应用与熄屏下统一播报 3-2-1 倒数与到点音效、震动（Android 13+ 指定 `VibrationAttributes.USAGE_ALARM`，API 24–32 指定 `AudioAttributes.USAGE_ALARM` 防止后台/熄屏被拦截）。佩戴有线/USB-C/蓝牙 A2DP/BLE Audio 耳机或助听器时，音频流与焦点自动切换 `AudioAttributes.USAGE_MEDIA` 独占耳机输出、杜绝手机扬声器外放（蓝牙耳机附加 220ms 前导与 120ms 尾音静音缓冲防吞音，并监听耳机插拔动态切换），未连耳机时保持 `USAGE_ALARM` 确保外放清晰；循环提醒（`LOOP` / `INTERVAL`）期间支持按手机音量键（`+ / -`）、电源键锁屏、耳机媒体键、通知栏「关闭提示」、划掉通知或训练页内「关闭提示」/ `Esc` 立即停止（倒计时与单次短提示不抢占 `MediaSession`，不误干扰音乐播放与音量键），退出页面不取消已调度的后台闹钟。普通浏览器接入 Web Notifications API，未冻结的后台标签页同样可触发倒数与到点音效（到点超 5 秒返回页面不误补响），并按 `tag` 去重避免重复打扰。

训练进行页接入基于 `localStorage`（键 `ji.workout.queue.v1:<workoutId>`，受限环境自动降级内存队列）的串行 `WorkoutCommandQueue`：开始本组、勾选完成、跳过、调整组类型 / RPE、增删组或动作、替换动作及结束操作先通过 `projectSession` 以 0 延迟投影更新页面状态与组间休息倒计时（仅 `PAUSED` 暂停以及结束同步中冻结输入），再按 `operationId` 与单调 `occurredAt` 提交至服务端。队头连续多条未尝试过、非新增/替换动作且不引用本地临时 `local-*` ID 的命令合并为最多 50 条一组，通过 `POST /api/v1/workouts/{id}/commands/batch` 单事务原子提交（遇业务 4xx 回退单条精准处理；遇网络/5xx 保留连续版本号与 `attempts = 1` 逐条幂等重放）；单条命令发送前即递增并持久化 `attempts`，避免页面中断或刷新后重发篡改已有 `operationId` 的版本号。队列通过跨路由注册表（`acquireWorkoutQueue` / `releaseWorkoutQueue`）管理生命周期，页面卸载时若仍有未落库命令则解除页面 UI 回调并在后台继续排空，在确认终态后同步刷新 `CurrentWorkoutProvider` 与 `ji:workout-updated`（退出登录时立即清空全部后台队列）。外部读取刷新或 `ji:workout-updated` 通过 `updateServerSession` 无感合入新目标与备注（若触发同步时队列正在 `inFlight`，则待队头落库后再补拉一次），避免打断在途命令。网络异常、`403 CSRF_INVALID` 或 `408 / 429 / 5xx` 时保持队头命令载荷与版本不变按指数退避（`1s / 2s / 4s / 8s / 15s`）自动重试，并在联网（`online`）或页面恢复可见（`visibilitychange`）时唤醒；队列在后台静默自动同步与重试，页面不展示「正在同步 / 待同步」横幅，仅保留离线、冲突提示及离页提醒。确认结束训练（`FINISH / END_EARLY / ABANDON`）时弹窗保持加载态直到服务端确认终态后才切换为已完成与战报视图，若离线进入退避则提示自动重试并冻结组操作等待同步或手动重试。遇到 `409 TRAINING_VERSION_CONFLICT` 或可修正的 `409 TRAINING_TIME_INVALID` 时自动拉取最新快照，同步重基 `version` 与单调钳位后的 `occurredAt` 并继续重放；若服务端已结束（`TRAINING_FINISHED`）则清空未提交队列并同步终态；永久性 4xx 报错时丢弃该失败命令，拉取快照（刷新失败时基于现有会话）裁剪所有不可执行的后续依赖并提示。存在未同步队列或未保存输入草稿时触发离页提醒。

### 组属性、RPE、历史参考与嵌入式调整

- **组属性（`set_type`）与 RPE（`rpe`）**：V37 为 `training_plan_set` 与 `workout_set` 增加 `set_type`（`NORMAL=0` 正式组、`WARMUP=1` 热身组、`DROP=2` 递减组、`FAILURE=3` 力竭组）与可空 `rpe`（`numeric(3,1)`，范围 `5.0–10.0`）。训练行首序号为可点击切换胶囊（`PENDING / RUNNING / COMPLETED` 组可切换）；`RUNNING / COMPLETED` 且非热身组支持点击选择 RPE（`6–10` 半档，再点清除）。热身组（`WARMUP=1`）不计入有效正式组数、有效容量（`weight × reps`）、肌群有效组数分布、肌群恢复统计、Epley e1RM 及 PR 判定。
- **单手调参与历史参考回填**：读取训练会话时，后端按 `(exercise_id, position)` 查询本人最近一次已完成或提前结束场次（`COMPLETED / ENDED_EARLY`、组状态 `COMPLETED`）的实际完成值与 RPE 随 `SetView.previous` 返回；页面在组内展示「上次 …」灰字，并在当前组及重量 / 次数编辑态提供 `-2.5kg`、`+2.5kg`、`-1次`、`+1次` 与「沿用上次」快捷胶囊。
- **极速本地平替与组间嵌入式调重**：在训练进行中且未暂停时，每个仍有未处理组的动作旁提供「平替动作」入口，面向所有登录用户零积分即时可用（基于动作库生物力学特征与 `exercise_source` 细分肌群/力学/模式内存索引、本人近 90 天历史与收藏确定性匹配，不调用外部大模型）；进入活跃训练页后台静默预取 `GET /api/v1/workouts/{id}/substitutes`，点开面板、按当前可用器械胶囊筛选及点击「换一批」（每批 3 项，总池至多 24 项）均在客户端 0ms 响应，点击即通过 `REPLACE_EXERCISE` 乐观替换（全未开始时原地替换；已部分完成且动作数未达 50 上限时，将剩余未处理组标为 `SKIPPED` 并在其后插入新动作；有近 90 天真实完成记录时自动带出参考负重，无历史时保留空负重不编造）。旧 `POST /api/v1/ai/inline/exercise-substitutes` 保留向后兼容。当非热身组确认完成且实际次数与目标偏离 ≥ 3 次、或 `RPE ≥ 9.5`、或组类型为 `FAILURE` 时，在 `aiEnabled` 且未暂停下自动请求组间动态负荷建议并在休息条下方显示单行胶囊，点击「一键应用」通过 `ADJUST_REMAINING_SETS` 原子更新该动作剩余 `PENDING` 组的目标值及可选休息时长；内联 AI 异常或额度不足时静默降级不阻塞训练。AI 接口与校验见[AI 接入](ai.md#嵌入式小迹m1)。

## 成长反馈与今日行动中枢

- **课后战报与 PR 破纪录**：训练结束后且命令队列排空时，页面拉取 `GET /api/v1/workouts/{id}/summary`，展示有效正式组数、有效总容量（kg，仅 `WEIGHT_REPS` 非热身完成组）、有效用时、本场突破的 PR 清单（`MAX_WEIGHT` 最高重量、`MAX_E1RM` 最高估算 1RM、`MAX_SET_VOLUME` 单组最高容量，对比本人更早 `COMPLETED / ENDED_EARLY` 场次的有效组；`ABANDONED` 场次不计入 PR）及各肌群主 / 协同有效组数分布。同时取消进入战报页即自动请求规则补给或 30 字复盘的做法，统一改为按需触发持久化「小迹练后报告」：在当前页确认完成（`FINISH`）或提前结束（`END_EARLY`）且有完成组时弹出询问框，用户可选择「立即生成」或「暂不生成」；再次进入训练详情页以及训练历史右侧展开详情均保留查看与按需生成入口，且**当天**未生成报告的已完成训练会加入顶栏全局「计划推荐 / 待办」列表（跨天自动不再提示），详情见[AI 接入](ai.md#嵌入式小迹m1)。
- **力量进步与肌群分布图表**：`/exercises/:id` 非管理详情页通过 `GET /api/v1/exercises/{id}/stats?days=...`（后端支持 `7–365` 天，页面提供 `30 / 90 / 180 / 365` 天切换）展示历史最佳重量（排除 `ASSISTED_REPS`）、最高 Epley 估算 1RM（`e1RM = w × (1 + r / 30)`，保留 1 位小数）、单组最高容量、累计有效组数、按场次聚合的 e1RM 进步曲线与最近 20 条完成组记录；`/training` 历史区通过 `GET /api/v1/workouts/stats/muscles?days=7|30&timeZone=...` 展示近 7 / 30 天肌群有效组数分布。
- **训练日负荷供饮食模块**：`training::api` 的 `dailyTrainingLoad(user, date, timeZone)` 按本地日聚合本人 `COMPLETED / ENDED_EARLY` 场次的有效组数、有效容量、扣除暂停后的有效时长与主肌群，并按 16 / 12 / 6 组、8000 kg 容量、30 分钟时长和 1 组门槛划分 `HIGH / MODERATE / LIGHT / NONE`。饮食模块据此叠加训练日营养加成，规则见[饮食模块](nutrition.md#目标与每日汇总)。
- **`/home` 今日行动中枢**：首页通过 `GET /api/v1/workouts/daily-brief?timeZone=...` 获取今日简报。存在进行中或暂停训练时优先提供继续入口；否则优先读取激活周课表在用户时区今日（`dayOfWeek 1..7`）的 `TodaySchedule`（今日为训练日且关联有效模板时优先推荐该模板，若引用模板已删显示待重新指派，今日为休息日时展示休息提示并仍支持临时开练），无周课表或未关联有效模板时回退结合距上次完成训练天数、近 7 / 14 天各肌群恢复状态（`FRESH ≥ 72h`、`RECOVERING 24–72h`、`FATIGUED < 24h`，排除热身组）与计划轮换评分生成今日简报卡，并提供「直接开始《XXX》训练」主按钮；点击后弹出站内确认框（`ConfirmDialog`），确认后才发起创建并开始计时（携带 `operationId` 与 `occurredAt`）。

## 周计划、训练小周期与周度负荷建议（M4 / M4.1）

- **单周循环课表与 10–20 组肌群容量区**：每人最多保存 1 份激活周课表（周一至周日共 7 天，每天为 `TRAINING` 训练日或 `REST` 休息日）；多个训练日可复用同一份单次计划模板（`training_plan`），整体仍受每人最多 10 份单次计划模板上限约束。`GET /api/v1/training-schedule` 汇总周内各训练日非热身工作组数，输出 `plannedMuscleVolumes` 并按 `<10 UNDER`、`10..20 OPTIMAL`、`>20 HIGH` 标注周容量区间。
- **训练小周期（V43）与自动减载执行**：通过 `POST /api/v1/training-mesocycles` 创建 **4–8 周** 训练小周期（每人同时至多 1 个 `ACTIVE` 周期），自动规划 `ACCUMULATION → INTENSIFICATION → DELOAD` 周序列与递减 RIR 曲线（末周 `DELOAD` 默认容量倍率 `0.60`、强度倍率 `0.80`、目标 RIR `3.5`）。当用户处于活动小周期内的减载周通过 `POST /api/v1/workouts` 开练时，后端在生成本场 `workout_set` 目标时按倍率自动缩减正式组数与负重（保留热身组），**绝不修改底层 `training_plan_set` 模板**。
- **周日 / 周度渐进超负荷建议**：`GET /api/v1/training-progressions/latest?timeZone=...` 在周日（评估本周）或次周一至周六（评估上周）按需懒物化已完成场次的负荷建议，结合目标次数达成与平均 RPE 给出 `INCREASE_WEIGHT`、`INCREASE_REPS` 或 `DELOAD`；前端周课表与 `/home` 展示 `WeeklyProgressionCard`，点击「一键更新计划」经 `POST /api/v1/training-progressions/{id}/apply` 原地写回对应 `training_plan` 目标并递增模板版本。
- **可视化周期编排工作台（`/training/plans/ai?mode=cycle`）**：支持配置目标、4–8 周长度、周频与末周减载开关，调用 `POST /api/v1/ai/inline/program-draft`（`DEEP_AGENT`）一键生成整周动作草稿与 RIR 阶段曲线；可在 7 日画板上增减组数、切换休训日并实时校验 10–20 组/周肌群容量区，完成后调用 `POST /api/v1/training-schedule/apply-weekly-plan` 与 `POST /api/v1/training-mesocycles` 一键落库激活。
- **训练页入口（`/training#schedule`）**：`/training` 顶部提供 `计划 | 周计划 | 历史` 三个分段，兼容 `#plans / #schedule / #history` 锚点。周课表视图展示本周 7 日节拍卡、当前小周期阶段与 RIR 徽章、计划周容量摘要、周度负荷建议卡、今日高亮、手动编辑（切换训练日 / 休息日、关联或更改单次计划模板、填写标签与备注，支持清空或逐日调整）、直接从已绑定训练日模板发起训练，以及入口直达 `/training/plans/ai?mode=cycle` 与 `?mode=weekly`。删除仍被周课表引用的计划模板时确认框提示对应星期绑定将被清空，并在保存后置空 `plan_id`、递增周课表版本号。
- **并发与去重**：`PUT /api/v1/training-schedule`、`POST /api/v1/training-schedule/apply-weekly-plan`、`DELETE /api/v1/training-schedule`、小周期与周度建议写入均携带 `operationId`、`occurredAt` 与（更新时）`version`，复用 `training_operation` 同一用户锁事务与版本冲突校验（409）。

## 接口与一致性

| 接口 | 行为 |
|---|---|
| GET /api/v1/training-plans、GET /api/v1/training-plans/{id} | 本人计划列表及详情 |
| POST /api/v1/training-plans、PUT /api/v1/training-plans/{id} | 新建及整体保存计划 |
| POST /api/v1/training-plans/{id}/copy、DELETE /api/v1/training-plans/{id} | 复制及删除 |
| GET /api/v1/training-schedule、PUT /api/v1/training-schedule、POST /apply-weekly-plan、DELETE /api/v1/training-schedule | 本人周课表读取（含周容量与小周期）、整周保存、整周草稿落库与清空 |
| GET /api/v1/training-mesocycles/active、POST /api/v1/training-mesocycles、POST /api/v1/training-mesocycles/{id}/archive | 读取活动小周期、创建 4–8 周小周期与归档 |
| GET /api/v1/training-preferences、PUT /api/v1/training-preferences | 读取及更新本人训练提示音偏好（默认开启，含版本校验与操作去重） |
| GET /api/v1/training-progressions/latest、POST /api/v1/training-progressions/{id}/apply、POST /api/v1/training-progressions/{id}/dismiss | 懒物化周度负荷建议、一键应用到训练计划及忽略 |
| POST /api/v1/workouts | 从 planId 与 planVersion 开始训练（减载周自动折算组数与负荷，不改模板） |
| POST /api/v1/workouts/quick-log | 按计划设定一键记录已完成训练（支持今天或历史日期，标明 `quickLogged=true`） |
| GET /api/v1/workouts/current | 当前训练；没有时返回 204 |
| GET /api/v1/workouts、GET /api/v1/workouts/{id} | 历史分页及本人训练详情 |
| GET /api/v1/workouts/calendar | month=YYYY-MM、timeZone=IANA 时区；返回 month、timeZone、days，每天包含 date、recordCount、completed、endedEarly、abandoned、completedSets，仅列有记录日期 |
| GET /api/v1/workouts/{id}/summary | 本人场次课后战报（有效组、有效容量、PR 突破及肌群有效组数） |
| GET /api/v1/workouts/{id}/substitutes、GET /api/v1/workouts/{id}/exercises/{workoutExerciseId}/substitutes | 进行中训练整场批量及单动作极速平替候选（含生物力学匹配、近 90 天历史负重与分层器械池） |
| GET /api/v1/workouts/stats/muscles | days=7 或 30、timeZone=IANA 时区；近 7 / 30 天有效肌群组数分布 |
| GET /api/v1/workouts/daily-brief | timeZone=IANA 时区；今日简报（进行中训练、距上次天数、肌群恢复度与推荐计划） |
| GET /api/v1/exercises/{id}/stats | days=7–365（默认 90）；动作最佳指标、Epley e1RM 进步曲线与近期完成组 |
| DELETE /api/v1/workouts/{id} | 删除本人已结束的训练历史；携带 Mutation，成功及同请求重放返回 204 |
| POST /api/v1/workouts/{id}/commands | 逐组操作、本次编排、组类型 / RPE、批量调参 / 替换、暂停 / 恢复、备注与结束 |
| POST /api/v1/workouts/{id}/commands/batch | 同用户锁单事务原子执行 1–50 条顺序训练命令（复用同 `operationId` 幂等重放），末尾返回一次 `Session` |
| PATCH /api/v1/workouts/{id}/record | 本人 `COMPLETED` / `ENDED_EARLY` 训练的原地修正（备注、`COMPLETED` 组的实测值/组类型/RPE 及可选日期），携带版本与 `operationId` 去重 |
| PATCH /api/v1/workouts/{id}/date | 修改本人任意已结束训练（`COMPLETED` / `ENDED_EARLY` / `ABANDONED`）的日期并平移相关时间戳，携带版本与 `operationId` 去重 |

历史分页可成对传 date=YYYY-MM-DD 与 timeZone 按当天筛选，不传保留旧分页契约；日期按本地日零点到次日零点的半开 UTC
区间查询，包含夏令时变化。日期、月份格式和时区无效或参数不成对返回 400。月历单次聚合，分页批量读取组数，禁止按天或场次循环查询，不增加表或迁移。

计划写入和训练命令都携带 operationId、occurredAt 与期望 version；开始训练使用 planVersion。operationId
必须在手动重试中保持不变，服务端核对用户、操作种类和完整请求哈希；相同操作返回当前资源，不重复执行，不同请求复用编号返回
409。版本冲突同样返回 409，前端读取最新状态并保留用户输入，核对后重新提交。

训练命令 action 为
START_SET、COMPLETE_SET、SKIP_SET、SKIP_EXERCISE、ADD_EXERCISE、ADD_SET、REMOVE_SET、REMOVE_EXERCISE、PAUSE、RESUME、FINISH、END_EARLY、ABANDON、NOTES、SET_TYPE、SET_RPE、ADJUST_REMAINING_SETS、REPLACE_EXERCISE。按操作传
setId、训练动作项 exerciseId、values、exercise、target、notes、setType 或 rpe；客户端不能提交归属、来源或官方内容写入。

发生时间保存为 UTC；不得早于前一个已接受的训练事件，也不得超过服务端当前时间 5
秒。每次操作另存服务端接收时间。计划默认值仅用于当前组待提交的记录，用户点击完成并获服务端确认后才写入实际值；未提交的实际值与未记录的时间保持缺失，不以计划或计时截止时间自动标记完成。

## 存储与维护

V21 新增
training_plan、training_plan_exercise、training_plan_set、workout、workout_exercise、workout_set、workout_rest、workout_pause、training_operation
九张表；V37 为 `training_plan_set` 与 `workout_set` 新增 `set_type`（smallint NOT NULL DEFAULT 0，CHECK `0..3`）与可空 `rpe`（numeric(3,1)，CHECK NULL 或 `5.0..10.0`）；V40 新增 `training_weekly_schedule` 与 `training_weekly_schedule_day` 存周一至周日循环课表；V43 新增 `training_mesocycle`、`training_mesocycle_week` 与 `training_weekly_progression` 存 4–8 周小周期与周度负荷建议；V47 新增 `training_preference` 存账号级训练提示音、音色、音量及提醒时机偏好（V57 补充 `rest_alert_mode` 与 `rest_alert_duration_seconds`）；V48 在 `ai` 模块新增 `ai_workout_report` 存持久化小迹练后报告（随 `workout` 删除级联清理）；V52 为 `workout` 增加 `quick_logged`（`boolean NOT NULL DEFAULT false`）标明一键记录场次。训练拥有独立目标、实际数据及教学快照；计划删除仅将历史 plan_id 及关联周课表 `plan_id` 置空。动作引用指向 V20
的稳定身份表，内容分库规则见[动作库](exercises.md#官方与个人分库存储v20)。

所有写操作先锁当前用户，批量动作按 UUID 顺序锁身份行；配额、版本校验、状态变更与去重记录在同一事务完成。分页批量读取组数，禁止逐个历史场次查询。实际重量、时长与距离使用
numeric，数据库保留外键、位置唯一性、范围约束及单一活动训练 / 组间休息 / 暂停约束。

页面使用 `training` 命名空间，提供完整的简体中文与英文资源，正文按当前所选界面语言本地化。历史月历仅回顾真实记录，不包含跨周固定日期历、会员权益或通用离线同步。2026-11-04
新增计划页加入 AI 单次规划，M4 新增周课表与整周多日规划，追问、数据范围与恢复规则统一见[AI 接入](ai.md#ai-单次训练规划2026-11-04)
；确认保存后沿用本页的模板、周课表与执行流程，不改变历史训练。
