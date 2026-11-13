# 后端优化实施检查（2026-11-13）

## 基线与范围

- 基线：`080d05f2672549e17af1833f16a7cb5a151b7304`（main），应用版本 `0.3.3`。
- 本轮在独立 worktree 实施，保留并行会话提交 `abc9b4f` 的 AI 连接用量、渠道额度查询与 V31 迁移；最终分支为
  `refactor/backend-optimization`。
- 未修改已执行迁移，未执行 Flyway repair / clean / baseline，未连接真实数据库或云端。
- 未改变公开 URL、成功响应主体、分页结构、operationId、版本字段和 SSE 事件名称。

## 配置归属与变量

配置集中在各模块 `internal.config`，由 `@ConfigurationProperties` 绑定并在启动时校验。环境变量通过 `application.yml`
显式映射；业务服务不读取 `Environment`，动态配额覆盖由 `AiLimits` 统一解析。

| 环境变量                                                                  | 属性                              | 默认值 / 约束                                                             |
|---------------------------------------------------------------------------|-----------------------------------|---------------------------------------------------------------------------|
| `AUTH_SIGNING_KEY`                                                        | `app.auth.signing-key`            | 空；提供时 Base64 ≥ 32 字节，prod 必填                                    |
| `AUTH_COOKIE_SECURE`                                                      | `app.auth.cookie-secure`          | true；prod 必须为 true                                                    |
| `AUTH_CLEANUP_ENABLED` / `AUTH_CLEANUP_INTERVAL`                          | `app.auth.cleanup.*`              | true / 1h；周期 ≥ 1m                                                      |
| `GITHUB_OAUTH_*` / `GOOGLE_OAUTH_*`                                       | `app.auth.github/google.*`        | 三项全空表示关闭；部分填写启动失败并列出缺失变量                          |
| `USER_PROFILE_CACHE_ENABLED` / `_NAMESPACE` / `_TTL`                      | `app.identity.profile-cache.*`    | false / `ji:dev` / 60s；TTL 1s–5m，同时约束 Redis TTL、绝对截止时间和回填 |
| `AI_ENCRYPTION_KEY`                                                       | `app.ai.security.encryption-key`  | 空；提供时必须为恰好 32 字节的 Base64                                     |
| `AI_ALLOW_LOCAL_API` / `AI_UPSTREAM_MAX_CONCURRENCY` / `_CONNECT_TIMEOUT` | `app.ai.upstream.*`               | false / 8 / 10s；并发 1–32，连接时限 ≤ 请求时限                           |
| `AI_REQUEST_TIMEOUT`                                                      | `app.ai.upstream.request-timeout` | 120s；1s–120s                                                             |
| `AI_TASK_MAX_CONCURRENCY` / `_POLL_INTERVAL` / `_ACTIVE_TIMEOUT`          | `app.ai.tasks.*`                  | 4 / 1s / 10m；1–16，200ms–30s，活动时限 ≥ 请求时限且 ≤ 10m                |
| `AI_SSE_MAX_CONNECTIONS` / `_PER_USER` / `_HEARTBEAT_INTERVAL`            | `app.ai.stream.*`                 | 64 / 4 / 10s；1–512，单用户 ≤ 实例上限，心跳 1s–15s                       |
| `AI_CHAT_STREAM_ENABLED` / `_NAMESPACE`                                   | `app.ai.stream.*`                 | false；启用时要求 `REDIS_URL` 和合法命名空间                              |
| `AI_RESEARCH_*` / `TAVILY_API_KEY`                                        | `app.ai.research.*`               | 既有默认值；启用但缺少密钥时启动失败                                      |
| `AI_LIMIT_*` / `AI_LIMIT_USER_<UUID>_*`                                   | `app.ai.limits.*` 与 `AiLimits`   | 空值不限额、0 禁用、负数启动失败；用户覆盖键格式在启动时校验              |
| `AI_CLEANUP_ENABLED` / `_INTERVAL`                                        | `app.ai.cleanup.*`                | true / 1h；`APP_AI_CLEANUP_ENABLED` 保留为兼容别名                        |
| `SPRING_DATA_REDIS_CONNECT_TIMEOUT` / `_TIMEOUT`                          | Spring 原生                       | 500ms / 2s                                                                |
| `SPRING_DATASOURCE_HIKARI_*`                                              | Spring 原生                       | prod 最大 5、最小空闲 1，超时沿用 3000/2000ms                             |
| `SPRING_LIFECYCLE_TIMEOUT_PER_SHUTDOWN_PHASE`                             | Spring 原生                       | 20s                                                                       |

