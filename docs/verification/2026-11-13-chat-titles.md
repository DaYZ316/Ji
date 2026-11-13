# 会话标题自动生成检查（2026-11-13）

## 基线与范围

- 基线：`dba4037`（main）及工作区中其他会话已有的未提交改动；本轮只新增标题生成、V32 迁移和相关测试，并保留无关改动。
- 未修改已执行迁移，未执行 Flyway repair / clean / baseline，未连接真实模型、云端数据库或部署环境。
- 前端页头与历史列表的显示效果、真实供应商标题质量及多实例并发仍需用户和后续环境验收。

## 实现与数据

- 仅 `AGENT=2` 小迹对话参与；`title_attempted` 历史默认 true，新任务由应用写 false。首轮首次模型请求前固定 `title_source`、
  `title_connection_id`、`title_model`。
- 首轮最终回复或等待回答 / 确认 / 页面跳转时提交后台标题任务；空回复、失败和停止不提交。`AiService.generate` 使用固定目标和独立 10 秒超时，生成用量记为 `GENERATE`。
- 条件更新认领 `title_attempted`，失败保持已尝试；成功后只写 `title`、`version` 并发布 `STATE`，不改 `updated_at`；删除后的任务不命中。

## 实际检查

- `./mvnw -q -DskipTests compile`：通过。
- `./mvnw -q -DskipTests test-compile`：通过。
- `./mvnw -q -Dtest=JioTaskTests test`：44 项通过，含首轮生成一次、等待状态生成、空回复不生成、后续轮次不重复和标记初始化。
- `./mvnw -q -Dtest='ChatStreamsIntegrationTests,ResearchIntegrationTests,AiPlanningTests,AiInfrastructureTests,DatabaseIntegrityTests,EnumMigrationTests' test`：
  47 项通过；V32 迁移将历史任务标记为已处理，并校验固定目标字段约束。
- `./mvnw -q -Dtest=ChatTitlesTests test`：标题清理与无效输出边界通过。

## 未验证

- 真实模型的标题长度、语言与主题质量，前端页头 / 历史列表收到 `STATE` 后的实际刷新，以及多实例同时回调时的真实竞态。
- V32 在已有生产数据上的执行时长与锁影响；仅通过 Testcontainers PostgreSQL 18 的全新数据库和定向升级路径检查。
