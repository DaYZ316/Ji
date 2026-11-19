# 会员 AI 权益与月度积分检查（2026-11-19）

## 基线与范围

- 基线：`2478afd8`（main）及工作区中的本轮未提交改动。
- 本轮新增 V36 迁移、Free / Go / Plus 的 AI 拦截与积分账本、方案接口及页面入口控制；未改支付、价格、订阅开通流程或真实供应商配置。
- 未连接真实订阅后台、支付渠道或供应商，未部署；真实订阅开通、页面效果与生产迁移仍待用户和部署环境验收。

## 实现要点

- `AiAccess` 每次从数据库读取当前订阅与账号角色：Free 拒绝全部用户 AI 调用，Go 仅允许官方来源，Plus 允许自定义渠道；管理员维护官方渠道时保留例外。
- 官方来源按订阅月记录积分：窗口锚定当前生效订阅的 `startsAt`，按 `Asia/Shanghai` 滚动，短月按日历截断；请求前占 1 分，响应后按已知 Token 补差，BYOK 不扣积分。
- 小迹任务与旧规划会话创建前检查方案；`GET /api/v1/ai/plan` 与设置响应的 `plan` 返回等级、权益、积分和窗口。V36 为 `ai_daily_usage` 增加非负 `points` 列。
- 前端显示 Free / Go / Plus，AI 设置增加方案卡与剩余积分；Free 隐藏小迹与训练调整入口，Go 隐藏新增自定义渠道入口。

## 管理员调整会员等级

- 新增 `PUT /api/v1/admin/users/{id}/membership`，仅 ADMIN、保留 CSRF；Free 撤销 ACTIVE / SCHEDULED 订阅，Go / Plus 立即生效并保留仍在有效期内的到期时间。
- 用户详情页增加 Free / Go / Plus 选择与保存按钮；切到 Free 时提示撤销订阅与 AI 权益。用户列表未增加行内编辑。
- `AccountFlowTests.adminChangesMembershipTierAndFreeRevokesTheSubscription` 覆盖普通用户 403、升级保留到期、Free 撤销、非法等级 400 与不存在用户 404；同时补充安全规则允许该 PUT 路径。

## 实际检查

- `./mvnw -q -DskipTests compile`：通过。
- `./mvnw -q -DskipTests test-compile`：通过。
- `./mvnw -q -Dtest=AiPointsTests,ConfigurationBindingTests test`：9 项通过。
- `./mvnw -q -Dtest=AiMembershipTests test`：3 项通过；覆盖 Free 403、Go 官方积分耗尽 429 与 BYOK 403、Plus 自定义渠道且不扣官方积分。
- `./mvnw -q -Dtest=AiInfrastructureTests,AiPlanningTests,JioTaskTests,OfficialAiTests,AiQuotaServiceTests,AiQuotaServiceCacheTests test`：104 项通过；更新测试账号为会员后，既有额度、规划、Agent、官方渠道与供应商额度解析回归无失败。
- `./mvnw -q -Dtest=AccountFlowTests test`：12 项通过；覆盖管理员调整会员等级、保留到期、Free 撤销、权限与错误边界。
- Testcontainers PostgreSQL 18 全新数据库执行至 V36 通过；定向测试使用同一容器。
- 前端：`tsc -p tsconfig.app.json --noEmit`、ESLint、Stylelint 与 Prettier 通过；完整 `pnpm check`（格式、静态检查、标准 / 国际化 / 页面测试与生产构建）通过。
- 后端完整 `./mvnw --batch-mode --no-transfer-progress verify` 通过：366 项测试，0 失败，2 跳过；本地检查时临时移开 `backend/.env`，避免 `AUTH_COOKIE_SECURE=false` 影响 prod 配置测试。
- `AiMembershipTests` 与 `ResearchIntegrationTests` 增加 `@DirtiesContext(AFTER_CLASS)`，在独立上下文结束后释放 Hikari 连接池，避免整套测试累积到 PostgreSQL 连接上限；不提高数据库或应用连接上限。
- `feedbackPages` 测试的 i18n mock 补充 `i18n` 导出，匹配 AI 设置新增的等级名称依赖；仅测试替身变化。
- 工具检查：`node --test scripts/tooling.test.mjs`、`scripts/check-docs.mjs`、`scripts/version.mjs check` 通过；`check-commit --ci` 需要 GitHub 事件文件，本地由提交后 CI 执行。

## 未验证

- 真实订阅开通 / 到期与跨月窗口，真实供应商返回的 Token 与积分消耗，以及高并发下窗口末次请求的短暂超预算。
- V36 在已有生产数据上的执行时长与锁影响；仅检查全新测试数据库。
- 页面方案卡、入口隐藏、明暗主题、窄屏与键盘操作由用户本地验收。
- 部署后的接口 403 / 429 文案、真实管理员官方渠道维护与积分展示。
