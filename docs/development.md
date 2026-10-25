# 开发环境

本文维护环境准备、配置、启动停止和部署步骤。产品范围见[产品说明](product.md)，技术依据见[架构约定](architecture.md)。

## 目录

- frontend/：网页应用，按 app、业务路由组 pages 和 shared 组织；目录、别名和检查命令见[前端工程规范](frontend-standards.md)。
- backend/：单个后端应用，根包 io.github.dayz316.ji，后续按业务包组织。
- infra/：本地 PostgreSQL 与 Redis 的 Compose 配置。
- docs/：按主题拆分的项目文档，统一入口为[核心目录](../AGENTS.md)。

## 本地启动

准备 Temurin Java 25 LTS、Node.js 24 LTS（至少 24.12）、pnpm 10.33.0，以及正在运行的 Docker Desktop Linux engine。以下 PowerShell 命令均从仓库根目录开始。

### macOS 的项目 Java 环境

本地、CI、Docker 统一使用 Java 25 的正式版本，不启用 --enable-preview。
保留其他项目的 Java 21；只在当前项目终端设置 JAVA_HOME。根据实际安装路径设置，例如本轮独立安装的位置：

~~~sh
export JAVA_HOME="$HOME/.local/share/ji/jdks/jdk-25.0.5+8/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"
java -version
cd backend
bash ./mvnw --version
bash ./mvnw spring-boot:run
~~~

上述独立安装路径不是仓库自带内容；新机器需先安装正式版 Temurin 25，并替换实际路径。
IDE 的项目 SDK、Maven Runner 和 Importer 均选 Java 25，不需要修改全局默认 Java。首次切换或移动包后先执行 bash ./mvnw clean verify，清除旧包的构建残留。
下文 PowerShell 流程用于 Windows；macOS 复制配置使用 cp，Maven 使用 bash ./mvnw。

### 1. 数据库

首次运行，复制本地配置；已有 .env 时不要覆盖：

~~~powershell
Copy-Item infra/.env.example infra/.env
Copy-Item backend/.env.example backend/.env
docker volume create docker_redisdata
docker compose -f infra/compose.yaml --env-file infra/.env up -d --wait
~~~

数据库容器名为 J-postgres，仅绑定本机 15432 端口，使用独立的 ji Compose 项目和数据卷。示例密码仅供本地开发；修改密码时同步修改两个 .env。已有数据卷中的数据库密码不会因修改环境变量自动改变。

Redis 容器名为 J-redis，由同一 ji Compose 项目管理，保留 6379 端口、AOF 持久化和原有外部数据卷 docker_redisdata。首次在新机器运行时，上面的 volume create 命令创建该卷；卷已存在时不会清空数据。应用当前尚未接入 Redis。

### 2. 后端

在一个终端中运行：

~~~powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
~~~

后端地址为 http://127.0.0.1:8080。Spring Boot 从 backend/.env 读取本地配置，系统环境变量优先；默认使用 dev 配置。首次 Maven Wrapper 运行需要联网下载 Maven 和依赖。

### 3. 前端

在另一个终端中，从仓库根目录运行：

~~~powershell
Set-Location frontend
pnpm install --frozen-lockfile
pnpm dev
~~~

打开 http://127.0.0.1:5173。首页保留真实后端连接状态，可点击“重新检查”；账号入口进入注册、登录、个人中心和会员页面。

开发代理默认转发 /api 和 /actuator 到 8080。需要修改时复制 frontend/.env.example 为 frontend/.env，再调整 API_PROXY_TARGET。

## 检查与验收

检查命令、覆盖范围及验收要求统一见[测试说明](testing.md)，接口访问策略见[架构约定](architecture.md)。
测试需要运行中的 Docker。Flyway V1 创建账号、会话和会员订阅表；仅修改代码不会更新已经部署的云端。

## 账号与会员开发

注册账号后进入个人中心；默认无会员订阅，无预置账号或密码。账号协议、会话规则与会员维护命令见[账号与会员](account-membership.md)。
本地 dev 可不提供 AUTH_SIGNING_KEY，每次启动生成临时签名密钥，旧 Access Token 失效后可通过仍有效的 Refresh Cookie 恢复。
生产必须通过环境变量提供 AUTH_SIGNING_KEY（至少 32 个随机字节的 Base64），可用 openssl rand -base64 32 生成后安全保存。
AUTH_COOKIE_SECURE 在 dev 默认为 false，在 prod 必须为 true；不要将本地 .env 中的 false 复制到云端。
签名密钥不得放入 VITE_*、仓库或验收日志。更换签名密钥会使旧 Access Token 失效，但不撤销数据库中仍有效的刷新会话。

