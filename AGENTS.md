# 迹：AI 协作入口

迹是训练与饮食规划记录应用。当前版本以 [VERSION](VERSION) 为准，实现范围见 [README](README.md)，进度与验证边界见[路线图](docs/roadmap.md)。当前事实以代码、配置与对应提交的实际检查为准。

## 每次任务

1. 先读[协作偏好与经验沉淀](docs/ai-collaboration.md)，检查工作区，保留无关修改。
2. 明确目标、假设与成功标准；歧义先核验代码，无法判断再询问。只实现当前要求，不预建抽象、依赖或业务。
3. 按下表选择相关主题和章节，不默认读取全部文档或历史验收。缺陷先复现，验证强度遵循[测试说明](docs/testing.md)。
4. 结束时只将新增且可复用的经验写回对应主题；无新增不强行记录。区分已实现、静态检查、构建、实际运行、部署及用户验收。

## 按任务阅读

| 任务 | 主要文档 |
| --- | --- |
| 产品范围与进度 | [产品说明](docs/product.md)、[路线图](docs/roadmap.md) |
| 训练计划、逐组执行、计时、恢复与历史 | [训练模块](docs/training.md) |
| 饮食目标、记餐、油量换算、常吃与练后补给 | [饮食模块](docs/nutrition.md) |
| 动作库、官方 / 个人分库、复制来源、导入与图片 | [动作模块](docs/exercises.md) |
| AI 连接、密钥、限额、多轮训练规划与数据边界 | [AI 接入](docs/ai.md) |
| 认证、OAuth、用户与训练资料、会员、资料缓存 | [账号与会员](docs/account-membership.md) |
| 前端目录、代码和样式工程 | [前端入口](frontend/AGENTS.md)、[前端规范](docs/frontend-standards.md) |
| 新建或重做页面 | [Ji 页面审美 skill](skills/ji-ui-aesthetic/SKILL.md)，按 skill 读取风格、页面模式与验收参考 |
| 页面布局、字体、配色、动效、滚动条与 Tooltip | [视觉设计](docs/visual-design.md)、[品牌规范](docs/brand.md) |
| 共享控件、通知、表单、对话框与加载反馈 | [基础组件](docs/ui-components.md)、[加载动画](docs/loading-animation.md) |
| 国际化、资源及双语反馈 | [国际化架构](docs/internationalization.md) |
| 后端分层、模块依赖、接口与迁移浏览 | [架构约定](docs/architecture.md) |
| 后端 Java 格式、空值、集合与静态检查        | [Java 规范](docs/java-standards.md)                                                                     |
| 数据库约束、固定枚举、清理与迁移 | [数据库规范](docs/database-standards.md)、[迁移说明](backend/src/main/resources/db/migration/README.md) |
| 启动、环境、Docker、OAuth 配置与部署 | [开发环境](docs/development.md)、[云平台 AI 工具](docs/cloud-ai-tools.md) |
| Android WebView 应用 | [开发环境](docs/development.md#android-应用webview-壳) |
| 提交、分支、推送、版本与发布 | [Git 协作](docs/git-workflow.md)、[版本管理](docs/versioning.md) |
| 检查命令、排错策略与历史证据 | [测试说明](docs/testing.md)、[验收索引](docs/verification/README.md) |

## 维护边界

- 一项信息只在一个主题文档维护，其他位置链接引用；新增主题加入上表，确需保留的验收记录加入验收索引。
- 不把旧记录的通过、失败或待验证状态当作当前结论；部署须核对实际提交，Ready / Live 不等于业务验收。
- 先将有效规则、排查方法与未完成事项归入主题，再删除重复或已被替代的文档；旧过程可从 Git 历史查阅。
- 提交、PR 与发布说明使用中文。默认当前分支本地提交；后端修改及 CI / 构建 / 部署修复的推送规则见协作偏好，纯前端与文档等待明确推送要求。
- VERSION 是版本唯一依据，正式发布必须人工触发并使用检查通过的确切提交，不覆盖已发布版本。
- 不提交实际 .env、密钥、日志、临时文件、依赖、构建产物或数据库数据。
