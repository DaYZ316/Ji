# AI 三协议与模型发现检查（2026-11-11）

代码范围为本轮未提交工作区，版本保持 0.3.2。执行环境为 macOS、Java 25.0.5、Node 24.22.1、Docker Desktop 29.8.0；后端集成测试使用 Testcontainers PostgreSQL 18.6。以下检查不能证明真实供应商、真实 OpenCode 套餐或浏览器页面可用。

## 已执行

- `./mvnw -Dtest=AiUpstreamTests test`：17 项通过。受控 HTTP 服务覆盖 Chat Completions 回归、Responses 与 Anthropic Messages 的非流式工具往返、流式文字与工具参数分片、认证头、独立模型目录地址、Token 用量、截断与错误分类；OpenCode 风格的生成前缀与目录地址分离。
- `./mvnw -Dtest=AiInfrastructureTests test`：8 项通过。覆盖预览接口的登录 / CSRF、新增前获取模型、编辑复用同源密钥、跨来源拒绝复用、用户隔离、模型协议提示、协议变化清除测试结果及原有额度 / 加密 / 图标回归。
- `./mvnw -Dtest=DatabaseIntegrityTests test`：5 项通过。V29 为旧连接保留默认 `provider=custom`、`protocol=0`（Chat Completions）与空目录；新行使用默认值；非法协议与超长供应商被拒绝。
- `./mvnw -Dtest=AiPlanningTests,JioTaskTests,AgentStreamDecoderTests test`：13 + 38 + 3 项通过。原 Chat Completions 的规划、Agent 流式、工具调用、停止和既有测试替身路径未回归。
- 前端 `pnpm typecheck`、`pnpm test:i18n`（12 项）、改动文件 ESLint / Stylelint / Prettier 检查通过。未执行完整 `pnpm check` 或生产构建。

## 未验证

- 真实 OpenAI Responses、Anthropic Messages、OpenCode Zen / Go 调用，以及真实供应商的错误文案、限流和套餐权限。
- 新增页面的获取模型、手动模型、取消与迟到响应、展开设置和双主题下的实际浏览器体验；按项目分工由用户本地验收。
- 完整后端 `mvnw verify`、CI、Render / Vercel 部署及迁移后的真实数据库；V29 只在新库和隔离升级 schema 中验证。
- OpenCode Go 的健身用途授权。官方将其定位为编程 Agent，协议兼容不能替代平台确认，也不使用伪装客户端绕过限制。
