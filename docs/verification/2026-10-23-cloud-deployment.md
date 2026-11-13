# 2026-10-23 部署配置验收

## 范围与环境

本记录覆盖 Render Docker 后端、Vercel 同源代理和 Supabase PostgreSQL 生产配置。
基于提交 766daf463dac021c69cb4baad80a618595cd75e8 的工作区修改；不代表该提交本身已有这些部署配置。
首次配置验收时版本为 0.0.1。随后按用户要求同步升级为 0.0.2，提交并推送远程，再进行人工云端部署；确切 SHA 与云端结果在部署后记录。
项目处于开发阶段，平台选择限定为 Render Free、Vercel Hobby（免费）、Supabase Free，不启用付费资源或附加项。
Spring prod 与平台 Production 表示本次云端部署所用配置及目标，项目阶段仍为开发阶段。

环境：macOS arm64、Docker Desktop 29.8.0 Linux engine、Java 21.0.12.1；前端使用临时 Node.js 24.22.1、pnpm 10.33.0，不更改机器默认
Node。
具体部署步骤和配置值格式统一见[开发环境](../development.md)，测试规范见[测试说明](../testing.md)。

## 检查结果

| 检查                                                                          | 实际结果                                                                                                                                                             |
|-------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| bash ./mvnw --batch-mode --no-transfer-progress verify                        | 通过，7 项测试，0 失败；覆盖 dev/prod 入口限制、真实数据库故障恢复、生产 schema/JPA/Flyway 一致及连接池大小                                                          |
| corepack pnpm install --frozen-lockfile --registry=https://registry.npmjs.org | 通过，未修改锁文件或依赖版本                                                                                                                                         |
| corepack pnpm typecheck、lint、build                                          | 均通过；Vite 产物已生成，不代表云端网页验收                                                                                                                          |
| node --test scripts/tooling.test.mjs                                          | 通过，7 项工具测试                                                                                                                                                   |
| node scripts/check-docs.mjs、node scripts/version.mjs release-check 0.0.2     | 通过；文档链接有效，版本已同步为 0.0.2，更新日志有效                                                                                                                 |
| Vercel 配置加载与路由转换                                                     | 静态 JSON 解析及官方 @vercel/routing-utils 6.6.0 转换通过；API/两个健康路径保留原路径，其他健康子路径不转发，静态文件优先，页面回退最后，Git 自动部署关闭            |
| Vercel 配置字段 schema 检查                                                   | 所使用字段通过官方 JSON schema 对应定义的校验；完整官方 schema 存在无关字段的 draft 混用，未将其全量校验宣称为通过                                                   |
| docker build --platform linux/amd64 -t ji-backend:local backend               | 通过，Temurin 21 Jammy 多阶段构建；镜像为 linux/amd64、USER ji、直接 Java ENTRYPOINT                                                                                 |
| 镜像正常运行与生产入口检查                                                    | 通过；容器外部可访问 PORT=10000，健康状态 UP 且不含组件详情；Swagger、API 文档、其他 Actuator 与匿名 GET API 返回 401 ProblemDetail，POST API 返回 403               |
| 生产 schema                                                                   | 在独立 PostgreSQL 18.6 容器上通过；应用创建的唯一表为 ji.flyway_schema_history，未在 public 创建应用表                                                               |
| 端口优先级                                                                    | 通过；仅 PORT 时使用 10000，同时设置 SERVER_PORT=8088 时使用 8088，均不设置时使用 8080                                                                               |
| 镜像数据库故障恢复                                                            | 通过；暂停测试数据库时整体健康 503 / DOWN、liveness 200；恢复数据库后整体健康回到 200                                                                                |
| 数据库配置缺失                                                                | 逐一移除 DB_URL、DB_USERNAME、DB_PASSWORD，均以退出码 1 拒绝启动；未回退到本地数据库，未发生 OOM。URL 缺失时表现为 JDBC URL 配置错误，账号或密码缺失时表现为认证失败 |

本机全局 npm registry 指向不可达的公司内网源，首次安装失败；仅对本次安装显式指定官方 registry 后通过，未改全局设置。
首次使用未指定 Ubuntu 版本的 Temurin 标签进行 amd64 模拟构建时，Maven 解压报 Function not implemented；最终 Dockerfile
固定使用 21-jdk-jammy / 21-jre-jammy，构建及正常运行检查通过。
容器以 512 MiB 内存上限运行，正常运行单次采样为 389.9 MiB；这是本地模拟环境采样，Render 长期内存占用尚未持续观测。
验证工具及日志位于临时目录，不提交依赖目录、构建产物、密码或日志。
本次创建的测试数据库、应用容器及测试网络均已清理；本地构建镜像 ji-backend:local 保留供复查。

