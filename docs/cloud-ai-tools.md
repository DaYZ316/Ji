# 云平台 AI 工具

本项目开发阶段使用免费云资源，部署步骤统一见[开发环境](development.md)。本文维护官方工具来源、接入方式和项目适用边界；本机安装与连接状态在使用时核验。

## 官方来源与本机安装

| 平台     | 官方 Skill 来源                                                                                                                          | 官方 MCP                                                                                |
|----------|------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|
| Render   | [render-oss/skills](https://github.com/render-oss/skills)，见[安装说明](https://render.com/docs/llm-support)                             | [接入说明](https://render.com/docs/mcp-server)，https://mcp.render.com/mcp              |
| Vercel   | [vercel/vercel-plugin](https://github.com/vercel/vercel-plugin)，见[官方插件说明](https://vercel.com/docs/agent-resources/vercel-plugin) | [接入说明](https://vercel.com/docs/agent-resources/vercel-mcp)，https://mcp.vercel.com  |
| Supabase | [supabase/agent-skills](https://github.com/supabase/agent-skills)，见[安装说明](https://supabase.com/docs/guides/ai-tools/ai-skills)     | [接入说明](https://supabase.com/docs/guides/ai-tools/mcp)，https://mcp.supabase.com/mcp |

Skill 是操作指导，MCP 是访问平台的工具接口；安装 Skill 不等于完成账户授权。远程 MCP 由官方托管，无需在应用容器中安装服务器。
本机使用 Codex 的全局 skills 目录和 MCP 配置，避免向应用添加运行依赖、凭据或不必要的插件钩子。这些本机设置不会随 Git
克隆自动安装。

已选择与当前部署相关的 12 个 Skill：

- Render：render-mcp、render-docker、render-web-services、render-debug、render-monitor、render-env-vars。
- Vercel：deployments-cicd（目录名 vercel-deployments-cicd）、vercel-cli、env-vars、verification。
- Supabase：supabase、supabase-postgres-best-practices。

后续安装和更新只从上表官方仓库获取；使用 Codex 的 skill-installer 安装指定目录，保留官方内容，不执行示例中的资源创建命令。新增
Skill 在下一轮会话加载，必要时重启客户端。

## MCP 注册和授权

Codex 支持 HTTP MCP 和浏览器 OAuth，见[官方命令说明](https://learn.chatgpt.com/docs/developer-commands)
。以下命令仅注册客户端；首次运行会打开官方授权页面：

~~~sh
codex mcp add render --url https://mcp.render.com/mcp --oauth-client-id codex
codex mcp add vercel --url https://mcp.vercel.com
codex mcp add supabase --url 'https://mcp.supabase.com/mcp?project_ref=harokszvgzgudchrymad&read_only=true&features=database,docs,debugging'
~~~

Render 需要官方指定的 codex client ID；遗漏时可能报 Dynamic client registration not supported。Supabase
参数限定当前项目、只读数据库查询和所需功能组，不启用项目创建、分支或 Edge Functions。
OAuth 授权范围可能比 MCP URL 启用的工具范围更广；read_only=true 限制当前 MCP 连接的数据库操作，不代表 OAuth 授权本身只有读取权限。

不要打印整个 MCP 配置或凭据文件来排错。核对状态时只显示服务器名、URL、启用状态和认证状态，禁止输出 token、Authorization
header 或其他密钥。
认证成功后，需要客户端重新加载工具目录，再执行一次平台只读查询，不能把 OAuth 成功当作工具调用成功。

## 项目适用边界

- 先读取当前工具清单和参数，再读取目标项目、部署和日志；不凭记忆猜测工具名。Render 先核对当前 workspace；目标仍是现有
  ji-backend，不能因名称相似操作其他服务。
- Render 工作区（2026-11-15 用户确认）：原 `My Workspace` 已更名为 `Ji`，ID 为 `tea-dbdbrb0ae00c73fkmc80`。后续 Ji 任务直接使用此工作区，在工具调用中显式传入 `workspaceId`，无需重复询问选择；后端服务 ID 为 `srv-dbdcfunb9u1s7397c9eg`。
- 使用 Vercel frontend 项目和当前部署，保留保护设置；公众验收使用开发环境验收记录中的公开生产域名，受保护的部署 URL
  不能作为匿名可访问证据。
- Supabase 先读取结构和 advisories，仅查询必要元数据，避免无目的读取用户行数据。数据库迁移继续使用 Flyway，不能照搬 Skill 的
  Supabase CLI 迁移流程。
- 维持当前 Java/Spring Boot、React/Vite 架构；不套用 Next.js、Supabase Auth、SSR 或前端 SDK 示例。Supabase 的 public schema
  默认 Data API 规则不能替代对 ji 的暴露范围检查。
- 现有池模式为 Session pooler 5432、Hikari 最大 5；不直接套用面向无状态函数的 Transaction pooler 建议。运行账号权限与备份要求见开发环境文档。
- MCP 可用不表示授权升级套餐或创建付费资源。继续免费；开发阶段 Vercel 与 Render 的 Git 自动部署按开发环境文档执行，工具接入本身不授权扩容、付费资源或正式
  Release。

## 后续只读核验

客户端加载新 MCP 工具后，依次确认：

1. Render 目标 workspace、Free 实例、当前 live 部署、确切 SHA、健康路径与近期错误日志。
2. Vercel frontend 的 Ready 部署、SHA、公开域名、项目访问范围与环境变量名称；不读取秘密值。
3. Supabase 当前项目、PostgreSQL 版本、ji 中的表、Flyway 历史表和安全 advisories；确认 ji 没有加入 Data API 暴露列表。MCP
   未提供的平台设置使用控制台核对。

认证失败时在官方页面重新认证；不把数据库密码用作 MCP token，也不复制浏览器 Cookie 作为替代认证。
