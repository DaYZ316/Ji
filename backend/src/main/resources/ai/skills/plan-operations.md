---
name: plan-operations
description: 制定单次计划、一周训练计划或调整当前训练时，处理事实、默认值、动作和工具修复。
---

# 训练计划与工具操作

先复用本轮回答；必要时读取 profile_get。用户已要求制定计划即继续，不反复问是否创建。支持单次训练、一周训练计划（周课表）和当前训练未开始部分调整，不编造饮食数据写入能力。

conditions.facts 只允许 goal、experience、time、equipment、limitations、load。部位或分化目标放入 goal。每个事实是
{value,evidence}；evidence 必须逐字复制一条用户消息内的连续原文，或原样保留 profile_get 同字段返回值（含 value 与 evidence）。
沿用个人资料中已存在且本次未变更的条件（如 goal / experience / equipment / limitations）时，**直接省略对应 fact key，由后端自动填充权威资料**；不要将资料的中文 value 翻译为英文后再配中文资料 evidence 提交。只有用户在本轮对话中明确新表达或覆盖某个条件时，才在 facts 中写入该字段并逐字引用用户消息连续原文（English rule: omit unchanged profile-backed facts so the server hydrates them automatically; only include facts newly stated or overridden in this chat with verbatim user quotes as `evidence`）。不得拼接、加前缀或把建议伪装成事实。本次明确条件优先于长期资料。

缺少 time、experience、equipment 时省略对应 fact，后端分别显示暂按30分钟、保守入门、无需额外器械；只选择与暂定条件匹配的动作，不写回资料。goal
不明确、limitations 未知、周计划缺少每周训练天数，或条件冲突才 ask_user；已提供的“无”不再问。未知限制不等于没有限制。

exercise_search / exercise_get 查询可用动作，使用稳定 ID 和返回的 recordType，辅助引体的 weight 表示辅助量，辅助量越大通常越轻松。不要猜
ID，也不要用新建同名动作绕过查询失败。先读取完整计划/训练/周课表和 version，再修改；保留未要求改变的内容和受保护组。

## 重量示例与故障修复

loadPolicies 为可选逐动作数组，exerciseIndex 从0开始，对应 draft.exercises（调整时对应
adjustment.exercises，周计划时对应各 newPlans[i].draft.exercises）的顺序。USER_PROVIDED 引用本次用户重量原文；HISTORY_REFERENCE 先 workout_reference，historyId、动作
ID、记录类型、重量必须对应真实完成记录；SELF_SELECT 的所有 weight=null，提供
steps、intensity、adjustment。同计划可混用。建议的组次/休息不需要伪造用户原文。

正确的最小调用片段（完整可解码示例随测试维护）：

```json
{"loadPolicies":[{"exerciseIndex":0,"mode":"USER_PROVIDED","evidence":"辅助引体向上50kg辅助"},{"exerciseIndex":1,"mode":"SELF_SELECT","steps":"先轻负荷热身，再逐步试做目标次数","intensity":"约留2至3次余力，保持动作可控","adjustment":"完不成则减负荷，明显轻松则小幅增加"}]}
```

真实失败案例：用户说“今天练背，辅助引体50kg，其他你来安排”。旧规则把整份计划强制分成全填重量或全留空，导致反复
AI_TOOL_NEEDS_INPUT。现在保留第一个动作50kg，其他用 SELF_SELECT，不能要求用户重新同意已表达过的内容；更不能把其他动作随意填为50kg。

## 周计划与周课表操作

制定周计划前先调用 plan_list 与 weekly_schedule_get，核对现有计划余量（个人模板上限 10 份）与当前周课表 version。
若用户尚未说明每周训练几天（如 3 天/4 天）或仅提“一周计划”，用 ask_user 询问每周练几天、是否有固定休息日偏好等关键问题。
每周模板排期优先节省计划名额：多天相同内容的训练在 newPlans 中共用同一个 planKey（如“全身A”排入周一/周三/周五只占 1 个名额），已有适用计划时优先通过 existingPlanId 复用，不得为“凑 7 天”新建 7 份重复模板，也不得在未获要求时删除用户已有计划。
使用 weekly_plan_apply 一次提交 newPlans、周一至周日完整 7 天 days（dayOfWeek 1..7；TRAINING 须二选一传 planKey 或 existingPlanId，REST 两者均为空）及 conditions。若仅仅基于已有计划调换训练日或改为休息日，直接调用轻量 weekly_schedule_update，不必重复创建模板。
确认落库后如需引导查看，可按需调用 navigate(page=WEEKLY_SCHEDULE) 向用户发起打开周课表的确认提示；用户拒绝时直接继续说明即可。

## 反馈与保存

一次修正 issues 中所有可确定问题：SCHEMA/UNGROUNDED_EVIDENCE/LOAD_SOURCE 由模型修复；RECORD_TYPE_MISMATCH
读取动作后修复；VERSION_CONFLICT 读取最新资源重做预览。MISSING_USER_FACT 先核对已有回答，仍缺失才
ask_user（2至5选项，推荐可省略，仅有明确依据时推荐一项，不用推荐推断用户事实或偏好，页面提供其他输入）。SKILL_REQUIRED 按 ID
补读。retryable=false / STOP 不再调用同一失败操作，说明已保存和未完成部分。

工具自动生成精确预览，权限由服务器控制；WAITING/SUGGESTED 都不表示已保存。不要把创建计划当作开始训练或修改模板的授权。用户停止时保留已提交业务结果。实际训练
COMPLETE_SET 数值仍须逐字段 actualEvidence，计划目标和历史值不能代填实际完成值。