## 云端部署进展

2026-10-23 10:39（Asia/Shanghai），Render 首次部署提交 4b9ac539a66d51883f1d12ef2abdb1f0a7904a5e 成功，GitHub CI
的后端、前端、提交/文档/版本三项检查均通过。
服务使用 Free、新加坡区域、512 MiB，URL 为 https://ji-backend-1wzy.onrender.com。
日志确认以 ji 用户、prod 配置启动，监听 10000，连接 Supabase PostgreSQL 17.11，创建 ji.flyway_schema_history。
实际 HTTPS 检查 /actuator/health 与 /actuator/health/liveness 均返回 200 / UP。

Vercel 创建 Git 部署时拒绝动态 vercel.mjs：rewrites[0] missing required property destination。
原先本地 Node 加载、路由转换和 schema 字段检查通过，未覆盖平台 Git 发布预校验；已改用静态 vercel.json 并填写实际公开的
Render 地址，未引入额外依赖。
数据库密码由用户直接输入 Render 控制台，不写入代码、日志或本文。

静态配置提交 c0103ad0d3522b561584adb3b1a7f20ad8204aff 的三项 CI 检查通过，Vercel 已接受其配置，但因本机公司邮箱未关联
GitHub 账号而阻止部署。
已核对项目初始提交的署名为 DaYZ，后续仅在本仓库沿用该原署名及邮箱；不修改全局 Git 配置，不改写已有提交或标签。

## 最终云端验收

2026-10-23 完成云端检查。前后端均部署提交 **7511d492ae6f4ade1acfa93b30b94ced9aae8644**，版本 0.0.2；该提交的 GitHub CI
已全部成功。

| 项目            | 实际结果                                                                                                                                                                                                           |
|-----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Render Free     | [服务](https://dashboard.render.com/web/srv-dbdcfunb9u1s7397c9eg)显示 Live；[最终部署](https://dashboard.render.com/web/srv-dbdcfunb9u1s7397c9eg/deploys/dep-dbdcmfrncjis739o1iag)使用 7511d49，Auto-Deploy 为 Off |
| Vercel Hobby    | [最终 Production 部署](https://vercel.com/da-yz/frontend/2dQdvGVRnvub38rU7JQKgcWYPEFa)显示 Ready，来源为 7511d49，构建日志显示 7 秒                                                                                |
| 对外前端域名    | https://frontend-rho-hazel-40.vercel.app，已在不携带登录 Cookie 的 HTTP 请求中验证健康 JSON 和 API 拒绝规则                                                                                                        |
| 后端地址        | https://ji-backend-1wzy.onrender.com；整体健康与存活检查均为 200 / UP                                                                                                                                              |
| 浏览器联调      | 首页实际显示“已连接”；点击“重新检查”经历连接中后恢复“已连接”                                                                                                                                                       |
| 静态资源与路由  | 首页、JS、CSS 均返回 200 且 MIME 正确；直接访问 /training/history 返回 SPA，并在浏览器显示 React 的“页面不存在”及“返回首页”                                                                                        |
| Vercel 同源转发 | 两个健康检查均取得后端 JSON；匿名 GET /api/v1/plans 返回 401 ProblemDetail，POST 返回 403 ProblemDetail，无首页 HTML 覆盖 API                                                                                      |
| 后端受限入口    | /swagger-ui/index.html、/v3/api-docs、/actuator/env 均为 401；健康响应不暴露组件详情                                                                                                                               |
| Supabase Free   | Session pooler 5432、sslmode=require；日志确认 PostgreSQL 17.11、ji schema 及 Flyway 历史表初始化成功，无业务迁移                                                                                                  |

数据库密码仅由用户在 Render 控制台填写；前端未配置数据库凭据，仓库未保存实际 .env 或密码。
Vercel 自动生成的 frontend-da-yz.vercel.app 和该次唯一部署域名保留平台登录保护；登录浏览器可访问，匿名 HTTP 会跳到 Vercel
登录页。对外访问使用上表生产域名，未关闭平台保护。
静态 vercel.json 不读取 BACKEND_ORIGIN；如控制台保留早期同名变量，它不会改变转发目标。修改后端地址须更新静态规则并重新部署。
本次没有触发 GitHub Release 工作流，没有覆盖已有标签或 Release；后续仅提交验收文档，不需要因文档提交重新部署应用。

未主动等待免费实例闲置 15 分钟，也未暂停云端数据库制造故障，因此休眠后唤醒、Supabase 自动暂停恢复与长期内存行为仍未专项验证。
Render 两次部署的应用启动约 103 秒；前端保留 8 秒超时和手动重试，不能据此承诺冷启动首次检查成功。当前仍为开发阶段工程框架验收，不是训练、饮食或账号业务验收。
