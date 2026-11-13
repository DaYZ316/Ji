# 会话标题自动生成检查（2026-11-13）

## 基线与范围

- 基线：`dba4037`（main）及工作区中其他会话已有的未提交改动；首轮后台生成标题的初版提交为 `cf65457`，提交首条消息即生成与页头骨架的调整基于
  `798d90e`。
- 未修改已执行迁移，未执行 Flyway repair / clean / baseline，未连接真实模型、云端数据库或部署环境。
- 前端页头骨架与历史列表的显示效果、真实供应商标题质量及多实例并发仍需用户和后续环境验收。

## 实现与数据

- 仅 `AGENT=2` 小迹对话参与；`title_attempted` 历史默认 true，新任务由应用写 false。提交首条用户消息后立即后台生成标题，只发送首条问题，不等待、不读取助手回复。
- 提交时一次条件更新认领 `title_attempted`、置 `title_generating=true` 并固定 `title_source`、`title_connection_id`、`title_model`。`AiService.generate`
  使用固定目标与模型、问题文本和独立 10 秒超时，生成用量记为 `GENERATE`。
- 失败保持已尝试；成功后只写 `title`、`version` 并清除 `title_generating`，发布 `STATE`，不改 `updated_at`；删除后的任务不命中。失败、超时或无法提交执行时也会清除生成中状态。
- 任务响应新增 `titlePending`。页头标题在生成期间显示共享骨架，标题结果到达后至少等待约 650 毫秒再淡入；失败时骨架结束后恢复原首条消息标题。

## 实际检查

- `./mvnw -q -DskipTests compile`：通过。
- `./mvnw -q -DskipTests test-compile`：通过。
- `./mvnw -q -Dtest=JioTaskTests,ChatTitlesTests,DatabaseIntegrityTests test`：55 项通过。覆盖提交首条消息即生成、等待状态生成、无效标题保留原标题、后续轮次不重复、`titlePending` 生命周期与 V33 默认值。
- 同批追加 `ChatStreamsIntegrationTests`、`ResearchIntegrationTests`、`AiPlanningTests`、`AiInfrastructureTests`、`EnumMigrationTests`：合计 95 项通过，确认任务响应新增字段未影响既有流式、规划与迁移检查。
- V33 在 Testcontainers PostgreSQL 18 的全新数据库和定向升级路径执行通过；数据库当前版本为 33。

## 未验证

- 真实模型的标题长度、语言与主题质量，前端页头骨架的实际节奏、淡入效果与英文回退文案，以及多实例同时提交时的真实竞态。
- V33 在已有生产数据上的执行时长与锁影响；仅通过 Testcontainers PostgreSQL 18 的全新数据库和定向升级路径检查。
