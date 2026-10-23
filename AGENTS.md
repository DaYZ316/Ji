# 迹：AI 协作核心目录

本文件是项目协作的统一入口。先确认当前任务，再按下表读取相关文档，不必每次加载全部文档。
文档使用通用 Markdown，不依赖特定 AI、编辑器或会话历史。

## 项目摘要

迹是训练与饮食规划记录应用。已完成 React 网页、Spring Boot 后端、PostgreSQL 工程基础，以及通过本地与云端验证的 0.1.0 账号登录闭环与两档会员框架。当前代码版本为 0.1.1；新提交的云端状态须按实际部署核验。
训练、饮食与具体会员业务权益尚未实现。后端已升级 Java 25、MyBatis-Plus Java Lambda 数据访问，并接入 Spring Modulith 架构检查；根包 io.github.dayz316.ji，按业务模块及 controller/service/mapper/entity 等分层组织模块化单体。本地结果见独立验收记录，推送 main 按现有配置自动部署。J-postgres 已接入，J-redis 已纳入项目 Compose，尚未接入应用。

## 四项原则

1. 编码前思考：说明假设与权衡。发现歧义先核验代码和配置，无法判断时询问用户。
2. 简洁优先：只实现已要求的能力，不为尚未出现的需求增加抽象、依赖或配置。
3. 精准修改：每项修改都对应当前目标；保留无关的现有改动，只清理本次造成的遗留。
4. 目标驱动：先明确成功标准；缺陷先复现，修改后执行对应检查，区分静态检查、构建与真实运行验证。

## 按任务阅读

| 任务 | 主要文档 |
| --- | --- |
| 品牌配色与图标 | [品牌规范](docs/brand.md)、[品牌接入记录](docs/verification/2026-10-23-brand.md) |
| 理解产品、确认本次范围 | [产品说明](docs/product.md)、[路线图](docs/roadmap.md) |
| 管理员与用户列表验收 | [2026-10-23 管理员验收](docs/verification/2026-10-23-admin-users.md) |
| 账号认证、会员规则与运维 | [账号与会员](docs/account-membership.md) |
| 修改模块、接口或存储 | [架构约定](docs/architecture.md) |
| Java 25、业务包结构与模块依赖验收 | [2026-10-23 后端模块化验收](docs/verification/2026-10-23-backend-modernization.md) |
| 后端根包与分层包命名规范 | [架构约定](docs/architecture.md)、[2026-10-23 包命名验收](docs/verification/2026-10-23-package-naming.md) |
| 启动项目、调整环境与 Docker | [开发环境](docs/development.md) |
| 使用云平台 Skill、MCP 与核对部署 | [云平台 AI 工具](docs/cloud-ai-tools.md) |
| 提交、分支或 PR | [Git 协作](docs/git-workflow.md) |
| 修改版本、更新日志或发布 | [版本管理](docs/versioning.md) |
| 测试、验收与结果记录 | [测试说明](docs/testing.md) |
| 查看账号与会员本地验收 | [2026-10-23 账号与会员验收](docs/verification/2026-10-23-account-membership.md) |
| 查看 0.1.0 账号与会员云端验收 | [2026-10-23 账号与会员部署验收](docs/verification/2026-10-23-account-cloud-deployment.md) |
| 查看已执行的框架验收 | [2026-10-23 框架验收](docs/verification/2026-10-23-framework.md) |
| 查看版本工具与 Redis 归属验收 | [2026-10-23 协作基线验收](docs/verification/2026-10-23-release-baseline.md) |
| 查看 Render、Vercel 与 Supabase 部署验收 | [2026-10-23 部署验收](docs/verification/2026-10-23-cloud-deployment.md) |
| 查看官方 Skill 与 MCP 接入核验 | [2026-10-23 AI 工具核验](docs/verification/2026-10-23-cloud-ai-tools.md) |

## 协作与维护

- 当前实现事实以代码、配置及实际检查结果核验；产品目标以用户确认的需求为准。发现不一致时明确指出。
- 标清已实现、已验证、计划中和待确认，不把方案、模拟结果或构建成功写成业务验收。
- 一项信息只在一个主题文档中主要维护，其他位置链接引用；变更相关行为时同步对应文档。
- 提交、PR 和发布说明使用中文，遵循 Git 协作文档。必要技术名称与代码符号保留原文。
- VERSION 是版本唯一依据。发布必须由人工触发，使用检查通过的确切提交，不能覆盖已发布版本。
- 不提交实际 .env、密钥、日志、临时文件、依赖目录、构建产物或数据库数据。
- 新增文档须加入本目录的对应入口，保留有效相对链接；验收记录按日期独立保存。
