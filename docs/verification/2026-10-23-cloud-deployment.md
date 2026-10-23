# 2026-10-23 部署配置验收

## 范围与环境

本记录覆盖 Render Docker 后端、Vercel 同源代理和 Supabase PostgreSQL 生产配置。
基于提交 766daf463dac021c69cb4baad80a618595cd75e8 的工作区修改；不代表该提交本身已有这些部署配置。
首次配置验收时版本为 0.0.1。随后按用户要求同步升级为 0.0.2，提交并推送远程，再进行人工云端部署；确切 SHA 与云端结果在部署后记录。
项目处于开发阶段，平台选择限定为 Render Free、Vercel Hobby（免费）、Supabase Free，不启用付费资源或附加项。
Spring prod 与平台 Production 表示本次云端部署所用配置及目标，项目阶段仍为开发阶段。

环境：macOS arm64、Docker Desktop 29.8.0 Linux engine、Java 21.0.12.1；前端使用临时 Node.js 24.22.1、pnpm 10.33.0，不更改机器默认 Node。
具体部署步骤和配置值格式统一见[开发环境](../development.md)，测试规范见[测试说明](../testing.md)。

## 检查结果

| 检查 | 实际结果 |
| --- | --- |
| bash ./mvnw --batch-mode --no-transfer-progress verify | 通过，7 项测试，0 失败；覆盖 dev/prod 入口限制、真实数据库故障恢复、生产 schema/JPA/Flyway 一致及连接池大小 |
| corepack pnpm install --frozen-lockfile --registry=https://registry.npmjs.org | 通过，未修改锁文件或依赖版本 |
| corepack pnpm typecheck、lint、build | 均通过；Vite 产物已生成，不代表云端网页验收 |
| node --test scripts/tooling.test.mjs | 通过，7 项工具测试 |
| node scripts/check-docs.mjs、node scripts/version.mjs release-check 0.0.2 | 通过；文档链接有效，版本已同步为 0.0.2，更新日志有效 |
| Vercel 配置加载与路由转换 | 通过；使用临时安装的官方 @vercel/routing-utils 6.6.0，缺失或非法 BACKEND_ORIGIN 被拒绝；API/两个健康路径保留原路径，其他健康子路径不转发，静态文件优先，页面回退最后，Git 自动部署关闭 |
| Vercel 配置字段 schema 检查 | 所使用字段通过官方 JSON schema 对应定义的校验；完整官方 schema 存在无关字段的 draft 混用，未将其全量校验宣称为通过 |
| docker build --platform linux/amd64 -t ji-backend:local backend | 通过，Temurin 21 Jammy 多阶段构建；镜像为 linux/amd64、USER ji、直接 Java ENTRYPOINT |
| 镜像正常运行与生产入口检查 | 通过；容器外部可访问 PORT=10000，健康状态 UP 且不含组件详情；Swagger、API 文档、其他 Actuator 与匿名 GET API 返回 401 ProblemDetail，POST API 返回 403 |
| 生产 schema | 在独立 PostgreSQL 18.6 容器上通过；应用创建的唯一表为 ji.flyway_schema_history，未在 public 创建应用表 |
| 端口优先级 | 通过；仅 PORT 时使用 10000，同时设置 SERVER_PORT=8088 时使用 8088，均不设置时使用 8080 |
| 镜像数据库故障恢复 | 通过；暂停测试数据库时整体健康 503 / DOWN、liveness 200；恢复数据库后整体健康回到 200 |
| 数据库配置缺失 | 逐一移除 DB_URL、DB_USERNAME、DB_PASSWORD，均以退出码 1 拒绝启动；未回退到本地数据库，未发生 OOM。URL 缺失时表现为 JDBC URL 配置错误，账号或密码缺失时表现为认证失败 |

本机全局 npm registry 指向不可达的公司内网源，首次安装失败；仅对本次安装显式指定官方 registry 后通过，未改全局设置。
首次使用未指定 Ubuntu 版本的 Temurin 标签进行 amd64 模拟构建时，Maven 解压报 Function not implemented；最终 Dockerfile 固定使用 21-jdk-jammy / 21-jre-jammy，构建及正常运行检查通过。
容器以 512 MiB 内存上限运行，正常运行单次采样为 389.9 MiB；这是本地模拟环境采样，Render 实际运行资源仍待云端验证。
验证工具及日志位于临时目录，不提交依赖目录、构建产物、密码或日志。
本次创建的测试数据库、应用容器及测试网络均已清理；本地构建镜像 ji-backend:local 保留供复查。

## 云端待验证

未连接 Render、Vercel 或 Supabase 项目，没有创建云端资源，没有注入真实云端密码。
以下项目均待实际部署后验证，不能以本地构建结果替代：

- Supabase Session pooler 的 SSL、账号权限、ji schema 创建与实际版本兼容性。
- Render 平台 PORT、健康检查、免费实例内存与冷启动行为。
- Vercel 实际构建、Production 变量、静态资源、子路径回退和对 Render 的同源转发。
- 网页真实显示“已连接”、手动重新检查、冷启动恢复及生产入口限制。

云端验收时补记检查通过的确切前后端提交 SHA、部署 URL、时间及结果，不记录凭据。
