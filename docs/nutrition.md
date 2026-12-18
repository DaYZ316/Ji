# 饮食记录与营养目标

M2 新增 `nutrition` 模块、`/nutrition` 饮食工作台、`/progress` 进步中枢、`/home` 今日饮食环，并通过 `NutritionQueries` 向 AI 识餐及小迹练后报告提供当日摄入与剩余营养上下文；M3 在同一模块内补齐体重记录、EMA 趋势与自适应 TDEE。本文维护饮食业务规则；数据库约束见[数据库规范](database-standards.md)，AI 通道与限额见 [AI 接入](ai.md)，页面视觉见[视觉设计](visual-design.md)。

## 目标与每日汇总

- 营养目标保存为每日热量与蛋白质 / 碳水 / 脂肪克数，默认方向 `MAINTAIN`，可选 `CUT`、`BULK`。
- 首次进入或未保存目标时，按个人资料的身高、体重、年龄和训练目标给出 Mifflin-St Jeor 推荐值；缺失身体资料时使用中性默认值，用户确认后才落库。
- `GET /api/v1/nutrition/daily?date=YYYY-MM-DD&timeZone=IANA` 返回基础目标、训练日加成、有效目标、已摄入、剩余与当日餐食。剩余允许为负，不截断。
- 训练日加成只在用户开启且当日（按用户时区 `workout.started_at` 归属）存在 `COMPLETED / ENDED_EARLY` 场次时叠加，按 `training::api` 的 `dailyTrainingLoad` 计算：
  - `HIGH`：有效组 ≥ 16，或含大肌群（胸 / 背 / 臀 / 股四头 / 腘绳 / 全身）且有效组 ≥ 12，或有效容量 ≥ 8000 kg → `+360 kcal`、蛋白 `+15g`、碳水 `+75g`。
  - `MODERATE`：有效组 ≥ 6 或有效训练时长 ≥ 30 分钟 → `+220 kcal`、蛋白 `+10g`、碳水 `+45g`。
  - `LIGHT`：有效组 ≥ 1 → `+120 kcal`、蛋白 `+5g`、碳水 `+25g`。
  - `NONE`：不加成。
- 有效组与容量沿用训练模块口径：组状态 `COMPLETED` 且组类型非热身；容量只统计 `WEIGHT_REPS` 的重量 × 次数；有效时长扣除暂停区间。

## 餐食记录

- 一餐保存日期、餐次、标题、油量口径、来源、识别把握、食材明细、备注与实际用餐时间。餐次为早餐 / 午餐 / 晚餐 / 加餐 / 练后餐。
- 来源固定为手动、AI 文字、AI 识图、常吃复刻、练后补给预设。AI 一句话 / 识图记餐通过后台异步任务解析并按「正常堂食」基准自动落库；如需修正，可在餐食记录中点开确认卡微调或手动编辑。同步 `meal-parse` 接口仍保留兼容，但主界面提交后即关闭弹窗并在后台完成记录。
- 手动记录与来自常吃的记录同样走确认卡；编辑已保存记录时使用版本校验，删除使用操作编号与版本校验，失败返回 409。
- 写入先锁用户，再校验操作幂等与版本，餐食与食材明细同事务提交。`meal_entry.template_id`、`workout_id` 在模板 / 训练删除时置空，食材随餐食级联删除。
- 月度饮食概览 `GET /api/v1/nutrition/calendar?month=YYYY-MM` 按 `meal_date` 聚合次数与热量。

## 油量三档

AI 与手动录入都按「正常堂食」基准保存 `base_calories_kcal` 与 `base_fat_g`，切换沿用无损换算：

```text
fat    = round1(base_fat × factor)
kcal   = max(0, round0(base_calories + (fat - base_fat) × 9))
factor = LIGHT 0.85 / NORMAL 1.0 / HEAVY 1.20
```

切换档位只改脂肪与热量，蛋白与碳水不变；往返切换回到基准值，不产生累计漂移。手动改写脂肪或热量时，前端按当前档位反算基准值，保证当前显示值与保存值一致。

