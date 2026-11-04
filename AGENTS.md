# 迹：AI 协作核心目录

本文件是项目协作的统一入口。先确认当前任务，再按下表读取相关文档，不必每次加载全部文档。
文档使用通用 Markdown，不依赖特定 AI、编辑器或会话历史。
每次任务开始与结束均执行[AI 协作与经验沉淀](docs/ai-collaboration.md)：开始时读取相关偏好和策略，结束时检查本次新增经验并写回对应文档。

## 项目摘要

迹是训练与饮食规划记录应用。已完成 React 网页、Spring Boot 后端、PostgreSQL 工程基础，以及通过本地与云端验证的 0.1.0 账号登录闭环与两档会员框架。当前版本以 VERSION 为准；新提交的云端状态须按实际部署核验。
动作库、手动训练计划、逐组执行、间歇计时与历史页面已在代码中实现；训练功能的实际验证与部署状态见独立记录，饮食与具体会员业务权益尚未实现。后端使用 Java 25、MyBatis-Plus 与 Spring Modulith，根包 io.github.dayz316.ji，按业务模块及 controller/service/mapper/entity 分层。推送 main 按现有配置自动部署；J-postgres、J-redis 与可选云端资料缓存的环境规则见开发文档。

## 四项原则

1. 编码前思考：说明假设与权衡。发现歧义先核验代码和配置，无法判断时询问用户。
2. 简洁优先：只实现已要求的能力，不为尚未出现的需求增加抽象、依赖或配置。
3. 精准修改：每项修改都对应当前目标；保留无关的现有改动，只清理本次造成的遗留。
4. 目标驱动：先明确成功标准；缺陷先复现，修改后执行对应检查，区分静态检查、构建与真实运行验证。

## 按任务阅读

