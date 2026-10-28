# 路线图与当前状态

本文只维护实现与验证进度；产品范围见[产品说明](product.md)，技术决策见[架构约定](architecture.md)。

| 里程碑或模块 | 实现状态 | 验证状态 |
| --- | --- | --- |
| 网页、后端、数据库与最小首页框架 | 已实现 | 本地验收通过，见历史记录 |
| Git、AI 协作文档及版本发布工具 | 工具与文档已实现，仓库发布按流程执行 | 本地检查通过；远端以对应提交的 Actions 为准 |
| Render、Vercel 与 Supabase 部署基础 | 已部署到开发期免费云端环境 | 基础页面、数据库连接、同源代理及入口限制通过；休眠恢复等边界见[部署验收记录](verification/2026-10-23-cloud-deployment.md) |
| Java 25、MyBatis-Plus 与后端业务模块边界 | 已实现，main 自动部署 | 本地结果见[后端模块化验收](verification/2026-10-23-backend-modernization.md)和[包命名验收](verification/2026-10-23-package-naming.md)；云端须按实际提交核验 |
| 手动训练规划、按组记录、历史 | 计划中，目标 0.2.0 | 未验证 |
| 动作库、收藏、个人动作及系统动作管理 | 本地实现；初始 705 条动作，130 张 WebP 覆盖 87 条动作；训练记录尚未实现 | 生产构建及定向静态检查通过；CI 回归已编写，数据库、浏览器与用户验收待完成，见[动作库记录](verification/2026-10-27-exercises.md) |
| 自建账号、Token 校验与续期、退出和修改密码 | 已实现，0.1.0 已部署 | [本地验收](verification/2026-10-23-account-membership.md)与[云端账号闭环](verification/2026-10-23-account-cloud-deployment.md)通过 |
| GitHub OAuth 登录 | 本地实现，含 V5 通用身份、绑定 / 覆盖 / 解绑与历史密码补设；GitHub 双回调及本机凭据已配置，云端待配置 | 后端跳过测试打包、前端类型及针对性静态检查通过；回归未运行，真实授权与云端未验收，见[绑定记录](verification/2026-10-27-oauth-bindings.md) |
| 两档会员等级、订阅记录和服务端资格判断 | 已实现并部署 | 本地自动化、命令与页面联调通过；云端普通用户展示通过，云端运维等级变更未执行；具体业务权益未实现 |
| 管理员身份与只读用户列表 | 已实现，main 自动部署 | 本地测试、构建与浏览器范围见[管理员验收](verification/2026-10-23-admin-users.md)；云端管理员流程须单独验收 |
| 用户资料、身体档案与普通用户启停 | 已实现，含 Flyway V3，随 0.1.5 推送 | 前端 check 与后端 16 项非 Docker 测试通过；数据库迁移、HTTP 集成与并发验证交由 CI，用户验收待反馈；见[用户模块记录](verification/2026-10-26-user-module.md) |
| 全站视觉、响应式与本地字体 | 按用户配色、Stitch 构图及 Lusion 参数参考落实[视觉方案](visual-design.md)，随 0.1.2 推送部署 | 当前样式与覆盖范围见[Lusion 变量验收](verification/2026-10-24-lusion-tokens.md)，此前账号回归见[Stitch 视觉验收](verification/2026-10-24-stitch-design.md)，0.1.2 部署证据见[国际化验收](verification/2026-10-25-internationalization.md)，最终视觉验收由用户进行 |
| 中英文国际化框架 | 公共区域、404 和后端双语错误已实现并部署，其他正文逐步迁移 | 0.1.2 的 CI 与双平台部署已核对，用户功能验收待反馈；见[国际化验收](verification/2026-10-25-internationalization.md) |
| 饮食规划与记录 | 后续规划 | 未验证 |
| AI、第三方 API 授权 | 后续规划 | 未验证 |
| 离线同步及各平台安装包 | 后续规划 | 未验证 |

当前基础版本为[VERSION](../VERSION)所声明的版本，不代表业务功能已经完成。
J-postgres 已接入；J-redis 已纳入项目 Compose，尚未接入应用。Nacos、RabbitMQ、Kafka 未接入项目。

账号与会员框架版本为 0.1.0。下一阶段先明确 0.2.0 训练功能的数据结构与验收标准，再开发业务。
当前无需确认的业务字段不提前设计；遇到会改变功能范围或兼容性的选择时先记录并澄清。
文档入口见[核心目录](../AGENTS.md)。
