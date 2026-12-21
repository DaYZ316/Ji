# 开发环境

本文维护环境准备、配置、启动停止和部署步骤。产品范围见[产品说明](product.md)，技术依据见[架构约定](architecture.md)。

## 目录

- frontend/：网页应用，按 app、业务路由组 pages 和 shared 组织；目录、别名和检查命令见[前端工程规范](frontend-standards.md)。
- backend/：单个后端应用，根包 io.github.dayz316.ji，后续按业务包组织。
- infra/：本地 PostgreSQL 与 Redis 的 Compose 配置。
- docs/：按主题拆分的项目文档，统一入口为[核心目录](../AGENTS.md)。

## 本地启动

准备 Temurin Java 25 LTS、Node.js 24 LTS（至少 24.12）、pnpm 10.33.0，以及正在运行的 Docker Desktop Linux engine。以下
PowerShell 命令均从仓库根目录开始。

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
IDE 的项目 SDK、Maven Runner 和 Importer 均选 Java 25，不需要修改全局默认 Java。首次切换或移动包后先执行 bash ./mvnw clean
verify，清除旧包的构建残留。

Windows 上可能同时装有 Java 21 与 25。先在 `Get-ChildItem "$env:USERPROFILE\.jdks"` 找到 25 的实际目录，只在当前 PowerShell
会话设置 `$env:JAVA_HOME='…\jdk-25…'`，再运行 `.\mvnw.cmd`。若编译报“不支持发行版本 25”，说明当前终端仍指向 Java
21，先核对 `java -version` 与 `$env:JAVA_HOME`，不要修改项目的 `<java.version>`。
下文 PowerShell 流程用于 Windows；macOS 复制配置使用 cp，Maven 使用 bash ./mvnw。

### 1. 数据库

当前开发使用现有远端数据库，暂不启动本地 PostgreSQL。首次运行复制后端配置，已有 .env 时不要覆盖：

~~~powershell
Copy-Item backend/.env.example backend/.env
~~~

在 `backend/.env` 填写远端数据库的 `DB_URL`、`DB_USERNAME` 和 `DB_PASSWORD`；文件不提交。后端启动会执行
Flyway，连接前确认目标数据库及迁移状态。`infra/compose.yaml` 保留本地 PostgreSQL 配置，当前无需启动或删除数据卷。

Redis 容器名为 J-redis，由同一 ji Compose 项目管理，保留 6379 端口、AOF 持久化和原有外部数据卷
docker_redisdata。当前个人资料缓存使用云端 Upstash，无需启动本地 Redis；关闭缓存时也无需 Redis。

### 2. 后端

在一个终端中运行：

~~~powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
~~~

后端地址为 http://127.0.0.1:8080。Spring Boot 从 backend/.env 读取本地配置，系统环境变量优先；默认使用 dev 配置。首次 Maven
Wrapper 运行需要联网下载 Maven 和依赖。

Docker 本地后端单独使用 `backend/.env.docker.local`，不读取普通本地后端的 `backend/.env`。首次使用时将远端数据库、OAuth 和
AI 等配置填入该文件，不提交密钥。构建镜像后从仓库根目录启动：

两份文件的变量清单以 `backend/.env.example` 为准，各自保留环境值。普通本地 `SERVER_ADDRESS=127.0.0.1`，Docker 本地为
`0.0.0.0`；两者均使用远端数据库、dev profile 和本地 HTTP Cookie。`AI_ALLOW_LOCAL_API=true` 仅用于可信本地开发。Render 使用
prod profile、Secure Cookie 和平台 PORT，不设置 SERVER_PORT，且关闭本地 AI 网络访问。共用数据库的实例须使用同一有效
`AI_ENCRYPTION_KEY` 才能读取已有 AI 凭据；不得生成新主密钥覆盖旧值。

~~~powershell
docker compose -f infra/compose.backend.yaml up -d --build
~~~

Compose 使用 dev 配置并绑定本机 8080；宿主机与容器不要同时占用该端口。修改 `.env.docker.local` 后再次执行
`docker compose -f infra/compose.backend.yaml up -d` 使 Compose 重新创建容器；单纯重启不会更新环境变量。后端启动会检查并执行
Flyway 迁移，连接前确认远端数据库及迁移状态。

后端源码变更后使用 `up -d --build` 更新镜像；仅重新创建容器仍会运行旧镜像。排查环境开关不生效时，同时核对容器环境变量与镜像内实际代码。

### 3. 前端

在另一个终端中，从仓库根目录运行：

~~~powershell
Set-Location frontend
pnpm install --frozen-lockfile
pnpm dev
~~~

打开 http://127.0.0.1:5173。首页保留真实后端连接状态，可点击“重新检查”；账号入口进入注册、登录、个人中心和会员页面。

前端目录下可用启动指令选择后端，前端地址均为 `http://127.0.0.1:5173`：

- `pnpm dev:local`：将 `/api` 和 `/actuator` 转发到本机 `http://127.0.0.1:8080`。
- `pnpm dev:cloud`：转发到现有 Render 后端 `https://ji-backend-1wzy.onrender.com`。
- `pnpm dev`：使用 `API_PROXY_TARGET`，未设置时默认转发到本机 8080；自定义地址可在 `frontend/.env` 中设置。

两个指定后端的指令优先于 `API_PROXY_TARGET`；`VITE_API_BASE_URL` 应留空，以便浏览器请求经过同源代理。切换后端需停止当前
Vite 进程并重新运行对应指令。Render 地址变更时，同时更新 `frontend/vite.config.ts` 和 `frontend/vercel.json`。

合并或批量替换源码后，若页面报 Hook 返回值类型不匹配（如 `live.map is not a function`），先比较 5173 服务返回的 `/src/...`
模块与磁盘源码。已遇到 Vite 仍返回旧调用方、新 Hook 已返回对象的混用；确认响应陈旧后，保留原端口与 `--mode` 重启现有 Vite
实例，再核对实际模块响应，避免给正确源码添加数组兜底或重复启动服务。

源码模块改名后若动态导入失败，检查 Vite 转换后的调用方是否仍引用旧路径。用 `Accept: application/javascript` 请求控制台里的模块地址，并核对状态码与 Content-Type，普通请求可能收到状态为 200 的 HTML 回退页。

## 检查与验收

检查命令、覆盖范围及验收要求统一见[测试说明](testing.md)，接口访问策略见[架构约定](architecture.md)。
测试需要运行中的 Docker。Flyway V1 创建账号、会话和会员订阅表；仅修改代码不会更新已经部署的云端。

## 账号与会员开发

