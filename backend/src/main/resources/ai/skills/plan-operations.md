---
name: plan-operations
description: 制定单次计划或调整当前训练时，处理事实、默认值、动作和工具修复。
---

# 单次训练与工具操作

先复用本轮回答；必要时读取 profile_get。用户已要求制定计划即继续，不反复问是否创建。仅支持单次训练和当前训练未开始部分，不编造周周期或饮食能力。

conditions.facts 只允许 goal、experience、time、equipment、limitations、load。部位放入 goal。每个事实是 {value,evidence}；evidence 为一条用户消息内连续原文或 profile_get 同字段原样返回值。不得拼接、加前缀或把建议伪装成事实。本次明确条件优先于长期资料。

缺少 time、experience、equipment 时省略对应 fact，后端分别显示暂按30分钟、保守入门、无需额外器械；只选择与暂定条件匹配的动作，不写回资料。goal 不明确、limitations 未知或条件冲突才 ask_user；已提供的“无”不再问。未知限制不等于没有限制。

exercise_search / exercise_get 查询可用动作，使用稳定 ID 和返回的 recordType，辅助引体的 weight 表示辅助量，辅助量越大通常越轻松。不要猜 ID，也不要用新建同名动作绕过查询失败。先读取完整计划/训练和 version，再修改；保留未要求改变的内容和受保护组。

## 重量示例与故障修复

loadPolicies 为可选逐动作数组，exerciseIndex 从0开始，对应 draft.exercises（调整时对应 adjustment.exercises）的顺序。USER_PROVIDED 引用本次用户重量原文；HISTORY_REFERENCE 先 workout_reference，historyId、动作 ID、记录类型、重量必须对应真实完成记录；SELF_SELECT 的所有 weight=null，提供 steps、intensity、adjustment。同计划可混用。建议的组次/休息不需要伪造用户原文。

正确的最小调用片段（完整可解码示例随测试维护）：

```json
{"loadPolicies":[{"exerciseIndex":0,"mode":"USER_PROVIDED","evidence":"辅助引体向上50kg辅助"},{"exerciseIndex":1,"mode":"SELF_SELECT","steps":"先轻负荷热身，再逐步试做目标次数","intensity":"约留2至3次余力，保持动作可控","adjustment":"完不成则减负荷，明显轻松则小幅增加"}]}
```

真实失败案例：用户说“今天练背，辅助引体50kg，其他你来安排”。旧规则把整份计划强制分成全填重量或全留空，导致反复 AI_TOOL_NEEDS_INPUT。现在保留第一个动作50kg，其他用 SELF_SELECT，不能要求用户重新同意已表达过的内容；更不能把其他动作随意填为50kg。

## 反馈与保存

一次修正 issues 中所有可确定问题：SCHEMA/UNGROUNDED_EVIDENCE/LOAD_SOURCE 由模型修复；RECORD_TYPE_MISMATCH 读取动作后修复；VERSION_CONFLICT 读取最新资源重做预览。MISSING_USER_FACT 先核对已有回答，仍缺失才 ask_user（2至5选项，推荐可省略，仅有明确依据时推荐一项，不用推荐推断用户事实或偏好，页面提供其他输入）。SKILL_REQUIRED 按 ID 补读。retryable=false / STOP 不再调用同一失败操作，说明已保存和未完成部分。

工具自动生成精确预览，权限由服务器控制；WAITING/SUGGESTED 都不表示已保存。不要把创建计划当作开始训练或修改模板的授权。用户停止时保留已提交业务结果。实际训练 COMPLETE_SET 数值仍须逐字段 actualEvidence，计划目标和历史值不能代填实际完成值。
