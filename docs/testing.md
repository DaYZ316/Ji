# 测试与验收

## 本地检查

从仓库根目录运行工具检查：

~~~powershell
node --test scripts/tooling.test.mjs
node scripts/check-docs.mjs
node scripts/version.mjs check
~~~

前端目录执行：

~~~powershell
pnpm install --frozen-lockfile
pnpm check
~~~

后端目录执行：

~~~powershell
.\mvnw.cmd verify
~~~

后端使用 Temurin Java 25 LTS；首次切换 Java 或移动包后运行 clean verify，避免旧包 class 残留。后端测试需要 Docker，使用独立 PostgreSQL 测试容器，不连接本地开发数据卷。
Linux CI 使用 bash ./mvnw verify，运行时与项目声明保持一致。
CI 定义见[持续集成工作流](../.github/workflows/ci.yml)。

## 检查范围

- 工具检查覆盖中文提交的正反例、SemVer、版本不一致及同步、缺失发布日志和失效文档链接。
- 前端 check 依次覆盖 Prettier 格式、类型感知 ESLint、Stylelint、Node 规范正反例与国际化测试、类型检查与生产构建；单项命令见[前端工程规范](frontend-standards.md)。规范测试覆盖导入方向、页面跨组依赖、统一请求、Promise、样式入口、颜色来源与 important 例外，不等同于浏览器、真实后端或原生封装验收。
- `pnpm test:service-wake` 纳入前端 check，使用现有 Node 测试工具及受控时钟验证可选冷启动等待：开关默认关闭、60 秒后就绪、120 秒截止、错误分类、并发去重、取消与过期结果、登录恢复及手动重试、提交不重放。模拟健康响应不证明真实 Render 冷启动或数据库恢复；部署开关需分别构建检查启用和关闭两种状态。
- 后端覆盖数据库接入、Flyway、安全拒绝规则、dev/prod 文档差异和真实数据库故障恢复。
- ModularityTests 检查生产模块的闭合边界、无循环和显式依赖；三组独立违规样例验证越界引用、循环及未声明依赖会失败。只有违规样例显式导入测试类，实际生产模块检查使用默认生产代码扫描。
- 同一架构测试约束包名全小写，Controller、Mapper、实体和配置类分别位于 controller、mapper、entity、config；根包和完整目录规则见[架构约定](architecture.md)。
- 账号回归还检查 MP 显式更新后的登录计数及锁定时间清空、会话版本递增和搜索参数绑定；不依赖 ORM 脏检查。
- ModuleBoundaryTests 验证用户锁必须加入调用方事务、方法返回后锁仍保持至事务结束、缺失用户错误，以及非空会员批次只执行一条查询、空页零查询。
- 当前应用 schema 应包含 Flyway 历史表及三张账号/会员业务表；dev 检查 public，prod 检查 ji，并核对 MyBatis-Plus/Flyway schema 一致及生产连接池大小。Supabase 系统 schema 不属于本断言范围。
- 发布前还检查版本日志、确切提交、标签一致性及不可覆盖规则，流程见[版本管理](versioning.md)。

## 浏览器及真实运行

加载动画验收同时检查请求状态和实际动态图形：以受控快/慢响应、失败、重试和路由切换验证图标卸载、按钮互斥与重复提交；这些结果与真实后端验收分别记录。截图须在展示延迟和淡入完成后拍摄；切换减少动态会重新启动 CSS 动画，恢复正常模式后也需等待显现。用计算样式检查布局尺寸、用动画时间或连续帧检查转动，避免将内部缩放后的包围盒误判为组件尺寸。已执行实例见[加载动画验收](verification/2026-10-25-loading-animation.md)。

启动顺序和地址见[开发环境](development.md)。首页应能读取真实后端状态：
未连接时提示异常，服务恢复后重新检查应显示已连接。
开发 Swagger UI 包含账号与会员接口；生产关闭文档，仅公开必要认证入口，其余 API 显式授权。
当前后端共 29 项测试，覆盖包命名与模块边界、基础设施、认证闭环、密码与 Cookie 配置、会员边界与并发变更。浏览器和命令验收见[账号验收](verification/2026-10-23-account-membership.md)。

## 国际化与远端验收

国际化检查入口为前端 pnpm test:i18n 和后端 InternationalizationTests，范围与限制见[国际化架构](internationalization.md)。上线任务先更新版本并推送 GitHub，分别核对 CI、Vercel Ready 与 Render Live 的确切提交。按用户于 2026-10-25 最新确认的[协作分工](ai-collaboration.md)，部署后的功能验收由用户进行；AI 不主动继续浏览器或业务接口验收，除非另行要求。

部署状态、自动化检查和用户验收分别记录。平台 Ready/Live 不等于用户已确认功能；用户报告问题时再针对该问题复现和回归。下文运行检查是被明确要求进行验收时的检查清单，不是每次部署后自动执行的授权。

## 部署检查

部署配置及操作步骤统一见[开发环境](development.md)。本地检查通过不等同于云端部署成功。

- 使用 linux/amd64 构建后端 Dockerfile，在独立 PostgreSQL 容器上运行 prod 镜像；检查非 root 用户、容器外部访问、PORT 绑定及 SERVER_PORT 优先级。
- 核对新数据库中有 ji.flyway_schema_history 及三张业务表，缺失 DB_URL 或 DB_USERNAME 时启动失败，不使用本地默认连接。
- 暂停测试数据库后，整体健康应返回 503，liveness 仍返回 200；恢复数据库后整体健康恢复。仅操作本次测试容器，不修改开发数据卷。
- 解析静态 Vercel 配置，检查转发目标为实际 Render HTTPS 地址、API 与两个健康路径保留原路径，以及静态文件优先、页面回退规则位于最后；发布前还需通过平台实际校验。
- 云端须实际验证前端静态资源、子路径、同源代理、健康 JSON、匿名 API 拒绝、生产文档关闭及冷启动后的手动重试。没有云端资源时标为待验证。
- 账号上线须通过公开域名验证 CSRF、Secure/HttpOnly Cookie、注册与登录、刷新恢复、续期轮换、修改密码撤销全部会话、退出及多标签页同步；接口成功还需核对数据库中真实会话状态。0.1.0 云端结果及未覆盖边界见[账号与会员部署验收](verification/2026-10-23-account-cloud-deployment.md)。

## 记录要求

每次任务结束前，按[经验沉淀流程](ai-collaboration.md)检查是否形成可复用的检测、排查或验收策略。通用策略更新本文，环境排查步骤更新[开发环境](development.md)，专项策略更新对应主题文档；本次执行证据仍放在按日期命名的验收记录中。

新增策略应说明适用问题、必要环境、检查步骤、预期结果及验证边界；未经执行的策略标为待验证。修复缺陷时保留有效复现方式与回归入口，避免后续任务重复排查。环境限制导致检查未执行时，记录原因与后续验证步骤，不据此宣称功能失败或通过。

历史证据保存在按日期命名的独立 Markdown 文件中，例如[框架验收](verification/2026-10-23-framework.md)。
记录执行日期、代码范围或提交、运行环境、命令、结果与未验证事项。
不要将历史成功写成当前提交的成功；远端检查查看对应 SHA 的 GitHub Actions。
产品功能实现进度与验证状态分开维护在[路线图](roadmap.md)。

管理员角色、用户列表、迁移兼容和受控命令验收见[管理员验收](verification/2026-10-23-admin-users.md)。测试账号仅位于独立测试库。
