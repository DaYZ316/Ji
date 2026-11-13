# AI 三协议与模型发现检查（2026-11-11）

代码范围为提交 `3e3454b`（在本轮工作区完成并推送），版本保持 0.3.2。执行环境为 macOS、Java 25.0.5、Node 24.22.1、Docker Desktop
29.8.0；后端集成测试使用 Testcontainers PostgreSQL 18.6。以下检查不能证明真实供应商、真实 OpenCode 套餐或浏览器页面可用。

## 已执行

- `./mvnw -Dtest=OpenCodeCompatibilityTests,AiUpstreamTests test`：4 + 17 项通过。新增用例覆盖 `/zen/go`、`/go`
  与已带版本前缀的端点归一，官方 Go / Zen 与 `/zen/go` 的目录地址，非 OpenCode 域名和相似域名不受影响，`[1M]` 只在 OpenCode
  连接上移除，以及会话 ID 按用户 / 对话稳定且不暴露用户标识；原有协议、流式、认证头与错误分类回归保持通过。
- `./mvnw -Dtest=AiInfrastructureTests test`：9 项通过。新增覆盖用户报告的 `https://opencode.ai/go` 预览：接口前缀归一到
  `/zen/go/v1`、目录为 `/zen/go/v1/models`、页面回填字段正确；保存时移除 `[1M]`；连接测试走带 `x-opencode-session`
  的重载。原有登录 / CSRF、编辑复用同源密钥、跨来源拒绝、用户隔离、模型协议提示、测试结果失效及额度 / 加密 / 图标回归保持通过。
- `./mvnw -Dtest=DatabaseIntegrityTests test`：5 项通过。V29 为旧连接保留默认 `provider=custom`、`protocol=0`（Chat
  Completions）与空目录；新行使用默认值；非法协议与超长供应商被拒绝。
- `./mvnw -Dtest=AiPlanningTests,JioTaskTests,AgentStreamDecoderTests test`：13 + 38 + 3 项通过。原 Chat Completions
  的规划、Agent 流式、工具调用、停止和既有测试替身路径未回归。
- 对 OpenCode 公开端点做了不带有效密钥的路径探测：`GET /inference/go/v1/models`、`/zen/go/v1/models`、
  `/inference/v1/models` 均返回 200 JSON；`POST /zen/go/v1/messages` 与 `/inference/go/anthropic/v1/messages` 缺少
  `x-opencode-session` 时返回 400 `MissingSessionID`，携带随机 UUID 后变为 401 `Invalid credential`；
  `/zen/go/v1/chat/completions` 与 `/zen/go/v1/responses` 也进入认证阶段。该结果只证明路径和必需头被接受，不证明套餐授权、额度或真实生成。
- 前端 `pnpm typecheck`、`pnpm test:i18n`（12 项）、改动文件 ESLint / Stylelint / Prettier 检查通过。未在本地执行完整
  `pnpm check` 或生产构建。
- GitHub CI 在 `3e3454b` 上通过：提交 / 文档 / 版本、前端 `pnpm check` 与生产构建、后端 `mvnw verify` 均成功。该结果对应云端
  CI，不替代本地完整套件或真实运行。

## 未验证

- 使用真实密钥完成 OpenCode Go 的连接测试、普通生成、规划、小迹流式工具调用，以及真实 OpenAI Responses、Anthropic
  Messages、OpenCode Zen / Go 的错误文案、限流和套餐权限。
- 新增页面的获取模型、手动模型、取消与迟到响应、展开设置和双主题下的实际浏览器体验；按项目分工由用户本地验收。
- Render / Vercel 是否部署到 `3e3454b`：本会话没有两个平台的凭据或 MCP 工具，只能确认公开前端与后端健康接口可访问，不能把响应正常当作该提交已上线。V29
  只在新库和隔离升级 schema 中验证。
- OpenCode Go 的健身用途授权。官方将其定位为编程 Agent，协议兼容不能替代平台确认，也不使用伪装客户端绕过限制。