## 生产配置边界

- 设置 SPRING_PROFILES_ACTIVE=prod，并通过环境变量提供必填的 DB_URL、DB_USERNAME、DB_PASSWORD；生产配置没有本地数据库默认值。
- 本地默认只监听 127.0.0.1；[后端镜像](../backend/Dockerfile)默认启用 prod 并监听 0.0.0.0。端口依次使用 SERVER_PORT、PORT、8080；Render 中不要设置 SERVER_PORT，以使用平台提供的 PORT。
- 生产环境的 Flyway 和 MyBatis-Plus 均使用 ji schema，Flyway 创建 schema，连接池最大 5、最小空闲 1；本地 dev 仍使用 public。
- 使用 HTTPS 和同源反向代理，将 /api 以及首页需要的两个健康检查路径转发到后端；其他 /actuator 路径不要公开。
- 前端构建产物位于 frontend/dist。生产站点需为 React Router 配置首页回退；接口路径应先于前端回退规则匹配。
- frontend 的 preview 命令仅用于预览静态产物，不包含开发代理，也不是生产服务器。
- VITE_* 值会进入浏览器构建产物，不能放数据库密码、AI 密钥或其他秘密。
- 生产环境默认禁用文档；仅公开健康检查、CSRF 初始化与必要认证入口，用户及会员接口要求登录，其余路径显式拒绝。

## Render + Vercel + Supabase 部署

当前 0.1.0 已部署，最新云端验证状态见[账号与会员部署验收](verification/2026-10-23-account-cloud-deployment.md)，此前框架证据见[首次部署验收](verification/2026-10-23-cloud-deployment.md)。
链路为浏览器 → Vercel 静态网页及同源代理 → Render 后端 → Supabase PostgreSQL。
项目当前处于开发阶段，统一使用 Render Free、Vercel Hobby（免费）和 Supabase Free，不启用付费实例、付费附加项或自动升级。
当前只自动部署 Production，Preview 已关闭；Spring prod 表示云端部署配置，项目阶段仍为开发阶段。
Supabase 只提供数据库，前端不使用其 SDK、Auth 或数据库凭据。

### 1. 准备 Supabase 数据库

1. 创建独立的免费 Supabase 项目，保存数据库密码；区域与后续 Render 服务尽可能接近。
2. 在项目 Connect 中选择 Session pooler，复制实际的主机、5432 端口、数据库名和用户名。共享池用户名通常是 postgres.项目标识，以控制台为准。
3. 为 Render 准备以下值；不要将包含密码的完整连接串粘贴进仓库或前端环境变量。

| Render 环境变量 | 值或格式 |
| --- | --- |
| SPRING_PROFILES_ACTIVE | prod，镜像已默认设置 |
| SERVER_ADDRESS | 0.0.0.0，镜像已默认设置 |
| DB_URL | jdbc:postgresql://实际池主机:5432/postgres?sslmode=require&currentSchema=ji |
| DB_USERNAME | Connect 中的 Session pooler 用户名 |
| DB_PASSWORD | 数据库密码，单独保存原始值，无需 URL 编码 |
| AUTH_SIGNING_KEY | 至少 32 个随机字节的 Base64，安全生成并仅保存在后端平台 |
| AUTH_COOKIE_SECURE | true，生产默认值；不得设为 false |

