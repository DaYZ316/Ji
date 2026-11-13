# 2026-10-23：0.1.0 账号与会员云端部署验收

## 范围与提交

用户追加授权同步部署 Render 与 Vercel。版本为 0.1.0，训练功能仍计划为 0.2.0；未创建 GitHub Release 或标签，未升级套餐。

前后端均部署确切提交 141a4af55258d946208875d02a8f7c052f5c832d。
该提交的 [CI #7](https://github.com/DaYZ316/Ji/actions/runs/39908001371) 成功，部署前核对远端 main 与本地 HEAD 相同。
本地完整验证见[账号与会员验收](2026-10-23-account-membership.md)，本记录补充真实云端证据。

## 平台结果

| 平台     | 目标与结果                                                                                                                                                                                                      |
|----------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Render   | My Workspace / My project / Production / ji-backend，Docker Free，部署 dep-dbdffllg1s2s73bb2uf0 为 Live；[部署详情](https://dashboard.render.com/web/srv-dbdcfunb9u1s7397c9eg/deploys/dep-dbdffllg1s2s73bb2uf0) |
| Vercel   | da-yz / frontend，Hobby，生产部署 dpl_5qzdLeefXH13JsJhtuqgVHxP9Yc2 为 Ready / Current；[部署详情](https://vercel.com/da-yz/frontend/5qzdLeefXH13JsJhtuqgVHxP9Yc2)                                               |
| 公开入口 | https://frontend-rho-hazel-40.vercel.app，可匿名打开登录与注册页面                                                                                                                                              |
| 后端源站 | https://ji-backend-1wzy.onrender.com                                                                                                                                                                            |
| Supabase | harokszvgzgudchrymad，PostgreSQL 17.11，继续使用 Session pooler 5432 与 ji schema                                                                                                                               |

Render 新增 AUTH_SIGNING_KEY：安全生成 32 个随机字节的 Base64，仅保存在服务环境变量中，先 Save only 再部署指定提交。没有改动数据库凭据，生产
Secure 配置沿用默认 true。
Render 构建成功，部署来源核对为 0.1.0 的目标提交；运行日志显示 prod、10000 端口，Flyway 在 06:02:31 UTC 成功应用 V1，服务在
06:03:46 UTC 上线。启动耗时约 138 秒。部署后设置页确认 Auto-Deploy Off、Root Directory backend、健康路径
/actuator/health/liveness。
Vercel 沿用同源外部转发、现有域名及访问保护。Render 无 MCP 工具、Vercel MCP 在已确认团队中未返回现有项目，因此本次通过已登录控制台完成操作，未以工具授权成功代替部署结果。

## 数据库迁移与隔离

- 迁移前 ji 只有 flyway_schema_history 及一行 schema 创建记录，没有账号、订阅或其他业务数据。
- 通过只读元数据核对列、索引、归属和历史行，保存等价的迁移前 SQL 快照；在独立 PostgreSQL 18
  临时容器恢复后，导出并再次恢复到另一数据库，确认历史行成功。此为当前空业务 schema 的元数据快照恢复验证，不是远端
  pg_dump，也不代表含业务数据的完整备份演练。
- 快照位于仓库外的本机 Codex backups/ji/2026-10-23-pre-0.1.0 目录，权限设为仅当前用户读取；未提交仓库。临时恢复容器已移除。
- 迁移后 ji 包含 app_user、login_session、membership_subscription、flyway_schema_history；V1 success=true，public 没有业务表。
- 控制台 Data API 的 schema 选择中 ji 未选中；没有扩大 Data API 暴露范围。安全 advisors 返回空列表。表级清单附带通用未启用
  RLS 提示，但本次已核对 ji 未暴露且没有向 API 角色授予 schema 使用权限，不能将该通用提示等同于实际公网暴露。

## 真实运行验证

使用公开 Vercel HTTPS 域名访问后端，未注入模拟响应。

| 检查            | 结果                                                                                              |
|-----------------|---------------------------------------------------------------------------------------------------|
| 整体健康及存活  | Vercel /actuator/health、Render /actuator/health/liveness 均为 200 / UP                           |
| 匿名授权及 CSRF | 未登录 users/me 为 401，未携带 CSRF 注册为 403                                                    |
| 注册及用户信息  | 201，立即取得当前用户信息，大小写变体重复用户名为 409                                             |
| 默认会员        | FREE / NONE，无付费订阅；页面显示普通用户、暂无订阅和付费开通未开放                               |
| Cookie 与缓存   | ji_refresh 为 Secure、HttpOnly、SameSite=Lax，路径 /api/v1/auth，无 Domain；认证响应 no-store     |
| 续期轮换        | 刷新后得到新凭据，Refresh Cookie 值变化，访问用户信息成功                                         |
| 修改密码        | API 返回 204，两个独立会话的旧 Access Token 与旧 Refresh Token 均失效，旧密码拒绝、新密码登录成功 |
| 退出            | 204，重复退出仍成功，旧 Access Token 与 Cookie 均不能恢复会话                                     |
| 生产限制        | Render /v3/api-docs、/swagger-ui/index.html、/actuator/env 均为 401                               |
| 浏览器          | 注册 → 个人页 → 刷新恢复 → 第二标签页恢复 → 会员页 → 退出同步 → 重新登录通过                      |
| 手机布局        | 390×844 个人页与会员页可用，无横向溢出；验证后恢复浏览器尺寸                                      |

首次 Python 验收请求因本机网络连接超时中断，数据库确认未创建该次账号；强制 IPv4 后独立执行完整接口验收通过。没有自动重放超时写请求。
云端保留 cloud_api_6f154b22b3 与 cloud_ui_mvkkemd7 两个验收账号用于追溯；均无会员订阅，测试结束全部退出。数据库最终核对用户数
2、未撤销会话数 0、订阅数 0；anon 与 authenticated 对 ji 的 USAGE 均为 false。随机密码和 Token 未写入仓库或验收记录。

文档同步后，7 项仓库工具测试、19 份 Markdown 链接检查、0.1.0 版本一致性及 git diff --check
通过。本次没有应用代码变更，未重复运行已通过的前后端构建和集成测试。

## 边界与后续

- 云端修改密码由真实 API 客户端验证；修改密码表单与跨标签页改密同步的浏览器证据来自本地验收。
- 云端未执行会员运维等级开通与撤销，相关事务、时钟和命令行为已在本地验证；没有为验证开放管理接口或付费 Shell。
- 云端未专项等待 Access Token 自然到期、制造续期并发或断开数据库；这些边界以本地测试为依据，不写成云端验收。
- 未专项验证 Render 休眠唤醒及 Supabase 暂停恢复。保留 8 秒请求超时与手动重试，不添加保活。
- 连接继续使用开发期 postgres 账号；独立迁移及最小权限运行账号、含真实数据的备份恢复仍按[开发环境](../development.md)推进。
- 应用回退不会撤销 V1 数据库迁移，不执行 Flyway clean 或删表。文档后续提交不改变本记录中的部署 SHA。