## 常吃模板

- 每人最多 50 份常吃；模板保存名称、默认餐次、油量、汇总与食材明细。
- 一键复刻按当前记录日期生成一餐，来源为 `TEMPLATE`，同时累加使用次数与最近使用时间。
- 常吃删除后保留已有餐食记录，只把餐食的 `template_id` 置空。

## 体重、体脂围度与自适应 TDEE（M3）

- 每人每天最多一条身体指标记录，`PUT /api/v1/nutrition/weights/{date}?timeZone=IANA` 按日期 upsert：`weight_kg`（20.0–500.0 kg，可空）与体脂率 `bodyFatPct`（3.0–70.0%）、5 项围度（`chestCm` 40–200、`waistCm` 35–200、`hipCm` 45–200、`armCm` 12–80、`thighCm` 25–120 cm）至少填写一项，备注不超过 200 字；日期不早于 2000-01-01、不晚于用户时区的明天。版本与操作幂等沿用饮食模块口径：先锁用户，重复 `operationId` 同载荷重放返回当前记录，篡改载荷或过期版本返回 409。饮食页快速体重保存会透传已有体脂与围度，不覆盖既有测量。
- 保存或删除最新含体重日期的记录时，在同一事务内把 `user_profile.weight_kg` 同步为剩余最新一条体重；删除非最新日期或仅保存围度不影响资料体重，全部删空时保留原值不清空。资料缓存随提交失效，Mifflin-St Jeor 推荐值与 AI 身体资料随之更新。
- 趋势体重使用 EMA 平滑（α = 0.20）：首条有效体重记录直接作为趋势起点，仅量围度而 `weight_kg` 为空的记录自动跳过不中断或歪斜趋势；每个称重日按 `T = 0.2 × W + 0.8 × 上一趋势` 递推，未称重日保持上一趋势值。递推状态保留 6 位小数，仅输出点四舍五入到 0.1 kg。趋势从用户全部历史顺序计算，窗口切片不改变数值。
- `GET /api/v1/nutrition/weights?days=7..365&timeZone=IANA`（默认 90 天）返回窗口内实测与趋势双序列、`latestMeasurements`（体脂率与 5 项围度最新值、日期及相对前次变化）、区间趋势变化、周变化率（跨度 ≥ 7 天）、实测最低 / 最高、今日与最新记录，以及自适应 TDEE 视图；尚无记录时 `profileWeightKg` 回显资料体重供引导预填。
- 自适应 TDEE 固定回看 28 个自然日：有效记餐日（当日总热量 ≥ 800 kcal）**≥ 10 天**、窗口内称重 ≥ 4 次且首尾跨度 ≥ 10 天才进入 `READY`，否则返回 `INSUFFICIENT_DATA` 与三项进度，不输出失真数值。
  - `E_obs = 有效日平均摄入 − (趋势体重变化 / 跨度天数) × 7700`；`w = min(1, 有效记餐天数 / 21)`；`E_adaptive = clamp(round0(w × E_obs + (1 − w) × 公式先验), 1000, 6500)`。公式先验为 Mifflin-St Jeor 维持热量，缺失身体资料时回退 2000 kcal。
  - 置信度：有效记餐 ≥ 21 天、称重 ≥ 10 次、跨度 ≥ 18 天为 `HIGH`，其余 `READY` 为 `MEDIUM`。
  - 推荐目标按当前方向折算（`CUT ×0.85 / MAINTAIN ×1.0 / BULK ×1.10`，热量夹在 1200–6000），宏量营养素按最新趋势体重与推荐值同口径计算；`recommendedByGoal` 同时返回三个方向的推荐值，目标弹窗按表单当前选中方向填入且不改动方向选择。与当前基础目标相差 ≥ 100 kcal 时提示一键校准。校准写入营养目标走既有 `PUT /profile` 版本校验，不自动覆盖用户手动目标。
