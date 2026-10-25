# 迹 · Ji

迹是一款正在开发的训练与饮食规划记录应用，面向希望安排训练、记录每组表现、回顾进步的个人健身用户。优先提供网页，后续扩展饮食管理与 AI 辅助。

目前已完成账号与会员基础、管理员用户列表和工程框架，训练与饮食记录尚未实现。

## 当前进展

当前代码版本为 **0.1.2**，完整变更见 [CHANGELOG](CHANGELOG.md)，版本以 [VERSION](VERSION) 为准。已有 **0.1.0** 的云端账号闭环验收记录；新提交的上线状态需要核对平台实际部署。

| 能力 | 当前状态 |
| --- | --- |
| 账号 | 注册、登录、刷新恢复登录、退出、个人信息、修改密码及会话撤销已实现 |
| 会员 | 普通用户、会员、高级会员等级与订阅状态已实现；具体业务权益、计费和支付尚未实现 |
| 管理 | 管理员身份、只读用户列表、用户名搜索与分页已实现并完成本地验收 |
| 国际化 | 中英文框架、公共区域与 404、双语接口错误已实现；业务正文逐步迁移 |
| 训练 | 手动计划、按组记录、历史回看计划在 0.2.0 实现 |
| 饮食与 AI | 后续规划 |

0.1.2 增加国际化基础，沿用 0.1.1 的 Java 25、MyBatis-Plus、后端模块化、管理员及品牌能力。推送 main 后按现有配置自动部署到 Render 和 Vercel；CI 通过不等于云端运行验收通过。详细进度见[路线图](docs/roadmap.md)。

## 技术栈

| 部分 | 技术 |
| --- | --- |
| 网页 | React 19、TypeScript、Vite、React Router、CSS Modules |
| 后端 | Temurin Java 25 LTS、Spring Boot 4.1.1、Spring MVC、Spring Security |
| 数据访问 | MyBatis-Plus 3.5.17，使用 Java Lambda 编写查询、更新与分页 |
| 数据库 | PostgreSQL 18（本地），Flyway 管理结构迁移 |
| 模块检查 | Spring Modulith 2.1.1，检查模块依赖与内部实现边界 |
| 部署 | Vercel 网页、Render Docker 后端、Supabase PostgreSQL，当前使用免费环境 |

后端保持单个 Spring Boot 应用，按账号、会员、管理和共享能力划分模块。Redis 已纳入本地 Compose，应用尚未使用。具体设计见[架构约定](docs/architecture.md)。

## 项目结构

```text
Ji/
├── frontend/                 # React 网页
├── backend/                  # Spring Boot 应用
│   └── src/main/java/io/github/dayz316/ji/
│       ├── identity/          # 账号、认证、会话与角色
│       ├── membership/        # 会员订阅与资格判断
│       ├── administration/    # 管理员跨模块查询
│       └── shared/            # 共享配置与基础能力
├── infra/                    # PostgreSQL、Redis 的本地 Compose
├── scripts/                  # 版本、文档与提交检查工具
└── docs/                     # 产品、开发、架构与验收文档
```

## 快速开始

准备 Temurin Java 25 LTS、Node.js 24（至少 24.12）、pnpm 10.33.0，以及已启动的 Docker Desktop（Linux engine）。将当前终端的 `JAVA_HOME` 和 IDE 项目 SDK 设为 Java 25；无需更改其他项目使用的 Java。

以下命令适用于 macOS / Linux，从仓库根目录开始。Windows 使用 PowerShell 时，将 `cp -n` 换成 `Copy-Item`，将 `bash ./mvnw` 换成 `.\mvnw.cmd`；已有 `.env` 时跳过复制。

### 1. 准备配置并启动数据库

```sh
cp -n infra/.env.example infra/.env
cp -n backend/.env.example backend/.env

docker volume create docker_redisdata
docker compose -f infra/compose.yaml --env-file infra/.env up -d --wait
```

示例配置已匹配本地数据库。若修改密码，请同步修改两个 `.env`；这些文件只用于本地，不提交到仓库。应用启动时由 Flyway 创建业务表，无需手动建表。

### 2. 启动后端

在一个终端中运行：

```sh
cd backend
bash ./mvnw spring-boot:run
```

首次运行 Maven Wrapper 需要联网下载依赖。

### 3. 启动网页

在另一个终端中，从仓库根目录运行：

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

| 入口 | 本地地址 |
| --- | --- |
| 网页 | http://127.0.0.1:5173/ |
| 后端健康检查 | http://127.0.0.1:8080/actuator/health |
| 开发接口文档 | http://127.0.0.1:8080/swagger-ui/index.html |

打开网页后可自行注册，进入个人中心与会员页面。系统没有预置账号或管理员密码；管理员通过受控命令初始化，操作见[账号与会员说明](docs/account-membership.md)。

网页通过 Vite 同源代理访问后端。端口调整、配置说明、停止服务及常见问题见[开发环境](docs/development.md)。

## 检查与构建

在仓库根目录运行，后端测试需要 Docker：

```sh
# 仓库工具、文档链接与版本一致性
node --test scripts/tooling.test.mjs
node scripts/check-docs.mjs
node scripts/version.mjs check

# 前端类型、代码检查与生产构建
(cd frontend && pnpm typecheck && pnpm lint && pnpm build)

# 后端测试、模块边界检查与打包
(cd backend && bash ./mvnw clean verify)
```

前端产物位于 `frontend/dist/`，后端 Jar 位于 `backend/target/`。后端集成测试使用独立 PostgreSQL 容器，不连接本地开发数据库。Windows 可分别进入前后端目录执行同一组命令。

完整检查范围与验收边界见[测试说明](docs/testing.md)；0.1.1 后端迁移的实际结果见[验收记录](docs/verification/2026-10-23-backend-modernization.md)。

## 继续阅读

- [产品说明](docs/product.md)：面向谁、当前范围与后续方向。
- [开发环境](docs/development.md)：配置、启动、管理员命令与云端部署。
- [架构约定](docs/architecture.md)：业务模块、接口和数据访问规则。
- [账号与会员](docs/account-membership.md)：认证、会话、权限与订阅规则。
- [Git 协作](docs/git-workflow.md)与[版本管理](docs/versioning.md)：提交、分支和发布流程。

参与开发时可查阅 [AGENTS.md](AGENTS.md)，其中汇总了协作约定及各主题文档入口。
