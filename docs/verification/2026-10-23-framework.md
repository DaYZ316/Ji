# 框架验收记录

日期：2026-10-23（Asia/Shanghai）。

## 已验证

| 检查 | 结果 |
| --- | --- |
| pnpm install --frozen-lockfile --offline | 通过，清单与锁文件一致 |
| pnpm typecheck | 通过，前端及 Vite 配置开启严格类型检查 |
| pnpm lint | 通过，ESLint 零警告 |
| pnpm build | 通过，生成 frontend/dist |
| Maven Wrapper verify | 通过，6 项测试，0 失败、0 错误、0 跳过 |
| Compose 配置与启动 | 通过，数据库容器状态 healthy，仅映射 127.0.0.1:15432 |
| PostgreSQL 真实版本 | 18.6，官方 postgres:18-alpine 镜像 |
| 本地后端启动 | Java 21 / Spring Boot 4.1.1，连接本地 PostgreSQL 成功 |
| 本地数据库表 | 仅 flyway_schema_history，无业务表 |
| 本地健康检查 | GET /actuator/health 返回 200 / UP，不公开组件详情 |
| 本地匿名 API 请求 | GET /api/v1/plans 返回 401 和 application/problem+json；该路径没有业务实现 |
| 浏览器首页 | 后端未启动时显示连接异常；启动后点击重新检查，显示已连接 |
| 浏览器文档 | Swagger 加载迹 API，显示暂无业务操作 |

后端测试通过真实 HTTP 服务与独立 PostgreSQL 测试容器运行，覆盖开发和生产配置，
并暂停、恢复测试数据库容器，确认总健康状态降为 503 / DOWN、存活检查仍返回 200，之后健康状态恢复。

当前没有迁移 SQL；Flyway 校验 0 项迁移并初始化自己的历史表，这是框架阶段的预期状态。

后续按 J-组件名称统一容器命名：ji-postgres-1 改为 J-postgres，substation-redis 改为 J-redis。
重命名保留原有容器及数据卷；PostgreSQL 的 Compose 配置同步固定该名称。

## 界面检查范围

首页采用 achromatic-ledger 基础样式，方向种子 2147005607。
只保留项目名、真实服务状态和重试按钮；没有侧栏、图表、演示统计或业务入口。
为这个最小中文框架页使用本地系统字体，没有加入外部品牌字体。
设计技能的源码检查为 0 FAIL / 0 WARN；通过应用内浏览器人工检查了连接异常和恢复后的页面。
未声称完成所有视口、所有浏览器或封装端的适配验收。

## 本阶段不包含

用户注册登录、真实 Token 校验与续期、训练规划与记录、会员权益、饮食、AI、
第三方 API 授权、离线同步，以及 iOS/Android/Windows 安装包。

这些模块的当前状态是职责边界已经记录，功能尚未实现。

## 环境说明

Docker Hub 直连拉取失败后，通过本机网络获取官方镜像的 OCI 清单和各层，
逐一验证 SHA-256，再导入本地 Docker。没有修改全局 Docker 代理配置。
自动审批拦截了临时下载文件的清理操作；相关文件保留在已被 Git 忽略的 work/ 目录。
