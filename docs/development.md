# 开发环境

本文维护环境准备、配置、启动停止和部署边界。产品范围见[产品说明](product.md)，技术依据见[架构约定](architecture.md)。

## 目录

- frontend/：网页应用，按页面和共享基础能力组织。
- backend/：单个后端应用，根包 dev.ji，后续按业务包组织。
- infra/：本地 PostgreSQL 与 Redis 的 Compose 配置。
- docs/：按主题拆分的项目文档，统一入口为[核心目录](../AGENTS.md)。

## 本地启动

准备 Java 21、Node.js 24 LTS（至少 24.12）、pnpm 10.33.0，以及正在运行的 Docker Desktop Linux engine。以下 PowerShell 命令均从仓库根目录开始。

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

打开 http://127.0.0.1:5173。首页只有项目名和真实后端连接状态，可点击“重新检查”。

开发代理默认转发 /api 和 /actuator 到 8080。需要修改时复制 frontend/.env.example 为 frontend/.env，再调整 API_PROXY_TARGET。

## 检查与验收

检查命令、覆盖范围及验收要求统一见[测试说明](testing.md)，接口访问策略见[架构约定](architecture.md)。
测试需要运行中的 Docker。Flyway 当前没有业务迁移 SQL，启动时“未发现迁移”的提示是框架阶段的预期状态。

## 生产配置边界

- 设置 SPRING_PROFILES_ACTIVE=prod，并通过环境变量提供 DB_URL、DB_USERNAME、DB_PASSWORD；不要使用本地示例密码。
- 默认只监听 127.0.0.1；部署到容器或需要外部监听时显式设置 SERVER_ADDRESS。
- 使用 HTTPS 和同源反向代理，将 /api 以及首页需要的两个健康检查路径转发到后端；其他 /actuator 路径不要公开。
- 前端构建产物位于 frontend/dist。生产站点需为 React Router 配置首页回退；接口路径应先于前端回退规则匹配。
- frontend 的 preview 命令仅用于预览静态产物，不包含开发代理，也不是生产服务器。
- VITE_* 值会进入浏览器构建产物，不能放数据库密码、AI 密钥或其他秘密。
- 生产环境默认禁用文档；当前框架没有用户认证能力，因此业务 API 保持拒绝访问。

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