注册账号后进入个人中心；默认无会员订阅，无预置账号或密码。账号协议、会话规则与会员维护命令见[账号与会员](account-membership.md)。
本地 dev 可不提供 AUTH_SIGNING_KEY，每次启动生成临时签名密钥，旧 Access Token 失效后可通过仍有效的 Refresh Cookie 恢复。
生产必须通过环境变量提供 AUTH_SIGNING_KEY（至少 32 个随机字节的 Base64），可用 openssl rand -base64 32 生成后安全保存。
AUTH_COOKIE_SECURE 在 dev 默认为 false，在 prod 必须为 true；不要将本地 .env 中的 false 复制到云端。
签名密钥不得放入 VITE_*、仓库或验收日志。更换签名密钥会使旧 Access Token 失效，但不撤销数据库中仍有效的刷新会话。

## GitHub OAuth 配置

GitHub 登录需要单独创建 OAuth App；不使用开发者个人访问 Token，也不由 Supabase Auth 托管。未配置时按钮会提示暂不可用，不影响用户名密码登录。

1. 在 [GitHub Developer settings → OAuth Apps](https://github.com/settings/developers) 选择 **New OAuth App**。
2. 本地 **Homepage URL** 填 `http://127.0.0.1:5173`， **Authorization callback URL** 填
   `http://127.0.0.1:5173/api/v1/auth/github/callback`；回调使用网页地址，经过 Vite 同源代理转发到后端。不要填后端 8080，否则相对路径回跳会留在后端地址；线上不同域时 Cookie 也无法供网页会话使用。访问页面须统一使用 `
   127.0.0.1`，不要混用 localhost。
3. 将 Client ID 与生成的 Client Secret 填入已有 `backend/.env`，不要覆盖其余配置：

~~~dotenv
GITHUB_OAUTH_CLIENT_ID=你的_Client_ID
GITHUB_OAUTH_CLIENT_SECRET=你的_Client_Secret
GITHUB_OAUTH_CALLBACK_URL=http://127.0.0.1:5173/api/v1/auth/github/callback
~~~

4. 重启后端，Flyway 自动执行尚未应用的 V4 / V5；前端复用现有 5173 服务。已绑定身份授权后回到原目标页，未指定目标时进入
   `/home`；未绑定身份进入 `/welcome`，选择验证已有账号或注册后绑定。取消、失效或失败在完成页显示全局通知，可返回登录页重新发起。个人中心提供绑定、覆盖、解绑及历史无密码账号的补设密码入口。
5. 同一个 OAuth App 可配置多个回调，当前 GitHub 上限为 10 个；本地与线上可共用 Client ID / Secret，各自的后端实例只配置当前环境的
   GITHUB_OAUTH_CALLBACK_URL。线上三个变量只设置在 Render 后端，`AUTH_COOKIE_SECURE=true`；不写入任何 VITE_* 变量。线上回调经
   Vercel `/api` 代理转发，不能填 Render 域名。关闭回调通配匹配，填写与后端配置完全相同的地址。若日后需要凭据或管理权限隔离，再拆分应用。

配置的生产回调须为 HTTPS，本机后端配置允许 HTTP loopback。共用云端后端时，浏览器从 `http://127.0.0.1:5173` 发起 GitHub
授权会选择已注册的本地回调；其他来源使用后端配置的回调，授权和换取 Token 使用相同地址。回调选择绑定到授权流程，不能任意提供
URL；客户端须统一访问 `127.0.0.1:5173`。生产 Secure Cookie 在本地 loopback 的实际浏览器行为及完整授权仍待验收。授权地址与
Token/API 地址固定为 GitHub 官方端点，不从请求 Host 或转发头推导回调。Client Secret 不进版本控制、不在聊天或日志输出。

2026-10-27 已通过用户浏览器在 DaYZ316 账号下注册 [迹 Ji](https://github.com/settings/applications/3967921)，Homepage 为
`https://frontend-rho-hazel-40.vercel.app`，同时保存以下两条回调，均未开启通配匹配；Device Flow 未开启，注册时保留默认的
Token 到期设置。

- 线上：`https://frontend-rho-hazel-40.vercel.app/api/v1/auth/github/callback`
- 本地：`http://127.0.0.1:5173/api/v1/auth/github/callback`

用户确认后已生成 Client Secret，并将 Client ID、Secret 和本地 callback 写入本机被 Git 忽略的 `backend/.env`（权限
600）。原先没有该文件，本次只创建三项 OAuth 配置，其他数据库与启动配置仍按既有来源提供；本机后端重启后读取新值。2026-10-28
已将同一 OAuth App 的凭据与线上回调配置到 Render ji-backend，并部署构建 c24e72a；线上平台列表已返回
GitHub，真实授权仍待用户验收。本地与线上分别回调的后端调整需部署后生效；部署状态按实际提交核验。账号、state、会话和权限边界见[账号与会员](account-membership.md#github-oauth-登录2026-10-27)
，多回调能力见 [GitHub 官方创建应用文档](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)
，协议依据为 [GitHub 官方 OAuth 文档](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)。

## Google OAuth 配置

Google 登录使用网页 OAuth 客户端和 OpenID Connect，权限为 `openid email profile`。在 Google Cloud Console 的 Google Auth
Platform 创建 External
应用和网页客户端，注册前端同源回调：本地 `http://127.0.0.1:5173/api/v1/auth/oauth/google/callback`，线上使用公开前端域名加同一路径。浏览器访问本地时使用
127.0.0.1，回调由 Vite 或 Vercel 转发。

后端配置 `GOOGLE_OAUTH_CLIENT_ID`、`GOOGLE_OAUTH_CLIENT_SECRET`、`GOOGLE_OAUTH_CALLBACK_URL`；本地写入被忽略的
`backend/.env`，线上仅设置在 Render，密钥不进入前端或版本控制。生产回调必须 HTTPS；本地来源可以选用固定 loopback
回调。配置后需要重启或部署，真实授权须另行验收。

### 后续平台接入

在 identity 的 `internal.service` 实现 `OAuthProvider`，提供唯一小写代码、名称、配置状态、授权 URL 和身份交换；返回
`ExternalIdentity(subject, displayName)`，subject 必须为平台内稳定身份（OIDC 等按供应方要求包含 issuer
范围），不能使用昵称或邮箱替代。Spring 自动注册适配器，通用数据模型、绑定事务与完成页无需修改。新平台凭据仅保留后端，沿用
HTTPS / PKCE / 超时 / 不记录 Token 的约束。未实现的平台不增加占位适配器。

个人中心读取可用平台注册表和实际绑定元数据。登录页保留现有三个按钮，未来新增平台时扩展按钮元数据和对应平台代码，复用通用授权入口；不移除或重排
Google / 微信按钮。GitHub 的既有 callback、环境变量与 OAuth App 均兼容，不需修改本机 Secret 或平台设置。

源码删除或替换 OAuth 类后，后端打包需使用 `clean -DskipTests package`，清除旧 class，避免本地 Spring 继续扫描已删除的
GitHub 专属 Bean。

## 生产配置边界

- 设置 SPRING_PROFILES_ACTIVE=prod，并通过环境变量提供必填的 DB_URL、DB_USERNAME、DB_PASSWORD；生产配置没有本地数据库默认值。
- 本地默认只监听 127.0.0.1；[后端镜像](../backend/Dockerfile)默认启用 prod 并监听 0.0.0.0。端口依次使用
  SERVER_PORT、PORT、8080；Render 中不要设置 SERVER_PORT，以使用平台提供的 PORT。
- 生产环境的 Flyway 和 MyBatis-Plus 均使用 ji schema，Flyway 创建 schema，连接池最大 5、最小空闲 1；本地 dev 仍使用 public。
- 使用 HTTPS 和同源反向代理，将 /api 以及首页需要的两个健康检查路径转发到后端；其他 /actuator 路径不要公开。
- 前端构建产物位于 frontend/dist。生产站点需为 React Router 配置首页回退；接口路径应先于前端回退规则匹配。
- frontend 的 preview 命令仅用于预览静态产物，不包含开发代理，也不是生产服务器。
- VITE_* 值会进入浏览器构建产物，不能放数据库密码、AI 密钥或其他秘密。
- 生产环境默认禁用文档；仅公开健康检查、CSRF 初始化与必要认证入口，用户及会员接口要求登录，其余路径显式拒绝。

## Render + Vercel + Supabase 部署

当前 0.1.0 已部署，最新云端验证状态见[账号与会员部署验收](verification/2026-10-23-account-cloud-deployment.md)
，此前框架证据见[首次部署验收](verification/2026-10-23-cloud-deployment.md)。
链路为浏览器 → Vercel 静态网页及同源代理 → Render 后端 → Supabase PostgreSQL。
项目当前处于开发阶段，统一使用 Render Free、Vercel Hobby（免费）和 Supabase Free，不启用付费实例、付费附加项或自动升级。
当前只自动部署 Production，Preview 已关闭；Spring prod 表示云端部署配置，项目阶段仍为开发阶段。
Supabase 只提供数据库，前端不使用其 SDK、Auth 或数据库凭据。

### 1. 准备 Supabase 数据库

1. 创建独立的免费 Supabase 项目，保存数据库密码；区域与后续 Render 服务尽可能接近。
2. 在项目 Connect 中选择 Session pooler，复制实际的主机、5432 端口、数据库名和用户名。共享池用户名通常是
   postgres.项目标识，以控制台为准。
3. 为 Render 准备以下值；不要将包含密码的完整连接串粘贴进仓库或前端环境变量。

| Render 环境变量        | 值或格式                                                                    |
|------------------------|-----------------------------------------------------------------------------|
| SPRING_PROFILES_ACTIVE | prod，镜像已默认设置                                                        |
| SERVER_ADDRESS         | 0.0.0.0，镜像已默认设置                                                     |
| DB_URL                 | jdbc:postgresql://实际池主机:5432/postgres?sslmode=require&currentSchema=ji |
| DB_USERNAME            | Connect 中的 Session pooler 用户名                                          |
| DB_PASSWORD            | 数据库密码，单独保存原始值，无需 URL 编码                                   |
| AUTH_SIGNING_KEY       | 至少 32 个随机字节的 Base64，安全生成并仅保存在后端平台                     |
| AUTH_COOKIE_SECURE     | true，生产默认值；不得设为 false                                            |

不要使用 Supabase 项目 HTTPS API 地址、anon key 或 service_role key 代替 JDBC 连接信息，也不要将 Transaction pooler 的
6543 端口用于此应用。
Session pooler 支持 IPv4 和会话能力，SSL
必须开启，见 [Supabase Spring Boot 指南](https://supabase.com/docs/guides/getting-started/quickstarts/spring-boot)。
sslmode=require 要求加密，但不等同于完整的服务器证书身份校验。

首次启动时 Flyway 使用数据库账号创建 ji schema、历史表及业务迁移表，账号需有创建 schema 和表的权限。
不需要手动创建业务表，也不修改 Supabase 的 auth、storage 等系统 schema；ji 不应加入 Supabase Data API 的 exposed schemas。
若 ji 已存在且包含非 Flyway 管理的对象，先核对归属；不要通过开启 baseline-on-migrate 或删除数据来绕过错误。

本项目只用 Flyway 管理应用结构。官方 Skill 中的 Supabase CLI migration、db pull 和 MCP apply_migration 流程不直接适用于本项目，不应与
Flyway 同时维护 ji schema。
快速入门中的 ddl-auto=update、示例表和种子数据也不适用，继续保持 validate。
当前开发期连接使用 postgres 项目账号；它不是最小权限的应用账号。接入真实用户数据前，必须落实独立迁移账号与仅能访问 ji
的运行账号，并验证 Session pooler
的自定义角色连接方式；本轮没有创建账号或更换凭据。账号权限、迁移数据源分离及生产使用前要求统一见[数据库规范](database-standards.md#生产使用前必须完成)。

### 2. 检查并部署 Render 后端

提交前按[测试说明](testing.md)执行对应检查。开发阶段 Render 配置 On Commit，main 中涉及 backend 目录的推送会自动构建部署，不等待
GitHub CI；CI 仍独立执行，须检查结果。Render 会构建 JAR，但镜像内不运行需要 Docker 的集成测试。

从仓库根目录可构建与 Render 架构一致的镜像：

~~~sh
docker build --platform linux/amd64 -t ji-backend:local backend
~~~

在 Render 创建 Web Service，连接本仓库并设置：

| 设置                 | 值                            |
|----------------------|-------------------------------|
| Language / Runtime   | Docker                        |
| Branch               | main，实际部署时核对提交 SHA  |
| Root Directory       | backend                       |
| Dockerfile Path      | Dockerfile，相对 backend      |
| Docker Build Context | .，相对 backend               |
| Docker Command       | 留空，使用镜像 ENTRYPOINT     |
| Instance Type        | Free                          |
| Health Check Path    | /actuator/health/liveness     |
| Auto-Deploy          | On Commit，跟随 main 自动部署 |

填写上表数据库与认证环境变量后创建新部署。日常推送由 On Commit 自动触发；需要指定提交或回退时仍可人工操作，操作后重新核对
Auto-Deploy，因为 Deploy a specific commit 会关闭自动部署。不要使用 Restart service 应用尚未部署的新配置。不要设置
SERVER_PORT；平台的 PORT 会自动生效。
容器以 ji 用户运行，JVM 默认将最大堆设为容器可用内存的 60%，为其他 JVM 内存保留空间。
构建配置与工作目录关系见 [Render Docker](https://render.com/docs/docker)
和 [Monorepo 支持](https://render.com/docs/monorepo-support)。

记录 Render 实际生成的 HTTPS 源地址，例如 https://实际服务名.onrender.com，供下一步使用。
部署后分别检查 /actuator/health/liveness 和 /actuator/health：前者反映应用存活，后者还要求数据库正常，二者正常时均应返回
200 和 UP。
Render 使用存活探针，避免数据库短暂故障导致反复重启；部署验收仍必须检查包含数据库的整体健康状态。

### Render 免费后端外部保活

2026-10-27 用户确认使用 [cron-job.org](https://cron-job.org/) 的免费外部定时任务，减少 Render Free
因无人访问而休眠。任务由外部服务调度，独立于电脑、浏览器、前端页面和 CI；无需新增后端接口或前端轮询。账号注册、登录及邮箱验证由用户本人完成，不能把密码、验证码或
API key 写入仓库。

配置前核对 Render 当前工作区、现有 `ji-backend` 的地址和 Free 套餐，并检查 cron-job.org 是否已有同目标任务；已有任务原地更新，避免重复保活。

| 设置                 | 值                                                                      |
|----------------------|-------------------------------------------------------------------------|
| 名称                 | Ji 后端保活                                                             |
| URL                  | `https://ji-backend-1wzy.onrender.com/actuator/health/liveness`         |
| 请求方式             | GET                                                                     |
| 调度                 | 全天每 5 分钟，时区 Asia/Shanghai，不设置到期时间                       |
| 超时                 | 30 秒                                                                   |
| 重定向               | 不将 3xx 判定为成功                                                     |
| 认证、Cookie、请求体 | 均不设置                                                                |
| 执行记录             | 开启，保留响应以便核对 UP 与响应耗时                                    |
| 通知                 | 连续失败 3 次、故障后恢复、任务被自动停用时通知账号邮箱；成功运行不通知 |

首次启用前先访问存活接口唤醒服务，再分别核对 `/actuator/health/liveness` 与 `/actuator/health` 均返回 HTTP 200 和 JSON
`status: UP`。保活只检查应用存活，不查询数据库、不续接用户会话；存活成功不能证明数据库或业务正常。

冷启动可能超过 cron-job.org 的 30
秒超时，此时请求可能已经触发唤醒，由下一轮正常调度检查恢复，不追加密集重试。长时间连续失败可能使任务被自动停用，收到通知后先排查故障，再手动重新启用。服务限制见 [cron-job.org FAQ](https://cron-job.org/en/faq/)
，通知字段见 [REST API](https://docs.cron-job.org/rest-api.html)。

Render Free 在连续 15 分钟没有入站流量后可能休眠；外部保活只能减少闲置休眠，不能防止平台重启、调度故障或额度耗尽。每个工作区每自然月共享
750 免费实例小时，单实例连续运行 31 天约需 744 小时；启用前在工作区 Billing 的 Monthly Included Usage 核对本月剩余额度及其他
Free 服务，不能仅凭单实例计算认为额度足够。额度耗尽后的暂停和其他限制见 [Render 免费说明](https://render.com/docs/free)
。继续使用 Free，不启用付费实例、附加项或自动升级。

验收时停止本轮人工健康探测并关闭本轮打开的控制台标签页，依靠外部任务运行至少 30 分钟，随后从执行历史核对至少连续 6
次定时执行成功、实际执行间隔和响应耗时。手动执行成功不能替代定时执行验收。记录任务
ID、历史入口、通知配置、验收时间范围及未完成项；没有任务配置或执行证据时不得标为已启用或已通过。

发生故障时先看执行历史：存活也失败则检查 Render 是否休眠、暂停、重启或部署失败，以及定时任务是否仍启用；存活正常但业务不可用则再检查整体健康和数据库连接、Supabase
是否暂停。不要通过反复部署、重置密码或自动重放业务请求处理冷启动。回退时在 cron-job.org 停用“Ji
后端保活”即可，无需重新部署应用；更换后端域名时同步更新任务 URL。

本次实施状态（2026-10-28，Asia/Shanghai）：

- 用户完成注册登录后，控制台原有 0 个任务，本次创建并启用“Ji 后端保活”，任务 ID
  `8735533`。[任务设置](https://console.cron-job.org/jobs/8735533)
  与[执行历史](https://console.cron-job.org/jobs/8735533/history)需登录账号查看。保存后重新打开确认：每 5
  分钟、Asia/Shanghai、无到期时间、保存响应、失败阈值 3、恢复和自动停用通知均已保存；账号默认邮箱通知渠道已启用。高级参数为
  GET、30 秒超时、无认证和自定义头、不接受 3xx。
- Render `My Workspace` / `My project` 仅有 `ji-backend` 一个服务，服务 ID `srv-dbdcfunb9u1s7397c9eg`，Docker / Free /
  Singapore。当前 Live 提交为 `b08f4745cdec6293e722c0d70b085d6cfdfadede`。Billing 核对本月免费实例已用 25.32 / 750 小时、剩余约
  724.68 小时；这是当时读数，后续按控制台实际用量判断。
- 启用前使用 IPv4 实际检查：存活接口返回 HTTP 200、`status: UP`，耗时约 0.318 秒；包含数据库的整体健康返回 HTTP 200、
  `status: UP`，耗时约 1.726 秒。先前默认连接在 50 秒后超时，改用 `curl.exe -4` 可通；不能仅凭默认连接超时断定服务休眠或数据库故障。
- 首轮自动执行已核对：00:15:00 计划、00:15:11 实际执行，调度偏移约 11.24 秒，耗时约 543 毫秒，HTTP 200 OK，保存的响应正文为
  `{"status":"UP"}`。本轮控制台标签页已关闭，停止人工健康探测，后续依靠外部调度运行。
- 30 分钟、连续至少 6 次自动执行验收未完成。2026-10-28 按用户要求删除本聊天的临时验收回查自动化，不再定时回查；cron-job.org
  保活任务保持启用，电脑关闭不影响其运行。

### 3. 部署 Vercel 前端

使用 Vercel Hobby 免费方案导入同一仓库，Root Directory 选择 frontend，Framework Preset 选择 Vite，Node.js 选择 24.x。
[vercel.json](../frontend/vercel.json)已声明安装命令 corepack pnpm install --frozen-lockfile、构建命令 corepack pnpm
build 和输出目录 dist。
在 Vercel Production 环境设置（此前 Preview 构建变量保留，但预览部署已关闭）：

| 环境变量                     | 值                                         |
|------------------------------|--------------------------------------------|
| ENABLE_EXPERIMENTAL_COREPACK | 1，匹配 packageManager 声明的 pnpm 10.33.0 |
| VITE_API_BASE_URL            | 留空或不设置，保持同源请求                 |

前端已移除冷启动等待开关，旧部署环境中的同名变量不再被代码读取；不需要为等待或防休眠配置前端变量。

后端地址在静态配置的三条外部转发规则中维护，当前为 https://ji-backend-1wzy.onrender.com。
更换 Render 服务地址时同步更新这些 destination，并重新检查和部署。无需设置 BACKEND_ORIGIN。
此前动态 vercel.mjs 在 Vercel Git
部署预校验中被拒绝，因此改用静态配置，见 [Vercel 配置](https://vercel.com/docs/project-configuration/vercel-json)
。包管理器说明见 [Package Managers](https://vercel.com/docs/package-managers)。

转发顺序为 /api/:path*、/actuator/health、/actuator/health/liveness，均保留后端原路径；最后才将页面请求回退到 /index.html。
现有静态文件由 Vercel 提供；其他 /actuator 路径没有后端转发规则。不要另加覆盖 API 的全站转发，也不需要开放后端 CORS。

配置通过 git.deploymentEnabled 的分支规则只允许 main 自动部署（** 为 false，main 为 true）。main 推送触发 Production，其他分支不生成
Preview；平台同时设置 previewDeploymentsDisabled=true。Vercel 构建与 GitHub CI 独立运行，未设置等待全部 CI 通过的部署门禁。Vercel Hobby 会校验最新推送提交的 Git 作者邮箱是否关联当前 GitHub 账号；在云端/容器环境（默认作者为机器人或未关联邮箱）提交并需要触发 Vercel 自动部署时，须在当前仓库局部配置（不改全局配置）或单次提交中使用仓库所有者署名（`DaYZ <190088992+DaYZ316@users.noreply.github.com>`），否则自动部署会被跳过。正式版本标签与
GitHub Release 仍由人工触发，见[版本管理](versioning.md)。

### Preview Deployment 已关闭

当前开发阶段直接使用 main 的 Production 自动部署，不创建 Preview。关闭预览不影响现有生产域名、访问保护、Render On Commit
或数据库。此前 Preview 的 Corepack 环境变量可以保留，不会自行触发部署。

main 部署 Ready 后核对 SHA、静态资源、/login 子路径、健康 JSON 与匿名接口拒绝规则，并查看对应 GitHub CI。前后端独立部署，配套接口修改需保持兼容。

将来恢复 Preview 时须重新确认后端目标和数据隔离；静态转发规则仍指向现有开发期 Render 后端，环境变量不会自动覆盖该地址。

### Web Analytics

Vercel frontend 项目的 Web Analytics 已在控制台开启，继续使用 Hobby 免费方案。前端通过 @vercel/analytics/react 在入口挂载
Analytics，采集页面访问，不添加自定义业务事件或用户身份。上报前移除 URL 查询参数与片段；开发模式使用 SDK 调试模式。

修改提交推送 main 后由 Vercel 自动部署，仍须检查对应 CI 与部署 SHA。部署后访问页面并切换路由，在浏览器确认统计脚本与采集请求正常，随后在
Vercel Analytics 核对新增数据。平台开关开启及本地构建通过不代表线上采集已生效；SDK 是否上线与采集验收须按实际部署核验。

官方接入步骤见 [Web Analytics Quickstart](https://vercel.com/docs/analytics/quickstart)。不要为本次接入升级套餐、开通付费事件或修改现有代理规则。

### 聊天实时流部署与排查

侧栏逐字输出使用独立任务级 SSE：`GET /api/v1/ai/tasks/{id}/live`。响应带 `Cache-Control: no-cache, no-transform` 与
`X-Accel-Buffering: no`，服务端每 10 秒发送 `: keepalive`，单连接最长 10 分钟，客户端按全文快照重连。正文不写事件表，也不写入
Redis；Redis 的中转仍只服务用户级状态唤醒。

线上链路是浏览器 → Vercel 同源代理 → Render。Render 官方说明不缓冲响应，但负载均衡会压缩；Vercel rewrite 对
`text/event-stream` 的缓冲行为在不同版本上报告不一致（见 [next.js#45048](https://github.com/vercel/next.js/issues/45048)
），部署后必须实测：

- 用真实一轮对话，在浏览器 Network / EventStream 或一次性 Node 脚本记录首帧与相邻帧间隔，同时直连 Render 对比。
- 正常应在上游持续输出时看到亚秒级增量；若整段返回或间隔明显变大，先排查代理 / 压缩 / 缓冲，不能只用前端动画掩盖。
- 本地 Vite 代理只用于开发，不能代替线上结论。

Render Free 当前按单实例使用，live 只覆盖与模型同实例的连接；其他实例和断线退回 1.5 秒持久快照，最终正文仍以数据库为准。live
不新增环境变量，不依赖 `AI_CHAT_STREAM_ENABLED`。回退前端 live 接入或删除该端点即可回到纯轮询，无需数据库迁移。

### 4. 验收、免费限制与回退

- 首页显示真实的“已连接”，点击“重新检查”可再次成功；直接打开非首页路径应进入 React 的“页面不存在”，不是平台 404。
- 从 Vercel 域名请求 /actuator/health 应取得后端 JSON；/api/v1/plans 应返回后端 401 ProblemDetail，不能变成首页 HTML。
- 直接检查 Render 地址，生产 Swagger、API 文档及其他 Actuator 入口保持 401；健康检查不暴露组件详情。
- Render 免费实例可能休眠；前端不负责防休眠或等待唤醒。2026-10-27 选择的外部保活配置、启用状态与限制见上文“Render
  免费后端外部保活”。2026-10-26 按用户要求移除冷启动轮询、慢连接提示、120 秒等待和部署开关。
- 首页仅在挂载时执行一次健康检查；会话恢复直接请求原有 CSRF 与刷新接口，保留单次 8
  秒超时、取消和认证并发控制。失败通过全局通知反馈，无自动健康重试、后台保活、页面重试按钮或健康恢复后自动续接会话；登录、注册等提交不因网络失败自动重放。
- Supabase Free 低活跃项目可能暂停；在控制台 Resume project
  后确认数据库恢复，再检查后端，见[暂停与恢复说明](https://supabase.com/docs/guides/platform/free-project-pausing)
  。不要把暂停当成密码错误反复重置密码。
- Supabase Free
  不应依赖付费方案的每日备份恢复能力。保存需要保留的数据后按[数据库规范](database-standards.md#生产使用前必须完成)
  至少每日备份，结构变更前额外备份，并执行隔离恢复演练；不能把规范写入文档当作备份已完成。平台能力见[官方备份说明](https://supabase.com/docs/guides/platform/backups)
  。本轮未执行备份或恢复演练。
- 配置修改失败时恢复上一次有效环境变量，并重新部署之前验证过的提交；Vercel 可回退到已验证部署，Render Free 的回退历史有限。记录前后端各自的
  SHA 和部署 URL，不覆盖 Git 标签或已发布版本。
- 回退应用不会回退数据库。当前已有 V1 业务迁移；发布前须备份并核对兼容性，不能用 Flyway clean 或删除 Supabase 项目回退。

连接失败优先检查真实原因：Render 是否监听 0.0.0.0 和 PORT、是否使用 Session pooler 的用户名、SSL 与密码是否正确、数据库是否暂停、账号是否有
ji schema 权限。
后端存活但整体健康失败时检查数据库；Vercel 配置报错时检查 vercel.json；前端 API 返回 HTML 时检查代理规则和
VITE_API_BASE_URL。

官方 Skill、MCP 的接入与使用边界见[云平台 AI 工具](cloud-ai-tools.md)。平台探针只检查存活，不能替代数据库检查；发布验收仍要求整体健康为
UP。更新环境变量后要创建新部署，Render 的 Restart service
使用当前部署的原配置，不用于应用尚未部署的环境变量改动，见[部署说明](https://render.com/docs/deploys#restarting-a-service)。

## Android 应用（WebView 壳）

[android/](../android) 是单 Activity 的 WebView 应用，直接加载已部署网页，不维护独立原生客户端，也不跳转外部浏览器。登录、计划、动作库、AI 与账号管理都随网页当前版本提供，无需逐页移植。

- 包名 `app.ji.training`；debug 包带 `.dev` 后缀，可与旧安装包共存。版本名取根目录 `VERSION`，`versionCode` 由 SemVer 自动单调派生（`major * 100000 + minor * 1000 + patch * 10`，如 `0.5.7` 对应 `5070`，可用 `-Pji.versionCode=...` 覆盖）；最低 Android 7.0（API 24），`compileSdk` / `targetSdk` 36。
- 启动地址默认 `https://frontend-rho-hazel-40.vercel.app/training`，构建时可用 `-Pji.startUrl=...` 覆盖；debug 包允许明文，模拟器可指向 `http://10.0.2.2:5173`。
- 页面内的 http / https 链接始终留在应用内；`mailto:`、`tel:` 等交给系统处理。返回键先回退网页历史，再退出应用。
- 屏幕方向锁定为竖屏双向（`android:screenOrientation="sensorPortrait"`）：禁用横屏模式与系统横屏旋转建议按钮，同时支持手机倒置 180° 自动翻转；结合 `configChanges` 避免翻转时重建 Activity 或重载网页。
- 原生顶部下拉刷新：`PullToRefreshLayout` 包裹 `WebView`，在页面顶部向下拉动时展示适配明暗主题、品牌活力橙与 Edge-to-Edge 顶部安全区的 `44dp` 纯圆形浮标与「一慢两快」轨道环（对齐网页端 `PullToRefresh` 与 `CircleOrbitLoader` 视觉及 1800ms 节奏，减少动态时展示静止品牌橙弧段并关闭位移动画），松手后触发 `webView.reload()` 整页刷新；并通过 `JiShell.setPullRefreshBlocked` 在弹窗、抽屉、软键盘、输入控件、已关闭下拉刷新的页面（`Shell` 输出 `data-no-pull-refresh`）与子滚动区域内放行手势（`PULL_REFRESH_GUARD_SCRIPT` 排除常驻顶层的 `[data-toast-viewport]`、`[data-scrollbar-overlay]` 与 `ol[popover="manual"]`，避免 Toast 顶层容器长期命中 `:popover-open` 拦截下拉），同时通过 `JiShell.hasNativePullToRefresh()` 让网页端 `PullToRefresh` 自动退避，避免双层手势冲突。
- WebView 自身的系统滚动条在 `configureWebView()` 中关闭（`setVerticalScrollBarEnabled(false)`、`setHorizontalScrollBarEnabled(false)`），同时锁定 `textZoom = 100`；全版本统一设为 `View.OVER_SCROLL_NEVER`，同时禁用 Android 12+ 原生边缘拉伸（Stretch Overscroll）与旧版边缘光晕，避免页面拉到底部或顶部时产生整页拉伸感。网页覆盖滚动条在手机端不显示，规则见[视觉设计](visual-design.md#全局滚动条)。
- 全屏透明沉浸（Edge-to-Edge）：`MainActivity` 不再给状态栏、挖孔/曲面角与底部手势条加原生固定底色 padding，而是让 `WebView` 直接铺满整块物理屏幕（外层仅在软键盘弹出时避让 `ime()`），同时把系统实测安全区注入 CSS 变量 `--ji-safe-top/right/bottom/left`（软键盘弹出时底部归零）；前端通过 `viewport-fit=cover` 与 `tokens.css` 的 `--safe-*`（`max(env(safe-area-inset-*), var(--ji-safe-*))`）避让异形区。系统栏保持完全透明并关闭 Android 10+ 对比度遮罩与 OEM 强制深色反色；页面内容、渐变、弹窗遮罩均自然穿透至状态栏与手势条后方，系统栏图标明暗随页面顶/底实际渲染亮度自动切换，窗口底色与冷启动主题仍通过 `SharedPreferences` 与 `JiShell` 同步。
- 启动样式与图标封装：接入 `androidx.core:core-splashscreen`，冷启动显示与网页 `--ground` 一致的纯色底与双主题居中矢量 Logo（`ic_splash_logo`），保持至 WebView 首帧可见（最长 1800ms 兜底）后 180ms 轻淡出（减少动态时直接退出）；桌面图标提供 Android 8+ Adaptive Icon（`ic_launcher_foreground` / `ic_launcher_monochrome` 配纯净 `#F7F8FA` 底色 `icLauncherBackground`）与纯净重绘的旧版方形/圆形 mipmap 及 `store_icon.png`；组间休息通知使用透明底单色矢量 `ic_stat_ji`。
- 登录沿用网页现有的 CSRF、访问令牌与刷新 Cookie。Google 会拒绝在 WebView 内完成 OAuth，需要 Google 登录时应使用外部浏览器；用户名密码与 GitHub 流程不受此限制。
- 后台休息响铃与快捷键关闭：`MainActivity` 通过 `JiNative`（`scheduleRestTimerV2`、`handlesRestAudioNatively`、`isRestAlertActive`、`vibratePattern`、`setWorkoutForeground`、`stopRestAlert` 等）由 `RestAlertService`（`mediaPlayback` 前台服务）在组间休息期间以静默实时倒计时通知保活，配合 `AlarmManager`（优先 `setAlarmClock`）、`Handler` 双重唤醒及 `RestTimerReceiver` 过渡 `PARTIAL_WAKE_LOCK` 在后台与熄屏下统一播报 3-2-1 倒数、到点音色与 `USAGE_ALARM` 震动；佩戴耳机时自动切换 `USAGE_MEDIA` 独占耳机输出（蓝牙耳机附加前导缓冲防吞音），未连耳机保持 `USAGE_ALARM`；循环提醒期间支持音量键（`+ / -`）、电源键锁屏、耳机媒体键、通知栏「关闭提示」或划掉通知立即停止。
- 自动检查更新与纯发布公开仓：`AppUpdateManager` 从零源码公开分发仓库 `DaYZ316/Ji-releases`（可通过 `-Pji.updateRepo=...` 覆盖）的 Releases API 检查正式版本，携带 `If-None-Match` ETag 缓存（304 复用不消耗限额），首屏可见 2.5 秒后按 6 小时冷却静默检查，支持忽略版本记忆、域名白名单重定向校验、流式下载进度、SHA-256 完整性校验、`FileProvider` 安装及 Android 8+「允许安装未知应用」授权后自动续装。前端仅在 `JiShell` 桥接可用时挂载 `AppUpdateSheet`（训练执行页暂缓自动弹出）并在「设置 → 外观与语言 → 应用版本」提供手动检查入口。
- 工具链位于仓库外 `~/.ji-android`（JDK 17、Android SDK 36）。签名密钥 `~/.ji-android/ji-release.keystore` 与密码文件同目录，均不提交。

构建 debug 包：

```bash
export JAVA_HOME="$HOME/.ji-android/jdk17/Contents/Home"
export ANDROID_HOME="$HOME/.ji-android/android-sdk"
cd android
./gradlew :app:assembleDebug
```

发布签名通过环境变量注入；未设置时只产出未签名包：

```bash
export JI_KEYSTORE_PATH="$HOME/.ji-android/ji-release.keystore"
export JI_KEYSTORE_PASSWORD="$(cat "$HOME/.ji-android/keystore-password.txt")"
export JI_KEY_ALIAS=ji
export JI_KEY_PASSWORD="$JI_KEYSTORE_PASSWORD"
./gradlew :app:assembleRelease :app:bundleRelease
```

产出 `android/app/build/outputs/apk/release/app-release.apk` 与 `android/app/build/outputs/bundle/release/app-release.aab`，安装：

```bash
~/.ji-android/android-sdk/platform-tools/adb install -r android/app/build/outputs/apk/release/app-release.apk
```

发版安装包统一放到对应 GitHub Release 的 **Assets** 中：[release.yml](../.github/workflows/release.yml) 创建 Release 后会自动调用 [android-release-assets.yml](../.github/workflows/android-release-assets.yml) 构建并上传安装包（也可单独手动触发 `android-release-assets.yml` 为已有标签补传）。若在仓库 Actions Secrets 配置 `JI_ANDROID_KEYSTORE_BASE64`（`base64 -w0 ~/.ji-android/ji-release.keystore`）、`JI_ANDROID_KEYSTORE_PASSWORD`、`JI_ANDROID_KEY_ALIAS`（默认 `ji`）与 `JI_ANDROID_KEY_PASSWORD`，将自动产出正式签名 `apk` / `aab`；未配置时自动产出可共存安装的 `dev` 体验包。配置最小权限 Secret `JI_PUBLIC_RELEASES_TOKEN`（Fine-grained PAT，仅授权公开仓 `DaYZ316/Ji-releases` 的 `Contents: Read and write`）后，正式签名包还会通过 [sync-public-release.mjs](../scripts/sync-public-release.mjs) 自动同步 `.apk`、`release-manifest.json` 与附带 SHA-256 校验的中文说明到公开分发仓（不推送任何源码与 `.aab`）。

`frontend/public/.well-known/assetlinks.json` 仅保留给已安装的旧 TWA 包；WebView 应用不依赖它。更换签名密钥时仍应同步更新指纹，避免旧包退化为 Custom Tab。真机需验证登录、键盘、状态栏 / 手势条安全区、返回键与锁屏后的计时；这些只在实际设备可用时验证。

## 停止本地服务

~~~powershell
docker compose -f infra/compose.yaml --env-file infra/.env stop
~~~

此命令保留数据卷。前后端开发终端用 Ctrl+C 停止。

## 常见问题

- Docker engine 未启动：先启动 Docker Desktop，并确认使用 Linux engine。
- 远端数据库连接失败：检查当前运行方式对应的 `backend/.env` 或 `backend/.env.docker.local`、网络、数据库状态及连接凭据；不要切换到本地数据库排查。
- 8080 端口被占用：修改后端 SERVER_PORT，并同步前端 API_PROXY_TARGET。
- 仅修改 Compose 密码后连接失败：已有数据卷不会自动修改数据库角色密码，不要通过删除数据卷处理已有数据。
- 前端显示连接异常：先检查后端健康入口和日志；环境变量、端口与数据库连通性均需核对。
- 安装新前端依赖后 Vite 仍报 `Failed to resolve import`：先核对 `node_modules/<包名>` 的入口文件及新 Node
  进程能否导入；若均正常而运行中的 Vite 模块请求仍返回 500，应刷新该服务的解析缓存，不必重复安装或改业务导入。2026-11-02
  `boring-avatars` 已安装，但安装前启动的 5173 服务保留旧解析状态；从仓库根目录执行 `touch frontend/vite.config.ts`
  触发原服务重新加载后，`Avatar.tsx`、预构建的 `boring-avatars.js` 和头像 CSS 请求均恢复
  200。该操作不改配置内容、不新增实例；其他系统可按原模式重启服务。此检查仅证明模块解析与传输恢复，不代表页面视觉或业务验收。
- 浏览器报 `504 (Outdated Optimize Dep)`（`/node_modules/.vite/deps/*.js?v=<旧hash>` 全部失败）：运行中的 Vite 实例仍持有旧优化状态，或
  `node_modules/.vite/deps` 已被其他实例清理为空。先以 `_metadata.json` 的实际 `browserHash`/`fileHash` 对比请求中的
  `?v=`；再从仓库根目录 `touch frontend/vite.config.ts` 触发原实例重载并重建 `deps`，随后在浏览器强制刷新。核对方式：取
  `/src/app/mountApp.tsx` 转换结果中的 dep 地址按当前 `?v=` 请求为 200，且原实例 PID 与 `--mode` 不变。2026-11-16
  实例自 11-09 起未重启、`deps` 目录缺失，重载后恢复；残留的 `deps_temp_*` 空目录可自行忽略。此检查仅证明预构建模块传输恢复，不代表页面业务验收。
- Redis 外部卷不存在：先运行 docker volume create docker_redisdata；不要删除已有卷来修复连接问题。
- `git fetch` / `git push` 返回 `403`（响应体 `Repository not found.`）：2026-11-24 本机使用 osxkeychain 中的同一
  token 连续遇到，`https://api.github.com/repos/DaYZ316/Ji` 与 `git credential fill` 均正常，数分钟后原命令重试即恢复。
  先确认 token 仍能读写该仓库，再原样重试；不要立即清除凭据、改写远端 URL 或强推。瞬时回退的原因待确认。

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

## 云端个人资料缓存

使用用户账号内长期保留的 Upstash Free 实例，主区域优先与 Render 后端匹配（当前后端为
Singapore）；不创建匿名临时实例，不启用付费升级或额外读区域。免费额度以[Upstash 官方价格](https://upstash.com/pricing/redis)
为准；2026-11-02 核对为 250 MB、每月 500K 命令。达到服务限制时缓存按故障降级查库，不自动购买资源。

后端环境配置：

~~~properties
USER_PROFILE_CACHE_ENABLED=true
USER_PROFILE_CACHE_NAMESPACE=ji:prod
REDIS_URL=rediss://default:<密码>@<实例地址>:<端口>
~~~

未配置时缓存默认关闭。URL 使用控制台 TCP 连接串并启用 TLS，密码按 URI 规则编码，不使用 REST endpoint 替代 Redis 协议。启用时要求显式
URL 和非空有效命名空间，避免误连默认本地服务。`USER_PROFILE_CACHE_TTL` 默认 60s，范围 1s–5m，同时约束 Redis
TTL、绝对过期时间和回填校验。TCP 连接时限为 2 秒并启用 TCP Keep-Alive（15 秒空闲探测、每 5 秒重试、最多 3 次），命令时限为 2 秒，不在请求内重试。Redis
Repository 自动扫描与 Redis 健康贡献项关闭；应用本身继续依赖 PostgreSQL。

本地开发可在忽略的 `backend/.env` 和 `backend/.env.docker.local` 中填写同一云端 URL，但 namespace 使用 `ji:dev`，不能复用
`ji:prod`。不在前端 VITE 变量、仓库、日志、截图或聊天中保存连接密钥。测试连接独立 PostgreSQL / Redis 容器，既有非缓存测试显式关闭资料缓存，不读取本地
.env。

Render 以现有 `ji-backend` 服务环境变量为配置来源，仅合并上述三项，保留其他配置。变量保存不等于运行进程已使用；必须核对包含配置的新部署为
Live、确切提交及启动日志。回退设置 `USER_PROFILE_CACHE_ENABLED=false` 并部署，无需数据库迁移或删除缓存实例。部署后的资料保存、引导与页面体验由用户验收。

## 云端 AI 流式通知

AI 中转复用上述 Upstash Free 实例及 `REDIS_URL`，不新增数据库、不升级套餐；上线前核对账号命令余量与 Render 到实例的实际延迟。Redis
只承载短期唤醒通知，聊天正文、数字游标和历史恢复仍以 PostgreSQL 为准，具体流程见[AI 接入](ai.md)。

~~~properties
AI_CHAT_STREAM_ENABLED=true
AI_CHAT_STREAM_NAMESPACE=ji:prod
~~~

默认关闭；本地 `backend/.env`、Docker 本地 `backend/.env.docker.local` 使用 `ji:dev`，Render 使用 `ji:prod`。开关启用时须显式配置非空
Redis URL 和只含字母、数字、冒号、下划线或连字符的命名空间；无效配置启动报错，连接故障只降级，不影响数据库保存或应用健康。

AI 使用独立 Lettuce 客户端与命令 / 阻塞读取连接，复用 Spring 管理的共享 `ClientResources`，并在应用就绪后排在资料缓存预热之后启动，避免低配容器并发冷启动争抢；不修改资料缓存的连接或命令超时。TCP 连接时限 2 秒、握手总时限 5 秒、普通命令 2 秒并启用 TCP Keep-Alive（15 秒空闲探测、每 5 秒重试、最多 3 次），适配 Upstash Serverless TLS 握手与代理保活；`XREAD BLOCK 10000` 的读取连接时限为 15 秒，不复用缓存连接。读取连接与发布端连接均在客户端订阅全部关闭且无待发送通知后保留 15 秒空闲宽限期（覆盖 SSE 25 秒轮转重连），超时后自然释放并在新订阅或新事件到来时按需重连；仅在活跃订阅期间由发布端空闲 20 秒发送 PING 保活。连接或读写失败采用 1–30 秒指数退避（带 ±15% 随机抖动）尝试恢复，单次瞬时抖动静默退避、连续失败两次及以上才输出降级 `WARN`（附带根因异常类型）；期间 SSE 暂时回退原有 200ms 数据库补读，恢复后改为唤醒驱动及每 5 秒兜底补读。没有客户端订阅时不阻塞读取也不空闲维持保活连接消耗命令额度。

Render 仅合并上述两项非敏感变量，保留所有既有密钥和配置；通过新部署启用。启动日志
`AI chat stream connected; command round trip ...ms` 表示命令连接及 PING 成功，不等于真实模型或跨实例业务验收；
`publisher/reader degraded` 表示已回退。日志只记录异常类型，不记录连接密码、聊天内容或用户值。回退时设置
`AI_CHAT_STREAM_ENABLED=false` 并重新部署，不删除 Redis 或 PostgreSQL 数据。受控回归使用隔离容器，不连接现有云端实例。

## AI 模型配置

后端环境配置、加密密钥备份和内置服务启用见 [AI 接入](ai.md)。本轮没有配置真实密钥或执行云端迁移。

## Cloudflare R2 头像存储配置

用户自定义头像使用兼容 S3 协议的 Cloudflare R2（默认开关 `AVATAR_STORAGE_ENABLED=false`，未启用时不影响服务启动，仅头像上传接口返回 503，恢复默认头像仍可用）。

1. **创建 Bucket 与绑定自定义域名**：
   - 在 Cloudflare 控制台进入 R2，新建 Bucket（如 `ji-avatars`）。
   - 在 Bucket Settings → Custom Domains 中绑定托管在同一 Cloudflare 账号下的公开访问子域名（如 `https://assets.example.com`），不建议生产使用自带 `r2.dev` 调试域名；不需要为浏览器配置 CORS（由后端代传）。
2. **创建最小权限 R2 API Token**：
   - 在 R2 → Manage R2 API Tokens 创建仅授予目标 Bucket「Object Read & Write」权限的 Token，记录 `Access Key ID`、`Secret Access Key` 与 S3 API Endpoint（`https://<accountId>.r2.cloudflarestorage.com`）。
3. **配置后端环境变量**（本地写入被 Git 忽略的 `backend/.env`，生产写入 Render 环境变量，不进入前端 `VITE_*`）：

~~~properties
AVATAR_STORAGE_ENABLED=true
AVATAR_R2_ENDPOINT=https://<accountId>.r2.cloudflarestorage.com
AVATAR_R2_BUCKET=ji-avatars
AVATAR_R2_ACCESS_KEY_ID=<Access Key ID>
AVATAR_R2_SECRET_ACCESS_KEY=<Secret Access Key>
AVATAR_PUBLIC_BASE_URL=https://assets.example.com
AVATAR_KEY_PREFIX=avatars
AVATAR_R2_REGION=auto
~~~

- 生产环境（`prod` profile）启动强制要求 `AVATAR_R2_ENDPOINT` 与 `AVATAR_PUBLIC_BASE_URL` 使用 `https`。
- 限流与体积边界可通过 `BODY_LIMIT_AVATAR_BYTES`（默认 `2097152`）、`RATE_LIMIT_AVATAR_WRITE_MAX`（默认 `10`）与 `RATE_LIMIT_AVATAR_WRITE_WINDOW`（默认 `5m`）调整；本机与生产建议使用不同 `AVATAR_KEY_PREFIX`（如 `dev/avatars` 与 `avatars`）避免共用桶互相覆盖或清理测试数据。
