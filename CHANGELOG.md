# 更新日志

## [Unreleased]

后续变更在准备发布时整理到对应版本。

## [0.0.1] - 2026-10-23

### 工程框架

- 建立 React、TypeScript、Vite 网页及 Spring Boot、PostgreSQL 后端基础。
- 配置 Flyway、Spring Security、安全拒绝规则、健康检查和开发接口文档。
- 提供只显示项目名与真实服务连接状态的首页，无业务接口和业务表。
- 将 J-postgres、J-redis 统一纳入 ji Compose 项目，保留 Redis 原数据卷；应用尚未接入 Redis。

### 协作与发布

- 增加 AGENTS.md 核心目录及按主题拆分的中文项目文档。
- 统一应用版本，提供中文提交、版本一致性和文档链接校验。
- 增加持续集成及手动创建版本标签、中文 Release 的流程。

### 验证边界

- 框架后端包含真实 PostgreSQL 故障恢复等 6 项测试；新增工具检查独立运行。
- 本版本为框架基线，尚未实现账号、训练、饮食、会员、AI 或安装包功能。