配置对象和凭据对象的 `toString()` 对密钥、密码、完整连接串做脱敏；校验失败信息只指出变量名。

## 资源与接口行为

- 任务、上游、SSE、回复保存、Redis 唤醒使用五个具名虚拟线程执行器，由 Spring 管理关闭；业务服务不再创建静态线程池。
- 任务派发先获取本地名额，再按 `status=QUEUED` 条件抢占；执行器拒绝提交时释放名额并把同一仍未推进的操作恢复为 `QUEUED`
  ，不覆盖已停止或已推进状态。
- 两类 SSE 在写出响应前取得实例和用户名额；超限返回 HTTP 429、`AI_STREAM_LIMIT`、`Retry-After: 5`，完成、超时、断开、异常和拒绝提交时名额只释放一次。
- 上游容量拒绝返回 HTTP 503、`AI_UPSTREAM_BUSY`、`Retry-After: 5`，不自动重放模型请求。
- 所有 API 响应增加 `X-Request-ID`；只接受 1–64 位字母、数字、`._-`，其余生成 UUID。ProblemDetail 增加可选 `requestId`；SSE
  与回复保存任务复制并清理关联上下文。
- 全局未处理异常日志只记录 requestId、异常类型和首个调用位置，不输出异常消息、SQL 参数或上游正文。
- 新增低基数指标：任务运行 / 拒绝、上游耗时与容量拒绝、SSE 连接与拒绝、资料缓存命中 / 回源 / 失败、清理耗时与删除量。

## 查询与事务

- 训练历史分页：1 次分页查询 + 1 次当前页 workout ID 的 `workout_set` 聚合，目标 ≤ 3 次；不再读取完整动作快照和全部组实体。
- 计划摘要：1 次计划查询 + 1 次按计划分组的动作计数，目标 ≤ 2 次。
- 训练规划历史仍为最近 90 天、最多 10 次和最多 3 次批量读取；月历继续使用参数化聚合 SQL。
- `TrainingService` 保留兼容门面；计划、训练、历史分别落在 `TrainingPlanService`、`WorkoutService`、`TrainingHistoryQueries`
  的代理入口，`TrainingOperations` 维持用户锁、幂等哈希、版本和事件时间校验。
- `AiService` 保留生成 / 模型校验门面；连接与凭据在 `AiConnections`，每日预占与结算在 `AiQuotaLedger`，渠道额度服务保留
  `AiQuotaService`；真实网络等待仍不持有数据库事务。

## 实际检查

在 `backend` 目录执行（Java 25）：

~~~powershell
.\mvnw.cmd -q -DskipTests test-compile
.\mvnw.cmd -q -DskipTests package
.\mvnw.cmd -q "-Dtest=AiQuotaServiceTests,AiQuotaServiceCacheTests,ConfigurationBindingTests,AiUpstreamTests,OpenCodeCompatibilityTests,AgentReasoningTests,AgentStreamDecoderTests,ChatLiveStreamTests,BufferedChatTextTests,ChatSignalsTests,ChatSubscriptionsTests,AiSseLimitsTests,AiTaskExecutionTests,RequestIdFilterTests,AuthCleanupJobTests,AuthCleanupConfigurationTests,TokenConfigurationTests,GithubOAuthClientTests,GoogleOAuthClientTests,UserProfileCacheTests,TrainingRulesTests,ModularityTests" test
~~~

