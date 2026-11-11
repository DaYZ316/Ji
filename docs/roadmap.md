# 路线图与当前状态

本文只维护实现范围与验证入口；版本以 [VERSION](../VERSION) 为准。产品目标见[产品说明](product.md)，历史检查仅适用于记录中的提交，不代表当前云端状态。

| 模块 | 实现范围与主文档 | 验证边界 |
| --- | --- | --- |
| 工程与部署 | React 网页、Java 25 模块化后端、PostgreSQL；[架构](architecture.md)与[开发环境](development.md) | 首次基础部署及账号闭环见[验收索引](verification/README.md)，新提交按 CI 和平台实际 SHA 核验 |
| 账号、OAuth 与会员 | 自建账号、会话、GitHub / Google OAuth、绑定管理、会员资格框架；[账号与会员](account-membership.md) | 账号历史本地 / 云端证据保留；真实第三方授权、会员运维和新变更须单独验收，支付与具体权益未实现 |
| 用户与管理 | 用户资料、身体与训练档案、启停、只读迁移浏览 | 历史用户模块与 V23 规划记录见验收索引；页面和新资料流程由用户验收 |
| 个人资料缓存 | 可选 Redis 缓存、失效与故障降级；[缓存规则](account-membership.md#个人资料缓存2026-11-02) | [缓存验收](verification/2026-11-02-user-profile-cache.md)保留实际连接与回归边界 |
| 动作库 | 开源动作、中文译文、双帧图片、收藏、官方 / 个人分库与复制来源；[动作模块](exercises.md) | [来源与迁移验收](verification/2026-11-02-exercise-source-i18n.md)保留数据保护与专业审校边界；分库另见训练记录 |
| 手动训练 | 模板、逐组执行、间歇、暂停 / 恢复与历史；[训练模块](training.md) | [训练记录](verification/2026-11-03-training.md)区分自动化、生产迁移和用户体验 |
| AI 连接与小迹协作 | 内置 / BYOK、供应商预设、模型发现与三协议、限额、单次规划、自主工具、流式侧栏、聊天确认、长期历史、记忆、训练调整及站内通知；[AI 接入](ai.md) | [Chat 记录](verification/2026-11-05-chat.md)与[小迹记录](verification/2026-11-04-jio.md)区分自动化、部署与用户验收；[三协议检查](verification/2026-11-11-ai-protocols.md)待真实平台与页面验收；受控模型不代表真实模型理解质量 |
| 前端视觉与国际化 | 明暗主题、共享控件、既有双语页面；[视觉设计](visual-design.md)与[国际化](internationalization.md) | 历史 0.1.2 部署证据保留；新功能默认中文，页面效果由用户验收 |
| 饮食、AI 周计划、第三方 API 授权 | 后续规划 | 未实现、未验证 |
| 离线同步、原生安装包 | 后续规划 | 未实现、未验证 |

J-postgres 与 J-redis 的本地 / 云端配置以[开发环境](development.md)为准；Nacos、RabbitMQ、Kafka 未接入。当前无需确认的业务字段不提前设计，影响范围或兼容性的选择先核验并澄清。
