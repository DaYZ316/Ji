# 更新日志

## [Unreleased]

后续变更在准备发布时整理到对应版本。

## [0.0.2] - 2026-10-23

### 开发期免费部署

- 增加 Java 21 多阶段后端镜像，支持 Render 动态端口及非 root 运行。
- 增加 Supabase PostgreSQL 生产配置，统一使用独立 ji schema 与小连接池。
- 增加 Vercel 同源代理、页面回退及人工部署配置。
- 根据实际 Git 部署校验改用静态 Vercel 配置，转发到开发期 Render 服务。
- 补充 Render Free、Vercel Hobby、Supabase Free 部署步骤与本地验收记录。

### 验证边界

- 后端 7 项集成测试、前端检查与构建、linux/amd64 容器运行及数据库故障恢复通过。
- 项目仍处于开发阶段，账号、训练与饮食业务功能尚未实现；云端结果以实际部署验收为准。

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