不要使用 Supabase 项目 HTTPS API 地址、anon key 或 service_role key 代替 JDBC 连接信息，也不要将 Transaction pooler 的 6543 端口用于此应用。
Session pooler 支持 IPv4 和会话能力，SSL 必须开启，见 [Supabase Spring Boot 指南](https://supabase.com/docs/guides/getting-started/quickstarts/spring-boot)。
sslmode=require 要求加密，但不等同于完整的服务器证书身份校验。

首次启动时 Flyway 使用数据库账号创建 ji schema、历史表及业务迁移表，账号需有创建 schema 和表的权限。
不需要手动创建业务表，也不修改 Supabase 的 auth、storage 等系统 schema；ji 不应加入 Supabase Data API 的 exposed schemas。
若 ji 已存在且包含非 Flyway 管理的对象，先核对归属；不要通过开启 baseline-on-migrate 或删除数据来绕过错误。

本项目只用 Flyway 管理应用结构。官方 Skill 中的 Supabase CLI migration、db pull 和 MCP apply_migration 流程不直接适用于本项目，不应与 Flyway 同时维护 ji schema。
快速入门中的 ddl-auto=update、示例表和种子数据也不适用，继续保持 validate。
当前开发期连接使用 postgres 项目账号；它不是最小权限的应用账号。接入真实用户数据前，应设计独立迁移账号与仅能访问 ji 的运行账号，并验证 Session pooler 的自定义角色连接方式；本轮没有创建账号或更换凭据。

### 2. 检查并部署 Render 后端

提交前按[测试说明](testing.md)执行对应检查。开发阶段 Render 配置 On Commit，main 中涉及 backend 目录的推送会自动构建部署，不等待 GitHub CI；CI 仍独立执行，须检查结果。Render 会构建 JAR，但镜像内不运行需要 Docker 的集成测试。

从仓库根目录可构建与 Render 架构一致的镜像：

~~~sh
docker build --platform linux/amd64 -t ji-backend:local backend
~~~

在 Render 创建 Web Service，连接本仓库并设置：

| 设置 | 值 |
| --- | --- |
| Language / Runtime | Docker |
| Branch | main，实际部署时核对提交 SHA |
| Root Directory | backend |
| Dockerfile Path | Dockerfile，相对 backend |
| Docker Build Context | .，相对 backend |
| Docker Command | 留空，使用镜像 ENTRYPOINT |
| Instance Type | Free |
| Health Check Path | /actuator/health/liveness |
| Auto-Deploy | On Commit，跟随 main 自动部署 |

填写上表数据库与认证环境变量后创建新部署。日常推送由 On Commit 自动触发；需要指定提交或回退时仍可人工操作，操作后重新核对 Auto-Deploy，因为 Deploy a specific commit 会关闭自动部署。不要使用 Restart service 应用尚未部署的新配置。不要设置 SERVER_PORT；平台的 PORT 会自动生效。
容器以 ji 用户运行，JVM 默认将最大堆设为容器可用内存的 60%，为其他 JVM 内存保留空间。
构建配置与工作目录关系见 [Render Docker](https://render.com/docs/docker) 和 [Monorepo 支持](https://render.com/docs/monorepo-support)。

记录 Render 实际生成的 HTTPS 源地址，例如 https://实际服务名.onrender.com，供下一步使用。
部署后分别检查 /actuator/health/liveness 和 /actuator/health：前者反映应用存活，后者还要求数据库正常，二者正常时均应返回 200 和 UP。
Render 使用存活探针，避免数据库短暂故障导致反复重启；部署验收仍必须检查包含数据库的整体健康状态。

### 3. 部署 Vercel 前端

使用 Vercel Hobby 免费方案导入同一仓库，Root Directory 选择 frontend，Framework Preset 选择 Vite，Node.js 选择 24.x。
[vercel.json](../frontend/vercel.json)已声明安装命令 corepack pnpm install --frozen-lockfile、构建命令 corepack pnpm build 和输出目录 dist。
在 Vercel Production 环境设置（此前 Preview 构建变量保留，但预览部署已关闭）：

| 环境变量 | 值 |
| --- | --- |
| ENABLE_EXPERIMENTAL_COREPACK | 1，匹配 packageManager 声明的 pnpm 10.33.0 |
| VITE_API_BASE_URL | 留空或不设置，保持同源请求 |
| VITE_SERVICE_WAKE_ENABLED | 可选：`true` 启用有时限的冷启动等待；默认关闭 |

`VITE_SERVICE_WAKE_ENABLED` 是公开的前端构建开关，只有精确值 `true` 启用；未设置、`false` 或其他值均关闭。需要等待 Render 免费实例唤醒时，在 **Vercel 前端项目**对应部署环境中添加该变量并重新构建部署；只在 Render 后端添加不会生效。关闭时删除变量或设为 `false`，同样重新构建；本地修改后重启 Vite。示例见[前端环境模板](../frontend/.env.example)。

后端地址在静态配置的三条外部转发规则中维护，当前为 https://ji-backend-1wzy.onrender.com。
更换 Render 服务地址时同步更新这些 destination，并重新检查和部署。无需设置 BACKEND_ORIGIN。
此前动态 vercel.mjs 在 Vercel Git 部署预校验中被拒绝，因此改用静态配置，见 [Vercel 配置](https://vercel.com/docs/project-configuration/vercel-json)。包管理器说明见 [Package Managers](https://vercel.com/docs/package-managers)。

转发顺序为 /api/:path*、/actuator/health、/actuator/health/liveness，均保留后端原路径；最后才将页面请求回退到 /index.html。
现有静态文件由 Vercel 提供；其他 /actuator 路径没有后端转发规则。不要另加覆盖 API 的全站转发，也不需要开放后端 CORS。

配置通过 git.deploymentEnabled 的分支规则只允许 main 自动部署（** 为 false，main 为 true）。main 推送触发 Production，其他分支不生成 Preview；平台同时设置 previewDeploymentsDisabled=true。Vercel 构建与 GitHub CI 独立运行，未设置等待全部 CI 通过的部署门禁。正式版本标签与 GitHub Release 仍由人工触发，见[版本管理](versioning.md)。

### Preview Deployment 已关闭

当前开发阶段直接使用 main 的 Production 自动部署，不创建 Preview。关闭预览不影响现有生产域名、访问保护、Render On Commit 或数据库。此前 Preview 的 Corepack 环境变量可以保留，不会自行触发部署。

main 部署 Ready 后核对 SHA、静态资源、/login 子路径、健康 JSON 与匿名接口拒绝规则，并查看对应 GitHub CI。前后端独立部署，配套接口修改需保持兼容。

将来恢复 Preview 时须重新确认后端目标和数据隔离；静态转发规则仍指向现有开发期 Render 后端，环境变量不会自动覆盖该地址。

### Web Analytics

Vercel frontend 项目的 Web Analytics 已在控制台开启，继续使用 Hobby 免费方案。前端通过 @vercel/analytics/react 在入口挂载 Analytics，采集页面访问，不添加自定义业务事件或用户身份。上报前移除 URL 查询参数与片段；开发模式使用 SDK 调试模式。

修改提交推送 main 后由 Vercel 自动部署，仍须检查对应 CI 与部署 SHA。部署后访问页面并切换路由，在浏览器确认统计脚本与采集请求正常，随后在 Vercel Analytics 核对新增数据。平台开关开启及本地构建通过不代表线上采集已生效；SDK 是否上线与采集验收须按实际部署核验。

官方接入步骤见 [Web Analytics Quickstart](https://vercel.com/docs/analytics/quickstart)。不要为本次接入升级套餐、开通付费事件或修改现有代理规则。

### 4. 验收、免费限制与回退

- 首页显示真实的“已连接”，点击“重新检查”可再次成功；直接打开非首页路径应进入 React 的“页面不存在”，不是平台 404。
- 从 Vercel 域名请求 /actuator/health 应取得后端 JSON；/api/v1/plans 应返回后端 401 ProblemDetail，不能变成首页 HTML。
- 直接检查 Render 地址，生产 Swagger、API 文档及其他 Actuator 入口保持 401；健康检查不暴露组件详情。
- Render Free 闲置 15 分钟会休眠，唤醒约一分钟，见[免费实例限制](https://render.com/docs/free)。未启用冷启动等待时，前端保持单次 8 秒超时，首次可能显示连接异常，待启动后可手动重试。启用上述开关后，首页检查与登录恢复共享当前连接等待：检查整体健康 `/actuator/health`，单次最多 8 秒，失败后间隔 3 秒重试，整轮最多 120 秒；8 秒后提示首次连接可能需要约一分钟，就绪后自动继续恢复登录。只对网络错误、超时、502/503/504 和非预期健康响应重试；其他 HTTP 错误立即失败。到期显示服务暂不可用并提供手动重试，首页重新检查成功还会恢复因连接失败中断的登录恢复。
- 冷启动等待保留首页浏览、局部反馈与原有认证语义，不自动重放登录、注册等提交请求。仅页面初始化、现有会话恢复入口及手动重试会触发，成功、失败或取消后停止；不执行后台保活、不改变免费套餐，也不保证 120 秒内启动。受控验证与云端边界见[唤醒体验验收](verification/2026-10-26-service-wake.md)。
- Supabase Free 低活跃项目可能暂停；在控制台 Resume project 后确认数据库恢复，再检查后端，见[暂停与恢复说明](https://supabase.com/docs/guides/platform/free-project-pausing)。不要把暂停当成密码错误反复重置密码。
- Supabase Free 不应依赖付费方案的每日备份恢复能力。录入需要保留的数据后，定期手工导出并离线保存，结构变更前额外备份，见[官方备份说明](https://supabase.com/docs/guides/platform/backups)。可使用 Supabase CLI db dump，或兼容数据库版本的 pg_dump；导出范围至少包含 ji 的结构、数据和 Flyway 历史表，并在独立测试库验证恢复。密码通过安全输入提供，导出文件不进入仓库。本轮未执行备份或恢复演练。
- 配置修改失败时恢复上一次有效环境变量，并重新部署之前验证过的提交；Vercel 可回退到已验证部署，Render Free 的回退历史有限。记录前后端各自的 SHA 和部署 URL，不覆盖 Git 标签或已发布版本。
- 回退应用不会回退数据库。当前已有 V1 业务迁移；发布前须备份并核对兼容性，不能用 Flyway clean 或删除 Supabase 项目回退。

连接失败优先检查真实原因：Render 是否监听 0.0.0.0 和 PORT、是否使用 Session pooler 的用户名、SSL 与密码是否正确、数据库是否暂停、账号是否有 ji schema 权限。
后端存活但整体健康失败时检查数据库；Vercel 配置报错时检查 vercel.json；前端 API 返回 HTML 时检查代理规则和 VITE_API_BASE_URL。

官方 Skill、MCP 的接入与使用边界见[云平台 AI 工具](cloud-ai-tools.md)。平台探针只检查存活，不能替代数据库检查；发布验收仍要求整体健康为 UP。更新环境变量后要创建新部署，Render 的 Restart service 使用当前部署的原配置，不用于应用尚未部署的环境变量改动，见[部署说明](https://render.com/docs/deploys#restarting-a-service)。

## 停止本地服务

~~~powershell
docker compose -f infra/compose.yaml --env-file infra/.env stop
~~~

此命令保留数据卷。前后端开发终端用 Ctrl+C 停止。

## 常见问题

- Docker engine 未启动：先启动 Docker Desktop，并确认使用 Linux engine。
- 15432 端口被占用：同步修改 infra/.env 的 POSTGRES_PORT 与 backend/.env 的 DB_URL。
- 8080 端口被占用：修改后端 SERVER_PORT，并同步前端 API_PROXY_TARGET。
- 仅修改 Compose 密码后连接失败：已有数据卷不会自动修改数据库角色密码，不要通过删除数据卷处理已有数据。
- 前端显示连接异常：先检查后端健康入口和日志；环境变量、端口与数据库连通性均需核对。
- Redis 外部卷不存在：先运行 docker volume create docker_redisdata；不要删除已有卷来修复连接问题。

## 管理员命令

在 backend 目录，先确认数据库环境变量指向目标数据库，并使用当前构建的 Jar。普通服务不会自动创建管理员。开发验证使用独立测试库；不要误连云端。

macOS/zsh 初始化管理员（密码按交互提示输入，避免命令历史保存明文）：

~~~sh
read -s 'ADMIN_INITIAL_PASSWORD?管理员初始密码：'
export ADMIN_INITIAL_PASSWORD
java -jar target/ji-backend-0.1.0.jar --spring.profiles.active=dev,identity-cli --app.identity.command-enabled=true --action=initialize
unset ADMIN_INITIAL_PASSWORD
~~~

成功仅输出用户 UUID。initialize 固定用户名 admin，已存在则失败；密码不能为空且最多 128 位。初始凭据由操作人提供，不保存在源码或示例文件中。

提升已核实的现有账号：

~~~sh
java -jar target/ji-backend-0.1.0.jar --spring.profiles.active=dev,identity-cli --app.identity.command-enabled=true --action=promote --user-id=<用户UUID>
~~~

生产命令需改为 prod,identity-cli，并提供完整生产数据库及签名密钥配置；本次未执行云端命令。不要通过启动 Web 服务的配置自动提升账号。

管理员与普通用户使用统一 /login 登录；/users 为管理员只读用户列表。后端需包含 V2 迁移才支持该功能，本地前端连接旧云端后端时不会出现管理员能力。
