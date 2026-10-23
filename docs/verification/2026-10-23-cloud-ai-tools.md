# 2026-10-23 官方 Skill 与 MCP 核验

## 范围

在已有 0.0.2 免费云端部署基础上，接入 Render、Vercel、Supabase 官方 AI 工具并核对部署指导。操作前 Git 工作区干净，HEAD 为 83de778a77a5143d1c54f5aabb2397b171f9cee5。
本轮只修改文档和本机 AI 工具设置，不变更应用版本、云端资源、数据库结构或部署。

## 安装与认证

- 按[工具说明](../cloud-ai-tools.md)安装 12 个相关官方 Skill，位置为本机 Codex 全局 skills 目录；没有把 Skill 副本加入应用仓库。
- 来源为 render-oss/skills、vercel/vercel-plugin、supabase/agent-skills。安装使用 main，核验时上游 HEAD 分别为 8675173fe30232384d51c8763d1eea4db0350419、89e9ab9e4a15de0b18f3df6bc89d29152a00ff1b、c9be0e931b7930f7d02126d04774d904c381e7d7；未建立自动更新任务。
- 三个服务器均已注册、enabled=true，Codex CLI 认证状态均为 o_auth；三个 OAuth 流程都返回 Successfully logged in。
- Render 初次缺少官方 client ID 时 DCR 失败；依据官方 Markdown 文档增加 --oauth-client-id codex 后成功。
- Supabase 限定 project_ref=harokszvgzgudchrymad、read_only=true、features=database,docs,debugging。OAuth 授权本身的范围与 URL 限制不是同一回事。
- 当前会话工具目录没有动态出现三家 MCP 工具，尚未通过 MCP 读取服务、数据库或日志。下一轮加载或重启后须完成只读调用验收；不能把认证状态当作数据访问验证。

## 官方资料核对与补漏

已阅读官方 Skill、MCP 文档、Render 部署及健康检查文档、Supabase Spring Boot、Data API 安全和备份说明，并扫描 Supabase changelog。当前仅使用 JDBC，近期 HTTP API TLS cipher 调整不要求本应用修改 SDK。

| 项目 | 核对结论与处理 |
| --- | --- |
| Docker 与端口 | 已有多阶段构建、非 root、直接 Java 入口、0.0.0.0 与 PORT 支持，保留 |
| 数据库连接 | Session pooler 5432、SSL、独立 schema、Hikari 池符合当前长连接 ORM 用法，保留 |
| 健康检查 | 保留已确认的存活探针策略；明确平台存活不代表数据库可用，验收仍检查整体健康 |
| Vercel | 保留静态配置、同源代理、Vite 和人工部署；不引入 Next.js 或新的自动部署流水线 |
| 迁移职责 | 补充 Flyway 独占 ji 结构管理，不执行 Skill 的 Supabase migration/db pull 流程，也不改 ddl-auto=update |
| 免费备份 | 补充手工导出、离线保存和独立测试库恢复要求；未执行真实备份或恢复演练 |
| 账号权限 | 明确当前 postgres 项目账号不是最小权限运行账号；拆分迁移/运行账号列为接入真实数据前的工作，未更换凭据 |
| 配置生效 | 补充 Render Restart service 不应用尚未部署的新环境变量，需创建新部署 |

不为尚未实现的业务创建表、RLS policy、账号、会员数据或监控付费集成。ji 的实际 Data API 暴露配置、权限与 advisories 尚待新 MCP 工具加载后核验。

## 本轮线上 HTTP 复查

对 https://frontend-rho-hazel-40.vercel.app 发起无 Cookie 的真实 HTTP 请求：

| 路径 | 结果 |
| --- | --- |
| / | 200，HTML |
| /actuator/health | 200，Actuator JSON，status=UP |
| /actuator/health/liveness | 200，Actuator JSON，status=UP |
| /api/v1/plans | 401，application/problem+json，Authentication is required |
| /training/history | 200，SPA HTML 回退 |

这些请求验证当前线上状态，不等同于重新部署、浏览器交互验收、冷启动演练或直接 SQL 检查。之前部署的完整证据见[部署验收](2026-10-23-cloud-deployment.md)。

## 本地检查

- 12 个 SKILL.md 均存在并带有元数据头。
- 文档链接检查通过：16 份 Markdown。
- 版本一致性检查通过：0.0.2；工具测试 7/7 通过；git diff --check 通过。
- 本轮仅修改文档，没有重跑应用构建或后端集成测试。
- agent-reach 的 Exa 搜索后端未配置，改用官方文档与公开仓库 API 核实；本机 PATH 无 conda，未完成 agent-reach 更新检查。
