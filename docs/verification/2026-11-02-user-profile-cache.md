# 2026-11-02 用户个人资料缓存

## 范围

个人资料增加可选云端 Redis 缓存，固定 60 秒截止时间、事务提交后按用户删除、写事务绕过及故障查库；认证和会话仍实时查库。行为契约见[账号模块](../account-membership.md#个人资料缓存2026-11-02)，配置与回退见[开发环境](../development.md#云端个人资料缓存)。无数据库迁移，HTTP 契约不变。

## 回归入口

- `UserProfileCacheTests`：类型化 JSON（日期、小数、空值）、命中不续期、用户及环境隔离、过期与慢查询剩余 TTL、并发旧回填、删除失败上限、损坏值、连接／写入失败、写事务绕过、提交／回滚回调及开关。
- `UserProfileCacheIntegrationTests`：独立 PostgreSQL 与 Redis，复用完整 `UserModuleTests`，额外验证命中减少资料查询、PUT／PATCH／引导／头像更新失效、事务回滚、TTL、停用与会话撤销、Redis 暂停时资料读写及健康状态。
- 默认测试设施显式关闭缓存、关闭调度并禁止导入本地环境文件，新增缓存测试通过动态配置仅连接隔离 Redis。

## 检查状态

- Java 25 后端 `-DskipTests package`、前端 `pnpm build`、文档链接、版本一致性及 `git diff --check` 通过；新增测试源码已编译，按用户约定不执行本地测试。
- Upstash 控制台已有账号内 `ji-cache`（AWS AP-SOUTHEAST-1 / Free Tier），复用现有实例，没有重复创建或升级套餐。本地以 TLS 验证 AUTH / PING 成功，只检查连接，不读取或写入资料。
- 本地两个忽略的后端环境文件配置云端 URL 和 `ji:dev` 命名空间；Render 经用户确认在 `My Workspace` 的现有 `ji-backend` 仅新增三项缓存变量、以 Save only 保存，使用 `ji:prod`，等待本轮代码自动部署生效。密钥未进入仓库或检查输出。
- 首轮 CI `41449804366`：缓存 8 项单元测试通过；后端其余应用上下文因默认空 Redis URL 被 Boot 4.1 拒绝而失败。已改为合法但不主动连接的默认 URL，启用时仍要求显式 `REDIS_URL`；集成测试动态设置同一环境键。同时修正此前前端提交中 `Shell.module.css` 的两处格式换行。
- 修复提交 `b496ac1` 的 CI [41450471579](https://github.com/DaYZ316/Ji/actions/runs/41450471579) 全部通过：后端 137 项测试（其中缓存单元 8 项、启用缓存的用户模块集成 10 项）零失败，前端完整检查与构建、提交／文档／版本检查通过。Vercel 同提交为 Ready。
- Render 同提交部署 `dep-dbk8mqu417fc73bnj2fg` 已 Live，启动时确认现有 schema 为 V18、无待迁移；但缓存连接检查失败，尚不能宣称缓存连接已正常启用。用同一 Lettuce 客户端、同一 TLS 连接在本地进行只读 PING 排查：命令超时 500ms 连续两次失败（根因类型 RedisCommandTimeoutException），改为 2 秒连续两次成功，TCP 连接超时均为 500ms。用户于 2026-11-02 确认将命令超时调整为 2 秒，最终云端连接结果继续补充。
- 构建、连接与部署状态不代表真实页面和业务验收；上线后功能由用户验收。

## 云端连接跟进

`cbc4b9f` 的 CI [41452262840](https://github.com/DaYZ316/Ji/actions/runs/41452262840) 全部通过，Render `dep-dbk8sklg1s2s738p7740` 已 Live、Vercel Ready。已在控制台安全比对 Render 与本地 URL 完全一致，但 Render 首次 PING 在两秒时限下仍返回 RedisCommandTimeoutException。启动预热增加一次有限重试，以便检查冷连接之后的恢复；业务请求无重试、两秒命令时限不变，最终结果待新部署核验。