- **每周代谢校准报告（V42）**：每周一通过 `GET /api/v1/nutrition/weekly-reports/latest?timeZone=...` 按需懒物化本周的 `nutrition_weekly_report`（唯一键 `(user_id, week_start_date)`），对比上一基准 TDEE 与当前估算消耗并给出推荐日摄入与三大营养素；`/progress` 与 `/home` 顶部展示可操作校准卡，支持 `POST /weekly-reports/{id}/apply` 一键写回营养目标（含版本校验）与 `dismiss` 忽略；`GET /weekly-reports` 返回最近周报历史。
- `GET /daily` 追加所选日期的 `weightEntry`（含趋势体重、体脂与围度）、截至该日的 `latestTrendWeightKg` 与资料体重 `profileWeightKg`；`GET /profile` 追加 `adaptiveTdee` 视图，两者均接受可选 `timeZone`（默认 UTC）。AI 识餐的当日上下文只读取目标、摄入与餐食摘要，不查询体重历史。

## AI 一句话 / 识图记餐

- 后台异步记餐入口 `POST /api/v1/ai/inline/meal-logs`（返回 `202 Accepted` 及 `jobId`）与进行中查询 `GET /api/v1/ai/inline/meal-logs/pending`（可选 `?date=YYYY-MM-DD`），以及同步解析 `POST /api/v1/ai/inline/meal-parse`、无状态微调入口 `POST /api/v1/ai/inline/meal-refine`，与 M1 嵌入式小迹一样复用当前选中渠道与积分；每人最多同时存在 5 个进行中的后台识餐任务，超出返回 `503 AI_UPSTREAM_BUSY`。
- 后台任务提交到 `aiTaskExecutor` 异步执行并使用任务长超时（`AI_TASK_ACTIVE_TIMEOUT`，默认 10 分钟，HTTP POST 响应超时放宽至与任务一致），解析成功后自动调用饮食入账接口写入餐食，并通过 `MEAL_LOG` 站内通知与 SSE 事件 `/api/v1/ai/events` 推送成功或失败结果，前端自动刷新营养数据。
- `meal-logs` / `meal-parse` 可只带文字（≤ 500 字）或只带图片，也可两者同时提供；`date`、`timeZone` 必填。返回除标题、餐次、油量、识别把握、1–30 项食材与简短提示外，还返回自然语言 `description`（模型省略时由服务端按标题与食材兜底拼接）。
- `meal-refine` 接收当前餐食标题、描述、餐次、油量、按「正常堂食」基准折算的食材明细、轻量记忆历史（最多 6 轮）及可选修正指令（≤ 300 字；为空时按用户手工修改后的 `currentDescription` 重算），不传原图、不写入 `ai_task` 会话表也不新增服务端缓存，仅在前端当前核对草稿的内存生命周期内保留往返摘要。
- 图片仅接受 JPEG / PNG / WebP 的 data URL，解码后不超过 2 MiB，并校验真实文件头魔数；非法图片返回 `400 AI_IMAGE_INVALID`。图片只在内存中随请求转发上游模型，不落盘、不入库、不写日志。若当前激活 AI 渠道不具备识图模态，带图 `meal-parse` / `meal-logs` 返回 `403 AI_VISION_UNSUPPORTED`（纯文本记餐仍正常放行）。
- 上游按「正常堂食」返回严格 JSON；服务端重新做 Bean Validation，越界或不合法映射为 `502 AI_RESPONSE_INVALID`。
- `meal_entry.raw_input_snapshot` 只保存不超过 2000 字的原始文字或最终确认后的文字描述摘要，不保存图片。

## 页面与联动

