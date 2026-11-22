# 饮食记录与营养目标

M2 新增 `nutrition` 模块、`/nutrition` 饮食工作台、`/progress` 进步中枢、`/home` 今日饮食环，以及训练战报中的练后补给入口。本文维护饮食业务规则；数据库约束见[数据库规范](database-standards.md)，AI 通道与限额见 [AI 接入](ai.md)，页面视觉见[视觉设计](visual-design.md)。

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
- 来源固定为手动、AI 文字、AI 识图、常吃复刻、练后补给预设。AI 解析结果必须先进入前端确认卡，由用户修改后再提交，不做自动落库。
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

## AI 一句话 / 识图记餐

- 入口 `POST /api/v1/ai/inline/meal-parse`，与 M1 嵌入式小迹一样复用当前选中渠道与月度积分；Free 用户返回 `403 AI_PLAN_REQUIRED`，仍可手动记餐与使用常吃。
- 请求可只带文字（≤ 500 字）或只带图片，也可两者同时提供；`date`、`timeZone` 必填。
- 图片仅接受 JPEG / PNG / WebP 的 data URL，解码后不超过 2 MiB，并校验真实文件头魔数；非法图片返回 `400 AI_IMAGE_INVALID`。图片只在内存中随请求转发上游模型，不落盘、不入库、不写日志。
- 上游按「正常堂食」返回严格 JSON：标题、餐次、油量、识别把握、1–30 项食材与简短提示；服务端重新做 Bean Validation，越界或不合法映射为 `502 AI_RESPONSE_INVALID`。
- `meal_entry.raw_input_snapshot` 只保存不超过 2000 字的原始文字或识别摘要，不保存图片。

## 页面与联动

- `/nutrition`：日期切换（同步 `?date=YYYY-MM-DD`）、首次目标引导（支持一键采用推荐值或自定义目标）、多模态录入区、结构化确认卡、今日能量环（支持超额标示）、可展开食材明细的餐食时间线与常吃管理。页面专属动效为能量环注满（`Calorie Arc Fill`），遵守减少动态降级。
- `/home`：新增今日饮食环卡片，展示已摄入、有效目标、剩余或超额与训练日加成，并监听 `ji:nutrition-updated` 与 `ji:workout-updated` 刷新。
- 训练战报：存在有效完成组且非 `ABANDONED` 时请求 `GET /api/v1/nutrition/workouts/{workoutId}/post-workout-suggestion`，展示按训练负荷估算的练后补给与 `presets` 预设餐食（低/未达轻负以上 2 项、中/高负荷 3 项），支持按训练日一键记录；已记录时显示完成状态并提供 `/nutrition` 跳转。
- `/progress`：聚合动作 e1RM 趋势（支持 30 / 90 / 180 / 365 天窗口与动作详情入口）、近 7 / 30 天肌群分布与本月的训练、饮食执行概览，并提供动作库二级入口；监听训练、饮食与小迹数据变更事件自动刷新。体重趋势与 Adaptive TDEE 留给 M3。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET / PUT | `/api/v1/nutrition/profile` | 读取或保存营养目标；首次 `version=0` |
| GET | `/api/v1/nutrition/daily` | 指定日期与时区的目标、加成、摄入与餐食 |
| GET | `/api/v1/nutrition/calendar` | 月度饮食聚合 |
| POST | `/api/v1/nutrition/meals` | 新建餐食，可同事务保存常吃 |
| PUT / DELETE | `/api/v1/nutrition/meals/{id}` | 版本校验更新或删除 |
| GET / POST | `/api/v1/nutrition/templates` | 常吃列表与新建 |
| PUT / DELETE | `/api/v1/nutrition/templates/{id}` | 版本校验更新或删除 |
| POST | `/api/v1/nutrition/templates/{id}/log` | 一键复刻为当日餐食 |
| GET | `/api/v1/nutrition/workouts/{workoutId}/post-workout-suggestion` | 练后补给建议与已记录状态 |
| POST | `/api/v1/ai/inline/meal-parse` | 文字 / 图片结构化识餐 |

## 验证边界

迁移 `V38`、后端编译、前端类型检查、ESLint、Stylelint、i18n、规范测试、饮食纯函数与四栏导航测试已在本轮执行；真实数据库迁移、真实模型识图质量、训练日加成联动与页面体验仍需本地或真机验收。
