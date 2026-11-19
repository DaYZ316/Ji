# 迹 · Ji

迹是一款训练与饮食规划记录应用，网页优先，后续扩展饮食管理与 AI 辅助。它面向希望安排训练、记录每组表现、回顾进步的个人健身用户。

现在能做的事：排一份单次训练，按组记录重量与次数。跟着组间休息倒计时进入下一组，结束后回看逐组数据。同一份计划可存成模板反复使用，动作库有 876 条中文动作，多数带双帧演示。

版本号见 [VERSION](VERSION)，逐版变更见 [CHANGELOG](CHANGELOG.md)。实现进度与验收状态集中在[验收索引](docs/verification/README.md)，本文件不重复。

## 当前能力

| 模块               | 已实现的范围                                                                                                                                                                  |
|--------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 训练计划           | 每人最多 10 个单次训练模板，每份最多 50 项动作、每项 1–30 组；目标参数、排序、休息覆盖、备注、复制和删除                                                                      |
| 训练执行           | 逐组实际数据、自动组间休息倒计时及超时、手动开始下一组、主动暂停 / 恢复、已保存进度刷新恢复；临时编排与模板分离                                                                   |
| 训练历史           | 正常结束、提前结束与放弃；教学快照、逐组目标 / 实际值、实际组间休息与暂停记录，结束后只读                                                                                         |
| 动作库             | 876 条固定来源开源动作，中文名称及已有原文对应的中文步骤，873 条配有双帧演示；搜索、筛选与收藏                                                                                |
| 官方 / 个人动作    | 独立物理表；官方原件仅管理员可改，个人动作仅所属用户可改；复制品有标签并可追溯源动作                                                                                          |
| 账号               | 注册、登录、会话续期 / 撤销、GitHub / Google OAuth、账号绑定、个人资料与身体档案                                                                                              |
| 管理与会员         | 用户搜索 / 分页、启停与会员等级调整、官方动作维护、只读迁移浏览；Free / Go / Plus 三级 AI 权益已接入，支付与价格尚未实现                                                                    |
| 国际化与主题       | 中英文框架与既有双语页面、明暗主题；新训练页面本期仅中文，其他语言回退中文                                                                                                    |
| AI 接入与小迹 Chat | 连接、限额、记忆、自主工具调用、流式侧栏、聊天确认、训练规划 / 调整与持久站内通知；能力见 [AI 接入](docs/ai.md)，验证边界见 [Chat 记录](docs/verification/2026-11-05-chat.md) |

每人同时只能进行一次训练。断网时本地计时继续，未保存操作仅保留在当前页面，联网后手动保存；本期不提供完整离线训练和系统通知。AI
可辅助制定单次训练；周计划、饮食业务与支付留待后续。Android 应用使用 WebView 壳加载网页，功能与网页保持一致，不维护独立原生客户端。

## 技术与结构

| 层   | 技术栈                                                              |
|------|---------------------------------------------------------------------|
| 前端 | React 19、TypeScript、Vite、React Router、CSS Modules               |
| 后端 | Java 25、Spring Boot 4.1.2、Spring Security、MyBatis-Plus、Spring Modulith |
| 数据 | PostgreSQL（Flyway 管理迁移）；个人资料可选 Redis 缓存              |

```text
Ji/
├── frontend/                 # 网页、共享控件与业务页面
├── backend/                  # 模块化单体
│   └── src/main/java/io/github/dayz316/ji/
│       ├── identity/         # 账号、认证、资料与会话
│       ├── membership/       # 订阅与资格判断
│       ├── administration/   # 管理员跨模块操作
│       ├── training/         # 动作库、计划、逐组执行与历史
│       ├── ai/               # AI 连接、限额与单次训练规划
│       └── shared/           # 共享配置与基础能力
├── infra/                    # PostgreSQL、Redis Compose
├── scripts/                  # 版本、文档、数据与工具检查
└── docs/                     # 产品、开发与验证记录
```

部署使用 Vercel 网页、Render 后端和 Supabase PostgreSQL；前端通过同源 API 访问后端，不直接访问数据库。推送 main 按现有配置自动部署，CI
或平台 Ready / Live 不代表业务验收通过。

## 本地开发

准备 Java 25、Node.js 24（至少 24.12）、pnpm 10.33.0；运行集成测试时需要 Docker。以下命令适用于 macOS / Linux，Windows 使用
PowerShell 的对应复制命令和 `.\mvnw.cmd`。

1. 参考 [backend/.env.example](backend/.env.example) 准备不入库的 backend/.env，按[开发环境](docs/development.md)
   配置数据库和认证参数。连接实际数据库前核对目标与迁移；0.3.0 包含 V20 / V21，升级前备份，不能将旧版后端直接回退运行在新结构上。
2. 在 backend 目录运行 `bash ./mvnw spring-boot:run`，启动会应用 Flyway 迁移。
3. 在 frontend 目录运行 `pnpm install --frozen-lockfile`，再运行 `pnpm dev`。默认代理目标及 `dev:local` / `dev:cloud`
   的区别见开发文档；不要仅凭前端源码判断后端已有新接口。

| 入口         | 地址                                        |
|--------------|---------------------------------------------|
| 网页         | http://127.0.0.1:5173/                      |
| 训练         | http://127.0.0.1:5173/training              |
| 后端健康检查 | http://127.0.0.1:8080/actuator/health       |
| 开发接口文档 | http://127.0.0.1:8080/swagger-ui/index.html |

系统没有预置账号或管理员密码。管理员初始化、OAuth 和缓存配置见[账号与会员](docs/account-membership.md)及开发文档；实际
.env、密钥和数据库数据不得提交。

## 检查

```sh
# 根目录：文档与版本
node scripts/check-docs.mjs
node scripts/version.mjs check

# 前端：格式、代码规范、受控回归及生产构建
(cd frontend && pnpm check)

# 后端：测试、模块边界与打包；需要独立 Docker 测试容器
(cd backend && bash ./mvnw verify)
```

训练后端回归使用独立 PostgreSQL
容器，不连接开发数据卷；前端受控回归不替代浏览器体验。完整分工与检查范围见[测试说明](docs/testing.md)。

## 文档

- [训练模块](docs/training.md)：容量、执行、计时、恢复与历史。
- [动作库](docs/exercises.md)：来源、许可、官方 / 个人分库及复制追溯。
- [开发环境](docs/development.md)与[数据库迁移](backend/src/main/resources/db/migration/README.md)：启动、配置、备份与升级。
- [产品说明](docs/product.md)、[路线图](docs/roadmap.md)与[架构](docs/architecture.md)：当前范围与模块边界。
- [Git 协作](docs/git-workflow.md)、[版本管理](docs/versioning.md)与 [AGENTS.md](AGENTS.md)：协作入口和交付要求。