- `/nutrition`：日期切换（同步 `?date=YYYY-MM-DD`）、首次目标引导（支持一键采用推荐值或自定义目标）、拍照优先多模态录入区、结构化确认卡、今日能量环（支持超额标示）、可展开食材明细的餐食时间线与常吃管理；餐食时间线每条记录、常吃模板与今日营养目标均在原有手动编辑旁提供轻量「小迹编辑」小窗入口（修改前后对比、支持通知处确认及确认/放弃后立即销毁，见[AI 接入](ai.md#轻量小迹编辑2026-12-14)）；在可用积分或 BYOK 渠道就绪且支持识图（`visionEnabled`）时，「记一餐」采用单主舞台聚焦拍照/选图/拖拽/粘贴截图（触屏提供「直接拍照」与「相册 / 截图」双入口，选图前内嵌 4 条拍照注意事项与隐私说明），已移除「识别后直接记录」开关并默认在确认 AI 识别后立即关闭弹窗/重置输入区、交由后台任务完成识别并自动入账（时间线顶部以共享 `LoadingState` 展示后台进行中数量，完成后通过站内通知与 SSE 自动刷新或提示）；「改用文字描述」与右上角「手动记录」退居次级入口；当当前激活 AI 渠道不支持识图时隐藏拍照/选图/拖拽与粘贴入口，直接展开文字记餐输入区并保留「手动记录」；当无可用 AI 额度或渠道时仍支持「+ 手动记录」与常吃复刻并附每日签到 / 会员 / 渠道引导入口；AI 识别后已保存或手动录入进入确认卡时支持展示或编辑原图缩略图（可点 `ImageViewer` 放大对照）、可直接编辑的文字描述（改动后可按新描述重算）、独立于小迹会话的轻量纠偏输入框，以及前置到首屏的油量三档与运动数字总预估（嵌入 `--ground` 总营养汇总甲板配三色宏量图例，食材明细默认紧凑列表，按需展开逐项编辑器）。今日能量环与 `/home` 饮食环三大营养素进度条统一采用「蛋白质 `--primary` / 碳水 `--ink` / 脂肪 `--control`（超额 `--negative`）」色阶配倾斜运动数字；餐食时间线与我的常吃主体采用无描边 `--surface` 三列宏量读数带（蛋白质 / 碳水 / 脂肪克数、供能占比与通栏 5px 比例条），将用油量归入右下元信息行，展开食材明细与确认卡紧凑清单统一展示热量与三大营养素全部四项读数；点击条目任意处展开食材明细，鼠标点击不残留焦点底色；餐次标签紧跟标题，展开箭头位于条目右上角；常规显示热量，桌面悬停或键盘聚焦时切换记为常吃 / 编辑 / 删除或「记一份 / 调整后记录 / 删除」操作组（触屏与窄屏常显），支持载入确认卡微调后再保存，常吃达到 4 份且包含多种默认餐次时显示按餐次轻筛选。今日能量标题旁新增体重胶囊：已记日期显示实测与趋势体重，未记日期显示「记录体重」（预填最新趋势或资料体重），点击原地展开轻量输入框快速保存或删除所选日期记录，删除需二次确认，切换日期时自动收起编辑框避免把旧日期数值误存到新日期；营养目标弹窗展示结构化公式推荐读数并列自适应 TDEE 推荐与估算依据，支持一键填入表单。页面专属动效为能量环注满（`Calorie Arc Fill`），遵守减少动态降级。
- `/home`：今日饮食环卡片展示已摄入、有效目标、剩余或超额与训练日加成，环下按「今日体重优先、趋势体重兜底」回显体重状态；监听 `ji:nutrition-updated`、`ji:workout-updated` 与 `ji:weight-updated` 刷新。
- 训练战报：原 `GET /api/v1/nutrition/workouts/{workoutId}/post-workout-suggestion` 纯规则补给预设接口已下线删除（保留历史数据库 `meal_entry.source` 中 `POST_WORKOUT_PRESET` 枚举编码兼容），练后补给建议统一由小迹练后报告结合本场训练与今日饮食余额由 AI 按需生成，仅作为文字参考建议（不提供一键记为练后餐入账按钮）。
- `/progress`：聚合动作 e1RM 趋势（支持 30 / 90 / 180 / 365 天窗口与动作详情入口）、近 7 / 30 天肌群分布与本月的训练、饮食执行概览，并提供动作库二级入口；M3 新增「体重趋势与能量代谢」主面板：实测散点与 EMA 趋势双轨图（30 / 90 / 180 / 365 天窗口、X 轴按真实日期间隔分布、键盘逐点查看、点击节点选中，头部「当前」显示悬停节点或最新读数、「选中」显示高亮节点详情，并以图标打开弹窗编辑）、最新趋势体重 / 区间变化 / 周变化率 / 实测区间指标、体重登记弹窗（备注使用 `FloatingField`，切换到无记录日期时清空旧值，选择窗口外日期时按需读取该日记录以保持版本校验与删除能力，切换窗口时重置编辑状态），以及自适应 TDEE 卡片（READY 展示估算消耗、置信度、摄入与趋势依据、目标对比与一键校准；积累中展示三项进度与公式基础消耗）。监听训练、饮食、体重与小迹数据变更事件自动刷新。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET / PUT | `/api/v1/nutrition/profile` | 读取或保存营养目标（含自适应 TDEE 视图）；首次 `version=0`，可选 `timeZone` |
| GET | `/api/v1/nutrition/daily` | 指定日期与时区的目标、加成、摄入、餐食与当日体重 |
| GET | `/api/v1/nutrition/calendar` | 月度饮食聚合 |
| POST | `/api/v1/nutrition/meals` | 新建餐食，可同事务保存常吃 |
| PUT / DELETE | `/api/v1/nutrition/meals/{id}` | 版本校验更新或删除 |
| GET / POST | `/api/v1/nutrition/templates` | 常吃列表与新建 |
| PUT / DELETE | `/api/v1/nutrition/templates/{id}` | 版本校验更新或删除 |
| POST | `/api/v1/nutrition/templates/{id}/log` | 一键复刻为当日餐食 |
| `GET /api/v1/nutrition/weights` | 体重与围度趋势窗口（`days` 7–365，默认 90）、`latestMeasurements` 与自适应 TDEE |
| `PUT / DELETE` | `/api/v1/nutrition/weights/{date}` | 按日期版本校验保存或删除身体指标，同步资料体重（支持仅存围度） |
| `GET` | `/api/v1/nutrition/weekly-reports/latest` | 按周一时区懒物化并返回本周代谢校准报告 |
| `GET` | `/api/v1/nutrition/weekly-reports` | 最近每周代谢校准报告列表（`limit` 1–24） |
| `POST` | `/api/v1/nutrition/weekly-reports/{id}/apply` | 一键应用本周代谢校准推荐目标并递增版本 |
| `POST` | `/api/v1/nutrition/weekly-reports/{id}/dismiss` | 忽略本周代谢校准报告 |
| `POST` | `/api/v1/ai/inline/meal-logs` | 后台异步文字 / 图片识餐并自动记入饮食（返回 `202 Accepted`） |
| `GET` | `/api/v1/ai/inline/meal-logs/pending` | 查询当前用户的后台进行中识餐任务（可选 `date`） |
| `POST` | `/api/v1/ai/inline/meal-parse` | 文字 / 图片结构化识餐（含自然语言描述，走 `FAST_STRUCTURED` 路由，同步兼容） |
| `POST` | `/api/v1/ai/inline/meal-refine` | 无状态微调文字描述与营养预估（零会话存储，走 `FAST_STRUCTURED` 路由） |

## 验证边界

迁移 `V38`、`V39`、`V42`、后端编译、前端类型检查、ESLint、Stylelint、i18n、规范测试、饮食纯函数与四栏导航测试已在 M2 / M3 轮执行；本轮新增执行 `NutritionRulesTests`（10 天记餐门槛与 EMA）、`DatabaseIntegrityTests`（V42 可空体重与每周报告表约束）与 `NutritionModuleTests`（围度保存、跳过无体重行 EMA 与周一报告应用）。真实数据库迁移、真实模型识图质量与页面体验仍需本地或真机验收。
