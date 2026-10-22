# 版本与协作基线验收

日期：2026-10-23（Asia/Shanghai）。范围：首次提交前的版本、协作文档、检查工具和 Redis Compose 归属调整。

## 本地执行结果

| 检查 | 结果 |
| --- | --- |
| node --test scripts/tooling.test.mjs | 7 项通过，覆盖提交正反例、SemVer、同步、中文更新日志、文档链接、发布标签规则 |
| node scripts/check-docs.mjs | 相对链接有效；含本次新增主题文档和核心导航 |
| node scripts/version.mjs check | VERSION、前端应用、后端应用均为 0.0.1 |
| node scripts/version.mjs release-check 0.0.1 | 找到对应日期及中文变更条目 |
| pnpm install --frozen-lockfile | 锁文件与清单一致 |
| pnpm typecheck / lint / build | 全部通过 |
| Maven Wrapper verify | 6 项通过，0 失败、0 错误、0 跳过；生成 ji-backend-0.0.1.jar |
| docker compose config --quiet | 配置有效 |
| Redis 迁移 | 原容器停止后重新由 ji Compose 创建，项目标签为 ji、服务为 redis，状态 healthy，PING 返回 PONG |
| Redis 数据保留 | 继续挂载原 docker_redisdata 到 /data；迁移前后均无业务键，保留 AOF 和 6379 端口 |
| 忽略规则 | 实际 .env、node_modules、dist、target、work 被排除 |

Redis 此次只调整容器编排归属，尚未接入 Spring Boot，不新增缓存或会话业务。
旧数据卷保留为外部卷，不随 Compose down 被删除。

## 证据与边界

本地 Maven 日志位于被 Git 忽略的 work/maven-versioning-verify.log；仓库仅保存这份结果摘要。
本轮没有重复浏览器视觉验收，界面和健康状态的实际检查见[框架验收](2026-10-23-framework.md)。
远端 CI 和发布必须查看[GitHub Actions](https://github.com/DaYZ316/Ji/actions)中对应提交的运行结果，
此本地记录不代替远端成功证明。发布流程及不可覆盖规则见[版本管理](../versioning.md)。
