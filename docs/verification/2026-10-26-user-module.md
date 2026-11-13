# 用户模块基础功能本地检查（2026-10-26）

## 实现范围

在现有未提交工作基础上增加个人昵称、默认头像、可选身体档案、管理员用户详情、状态筛选及普通用户启停。用户随后要求更新为 0.1.5
并直接提交推送，VERSION、前后端版本与更新日志已同步。接口和数据规则主要维护在[账号与会员](../account-membership.md)
，架构边界见[架构约定](../architecture.md)。

Flyway V3 新增昵称、ACTIVE/DISABLED、user_profile 和 user_status_change；不改写
V1/V2。资料只允许本人读写，管理员接口只返回账号、会员及最近一次启停信息。状态变更、会话撤销与变更记录同事务；启用不恢复旧会话，会员及临时登录锁定独立保留。CSRF
改为 ji_csrf、Path=/api/v1，获取时清除旧认证路径 XSRF-TOKEN，刷新 Cookie 的路径不变。

## 已通过

- 前端 `pnpm check`：格式、类型感知 ESLint、Stylelint、规范测试、国际化、会话、用户模块、滚动条、通知、启动与页面过渡测试，以及
  TypeScript 和生产构建通过。新增 `pnpm test:users` 6 项，运行实际页面处理函数、API 序列化与当前用户状态更新；全部前端测试共
  84 项。复核新增 select/textarea 时扩展公共控件规则，保持明暗主题、键盘焦点、无效与禁用反馈，随后复查格式及样式检查。
- 项目终端设置 `JAVA_HOME=C:\Users\dayz\.jdks\jdk-25.0.4.1+1` 后执行
  `mvnw.cmd -Dtest=AuthValidationTests,UserProfileValidationTests,InternationalizationTests,IdentityCommandTests,TokenConfigurationTests,ModularityTests verify`
  ：16 项测试和 JAR 打包通过。未改变系统默认 Java 21。
- 新增数据库测试及现有测试均通过 Java 25 编译；编译成功不代表集成测试已运行。

## 未完成的验证

- 完整 `mvnw.cmd clean verify` 已尝试，Testcontainers 报 `Could not find a valid Docker environment`
  ，数据库测试在容器初始化阶段失败。Docker Desktop 进程存在，但显式 desktop-linux 上下文查询服务端版本同样在 8 秒内未响应；未重启
  Docker 或修改开发数据库。
- 因此新旧库迁移、数据库约束、Cookie 路径的完整 HTTP 流程、身体资料实际读写、启停原子性和并发行为均交由 GitHub CI 的隔离
  PostgreSQL 验证；用户再次确认默认不运行本地测试，不再以本地 Docker 状态作为推送前提。已编写对应断言，不以非 Docker
  测试替代这些结果。
- 浏览器、手机、明暗主题、键盘操作及真实账号体验待用户验收；依照项目分工未打开浏览器、截图或录屏。
- 云端迁移由新后端启动时的 Flyway 执行，部署结果按推送后的确切提交核对。

## 复核方法

用户纠正后的默认交付流程为本地仅运行前端 build 与后端跳过测试的 package，构建无报错或警告后直接提交推送。完整 verify 由
GitHub CI 执行，使用 Testcontainers 独立 PostgreSQL，不连接开发数据卷；用户明确要求时才重跑本地测试。

用户验收入口为个人中心 `/account` 和管理员 `/users`、`/users/:id`。启动新后端后由 Flyway 应用 V3；仅运行前端而继续连接旧后端不能验证新接口。

## 最终构建与提交基线

用户于本轮再次纠正本地流程后，停止运行本地测试。0.1.5 最终前端执行 `pnpm build`，后端在项目 Java 25 终端执行
`mvnw.cmd -Dmaven.test.skip=true clean package`，均成功且无构建警告。日期校验以 Spring Boot 的
ValidationConfigurationCustomizer 接入应用 Clock，保留 Boot 原有消息插值配置。本轮已有相关前端与账号未提交改动一并作为可构建整体提交；自动化测试交给
GitHub CI，部署与用户验收分别核对。

2026-10-27 推送 4c026af 后，Vercel 完成部署，CI 前端和文档版本检查通过；后端 43 项测试仅旧 Cookie 清理断言失败。测试直接向
CookieStore 放入没有 Domain 的 HttpCookie，与服务端按请求域解析的删除指令身份不同。修正为 CookieManager 接收模拟旧
Set-Cookie 响应，让其按实际请求自动绑定域，同时保留清理断言；不放宽断言，也不为此运行本地测试。