| 任务 | 主要文档 |
| --- | --- |
| 训练计划、逐组记录、间歇计时、暂停恢复与历史 | [训练模块](docs/training.md)、[2026-11-03 训练实现与验证](docs/verification/2026-11-03-training.md) |
| 官方与个人动作分表、复制标签与源动作链接 | [动作分库存储](docs/exercises.md#官方与个人分库存储v20)、[迁移说明](backend/src/main/resources/db/migration/README.md#动作分库与训练v20v21) |
| 每次任务的经验沉淀、用户开发偏好与验证策略 | [AI 协作与经验沉淀](docs/ai-collaboration.md)、[测试说明](docs/testing.md) |
| 前端目录、代码规范、样式工程与 AI 工作方式 | [前端协作入口](frontend/AGENTS.md)、[前端工程规范](docs/frontend-standards.md)、[2026-10-25 前端规范验收](docs/verification/2026-10-25-frontend-standards.md) |
| 项目 UI 审美 skill；新建或重做页面前的风格总纲 | [Ji 页面审美](skills/ji-ui-aesthetic/SKILL.md)、[UI 风格总纲](skills/ji-ui-aesthetic/references/style-guide.md)、[页面模式](skills/ji-ui-aesthetic/references/page-patterns.md)、[审美验收](skills/ji-ui-aesthetic/references/verification.md) |
| 国际化、语言资源与双语错误 | [国际化架构](docs/internationalization.md)、[2026-10-25 国际化验收](docs/verification/2026-10-25-internationalization.md) |
| 品牌配色与图标 | [品牌规范](docs/brand.md)、[2026-10-25 图片清理验收](docs/verification/2026-10-25-brand-assets-cleanup.md)、[2026-10-25 Logo 轮廓验收](docs/verification/2026-10-25-logo-contour.md)、[2026-10-25 主题图标验收](docs/verification/2026-10-25-theme-icon.md)、[品牌接入记录](docs/verification/2026-10-23-brand.md) |
| 全局加载、轨迹图标与等待反馈 | [加载动画](docs/loading-animation.md)、[2026-10-25 加载动画验收](docs/verification/2026-10-25-loading-animation.md) |
| 全站通知、成功反馈、错误与字段提示国际化 | [全局基础组件](docs/ui-components.md)、[反馈国际化](docs/internationalization.md#全站通知与字段反馈2026-10-28)、[全站视觉设计](docs/visual-design.md#全局通知与错误反馈)、[2026-10-26 通知验收](docs/verification/2026-10-26-notifications.md) |
| 登录后主页、动作库、会员、个人主页与设置布局 | [全站视觉设计](docs/visual-design.md#登录后应用页面2026-10-29)、[个人主页运动律动](docs/visual-design.md#个人主页运动律动2026-10-30)、[2026-10-29 应用页面重构](docs/verification/2026-10-29-app-pages.md) |
| 首页结构、训练与饮食产品构想 | [全站视觉设计](docs/visual-design.md)、[2026-10-25 首页改版验收](docs/verification/2026-10-25-homepage-redesign.md) |
| 全站视觉、字体、布局与控件 | [全站视觉设计](docs/visual-design.md)、[2026-10-24 Stitch 视觉验收](docs/verification/2026-10-24-stitch-design.md)、[历史视觉验收](docs/verification/2026-10-24-visual-design.md) |
| 全局悬停提示、Tooltip 与提示动效 | [全站视觉设计](docs/visual-design.md#全局悬停提示)、[2026-10-26 悬停提示验收](docs/verification/2026-10-26-tooltip.md) |
| 全局细线滚动条、主题切换期间悬停保持 | [全站视觉设计](docs/visual-design.md#全局滚动条)、[2026-10-26 滚动反馈验收](docs/verification/2026-10-26-scrollbar-theme-hover.md) |
| 登录前页头、语言与主题切换 | [全站视觉设计](docs/visual-design.md)、[2026-10-25 入口按钮字重验收](docs/verification/2026-10-25-header-button-weight.md)、[2026-10-25 图标律动验收](docs/verification/2026-10-25-header-rhythm.md)、[2026-10-25 圆形按钮动效验收](docs/verification/2026-10-25-header-circle-hover.md)、[2026-10-25 页头吸顶验收](docs/verification/2026-10-25-header-sticky.md)、[2026-10-24 页头布局验收](docs/verification/2026-10-24-public-header.md) |
| 全局样式变量、页面引用与过渡标准 | [样式变量约定](docs/visual-design.md)、[系统过渡标准](docs/visual-design.md#系统过渡标准)、[2026-10-24 Lusion 变量验收](docs/verification/2026-10-24-lusion-tokens.md)、[变量收敛验收](docs/verification/2026-10-24-style-tokens.md) |
| 理解产品、确认本次范围 | [产品说明](docs/product.md)、[路线图](docs/roadmap.md) |
| 动作库、收藏、个人动作与管理员维护 | [动作模块](docs/exercises.md)、[2026-10-27 动作库记录](docs/verification/2026-10-27-exercises.md) |
| 开源动作文本导入、旧动作清理、旧 ID 兼容与中英文维护 | [动作模块](docs/exercises.md#标准开源文本库2026-11-02)、[2026-11-02 导入、国际化与清理验收](docs/verification/2026-11-02-exercise-source-i18n.md) |
| 开源动作图片、本地素材、来源署名与媒体补空 | [动作图片](docs/exercises.md#开源动作演示图片2026-11-03)、[数据库迁移](backend/src/main/resources/db/migration/README.md#开源动作演示图片v19) |
| 导出待翻译动作、豆包提示词、回传验收与中文补空 | [动作模块](docs/exercises.md#离线中文翻译交接2026-11-02)、[豆包翻译提示词](scripts/exercises/translation-prompt.md)、[译文审校记录](scripts/exercises/free-exercise-translation-review.json) |
| 用户资料、身体档案与启停管理 | [账号与会员](docs/account-membership.md)、[2026-10-26 用户模块验收](docs/verification/2026-10-26-user-module.md) |
| 长期训练目标、经验、场景、限制与 AI 读取 | [个人训练资料](docs/account-membership.md#个人训练资料2026-11-04)、[AI 规划数据边界](docs/ai.md#已确认的追问与数据边界)、[V23 迁移](backend/src/main/resources/db/migration/README.md#个人训练资料v23) |
| 个人资料云端缓存、失效与故障降级 | [资料缓存](docs/account-membership.md#个人资料缓存2026-11-02)、[云端连接](docs/development.md#云端个人资料缓存)、[2026-11-02 缓存验收](docs/verification/2026-11-02-user-profile-cache.md) |
| 管理员与用户列表验收 | [2026-10-23 管理员验收](docs/verification/2026-10-23-admin-users.md) |
| 账号认证、会员规则与运维 | [账号与会员](docs/account-membership.md) |
| GitHub OAuth 登录与配置 | [账号与会员](docs/account-membership.md#github-oauth-登录2026-10-27)、[开发环境](docs/development.md#github-oauth-配置)、[2026-10-27 GitHub OAuth 接入记录](docs/verification/2026-10-27-github-oauth.md) |
| OAuth 账号绑定、覆盖、解绑与平台扩展 | [账号与会员](docs/account-membership.md#github-oauth-登录2026-10-27)、[后续平台接入](docs/development.md#后续平台接入)、[2026-10-27 OAuth 绑定记录](docs/verification/2026-10-27-oauth-bindings.md) |
| 修改模块、接口或存储 | [架构约定](docs/architecture.md) |
| 数据库表结构、约束、迁移、清理与生产规范 | [数据库规范](docs/database-standards.md)、[2026-10-29 数据库优化记录](docs/verification/2026-10-29-database-integrity.md) |
| 固定业务枚举数字编码与迁移 | [数据库规范](docs/database-standards.md#固定业务枚举编码)、[枚举调整记录](docs/verification/2026-10-29-enum-codes.md) |
| Flyway 中文描述、迁移命名与已有历史同步 | [数据库迁移说明](backend/src/main/resources/db/migration/README.md) |
| Java 25、业务包结构与模块依赖验收 | [2026-10-23 后端模块化验收](docs/verification/2026-10-23-backend-modernization.md) |
| 后端根包与分层包命名规范 | [架构约定](docs/architecture.md)、[2026-10-23 包命名验收](docs/verification/2026-10-23-package-naming.md) |
| 启动项目、调整环境与 Docker | [开发环境](docs/development.md) |
| Render 免费实例限制与冷启动等待移除记录 | [开发环境](docs/development.md)、[2026-10-26 唤醒体验验收](docs/verification/2026-10-26-service-wake.md) |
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
- 每次任务结束前检查用户纠正、开发偏好、排查方法和验证策略；将新增且可复用的内容写回对应主题文档，不能只留在聊天总结中。无新增时不强行添加；未确认的推断不得写成用户偏好，具体规则见[经验沉淀流程](docs/ai-collaboration.md)。
- 提交、PR 和发布说明使用中文，遵循 Git 协作文档。必要技术名称与代码符号保留原文。
- VERSION 是版本唯一依据。发布必须由人工触发，使用检查通过的确切提交，不能覆盖已发布版本。
- 不提交实际 .env、密钥、日志、临时文件、依赖目录、构建产物或数据库数据。
- 新增文档须加入本目录的对应入口，保留有效相对链接；验收记录按日期独立保存。

## AI 接入

管理员数据库迁移浏览页与只读接口见 [架构约定](docs/architecture.md#flyway-前端浏览契约2026-11-01)。

AI 模型配置、用户密钥、来源选择、每日限额和多轮单次训练规划见 [AI 接入](docs/ai.md)；新增计划的追问、恢复及确认保存验收见 [2026-11-04 AI 训练规划记录](docs/verification/2026-11-04-ai-training-planning.md)。