结果：编译、跳过测试打包和上述定向测试均通过；推送后 GitHub CI（最终提交
`26c1e40`，[运行 43292712208](https://github.com/DaYZ316/Ji/actions/runs/43292712208)）的提交 / 文档 / 版本、后端完整
`verify` 和前端 `pnpm check` 均通过。完整后端测试覆盖配置默认 / 覆盖 / 非法值、三协议编解码与传输、额度缓存、SSE
容量、任务拒绝恢复、请求关联、日志脱敏、缓存降级、训练规则、查询往返上限、数据库迁移和模块边界。`AiUpstream`
协议、图标和本地地址回归未改断言并通过。Java 25 构建已生成 `META-INF/spring-configuration-metadata.json`。

联调过程中修复了完整上下文的三类启动问题：带测试辅助构造器的 Bean 显式标注生产构造器、Spring 改为注入完整 `AiProperties`
而非嵌套记录、显式提供 OAuth `RestClient.Builder`；同时将历史 / 计划摘要的 SQL 断言计入两次认证查询，并将新库迁移版本断言更新为
V31。

前端在 `frontend` 执行 `pnpm typecheck`、`pnpm build` 通过；`pnpm check` 的格式、ESLint、Stylelint、标准和多组页面 / 会话 /
AI 测试通过，在既有 `test:exercises` 的生成 SQL 与实际 SQL 对比处因工作区 CRLF/LF 不一致失败（与本次代码无关），随后单独完成类型检查与构建。推送后
GitHub CI 的 Linux 前端检查已完整通过。

## 未执行 / 待验证

- 本机 Docker 不可用，本地未运行 Testcontainers PostgreSQL / Redis 集成测试；同一提交的 CI 已运行完整 `verify` 并通过。
- 未在隔离数据集执行 10 / 100 / 1000 次训练的 `EXPLAIN ANALYZE`、往返耗时或 P95 对照；查询次数由代码路径和集成测试断言约束，真实数据规模证据待
  CI / 人工环境补齐。
- 未验证真实模型、Tavily、渠道额度接口、真实 SSE 代理链路、关闭时网络取消、生产连接池和数据库迁移内容；Render
  健康与新版请求头已核对，但不能替代真实业务验收。
- 本机 `pnpm check` 的练习导入检查受工作区 CRLF/LF 影响未整体通过；同一提交的 Linux CI 前端完整检查已通过。浏览器交互仍由用户验收。

## 提交与回退

本分支提交：`eb5af02`（配置与资源）、`658a065`（AI 传输 / codec / 图标）、`9a19478`（AI 连接与额度）、`8e7c2ac`（训练拆分与聚合）、
`43efa00`（请求关联、容量错误与指标）、`1425d43`（前端 Retry-After）、`209873d`（Boot 4.1.2）、`27185ab`（合并并行 AI 用量与 V31）、
`2b1a951`（多构造器注入）、`11b4fff`（完整配置注入）、`44fea70`（OAuth RestClient.Builder）、`2e546a4`（测试断言对齐）、`5ffbfdb`
（部署记录）、`26c1e40`（配置元数据）。

推送后 Render `ji-backend-1wzy` 的 `/actuator/health/liveness` 与 `/actuator/health` 均返回 HTTP 200 / UP，响应已带
`X-Request-ID`，可确认新版本已在运行；Render 控制台未提供 API 访问，未直接读取到确切部署 SHA，不能把健康检查等同于完整业务验收。GitHub
提交状态中的 Vercel 为 success；页面体验仍由用户验收。

回退应用可回退到这些提交之前；V31 已随并行提交存在，应用回退不等于数据库回退。不要删除迁移、清理真实数据或使用 Flyway
clean。环境变量回退时恢复上一组有效值并重新部署。
