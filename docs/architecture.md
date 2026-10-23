# 架构约定

## 当前边界

一个 React 网页应用，一个 Spring Boot 应用，一套 PostgreSQL 数据库。
已实现工程基础、账号登录闭环、两档会员等级与订阅框架；训练与饮食业务尚未实现。

不添加占位业务接口、示例账号、模拟 Token、空业务服务或预设业务表。
应用暂不引入 Redis 客户端、消息队列、向量库或 AI SDK。

## 技术依据

前端为 React、TypeScript、Vite、React Router、CSS Modules 与原生 Fetch；
后端为 Java 21、Spring Boot 4.1.1、Spring Security、Spring Data JPA；
本地及集成测试存储为 PostgreSQL 18，生产目标为 Supabase PostgreSQL；表结构均由 Flyway 管理，文档和健康检查采用 springdoc-openapi 与 Actuator。
准确的依赖解析结果分别见[前端锁文件](../frontend/pnpm-lock.yaml)和[后端 POM](../backend/pom.xml)。

数据库容器名为 J-postgres，由[本项目 Compose](../infra/compose.yaml)管理。
J-redis 同样由本项目 Compose 管理，复用外部数据卷 docker_redisdata，尚未接入应用。

## 接口与数据

- 后续业务接口统一置于 /api/v1；健康检查与 OpenAPI 文档采用框架标准路径。
- JSON 为默认交互格式；后端错误使用 Spring ProblemDetail，校验错误由 Spring MVC 处理。
- 前端统一通过 shared/api/client.ts 请求，集中处理地址、超时、取消和 HTTP 错误。
- 网页默认同源访问。开发期使用 Vite 代理，生产期使用反向代理，当前不开放跨域白名单。
- 云端目标为 Vercel 网页及同源代理、Render Docker 后端、Supabase Session pooler 数据库；配置与人工部署步骤见[开发环境](development.md)。Supabase 不承担应用身份认证，前端不直连数据库。
- 当前为开发阶段，云端统一使用免费套餐；Spring prod 和平台 Production 仅表示部署配置及目标，不代表项目已进入正式运营。
- Hibernate 只校验数据库结构，表结构由 Flyway 版本化 SQL 管理。
- dev 使用 public schema；prod 使用独立 ji schema，由 Flyway 创建，Hibernate 使用同一 schema，禁止自动 baseline。生产连接池最大 5、最小空闲 1，数据库连接参数必须显式提供。
- 前后端分别保留自己的环境变量示例，实际 .env 不进入版本控制。

| 入口 | dev | prod |
| --- | --- | --- |
| /actuator/health | 匿名可读，包含数据库状态，但不暴露组件详情 | 同左 |
| /actuator/health/liveness | 匿名可读，仅反映应用存活 | 同左 |
| /swagger-ui/index.html | 可访问 | 关闭并拒绝匿名访问 |
| /v3/api-docs | 可访问，包含账号与会员接口 | 关闭并拒绝匿名访问 |
| /api/** | 仅必要认证入口匿名可用，其余显式授权 | 同左 |

未公开的 API 对匿名请求返回 401；缺少 CSRF Token 的写请求返回 403，均使用 application/problem+json。
使用真实 Token 签发、会话撤销与轮换；没有默认用户、表单登录或 Basic 登录。
Flyway V1 创建 app_user、login_session、membership_subscription 三张业务表；Hibernate 只校验。
具体认证协议、权限边界、会员数据规则及运维入口统一维护在[账号与会员](account-membership.md)。

## 模块职责

| 业务包边界 | 后续职责 |
| --- | --- |
| identity | 自建账号密码注册、登录、Token 校验与续期、退出 |
| training | 手动训练规划、按组记录、历史回看 |
| membership | 服务端会员状态与权益判断；支付另行设计 |
| nutrition | 饮食规划、摄入记录与营养目标 |
| ai | 通过 Spring AI 接入模型，读取授权数据；AI 建议经用户确认后再写入 |
| integration | 对外 API 授权、访问范围与额度，复用业务服务及用户权限 |

identity 和 membership 已实现当前范围；其他模块保留为未来职责边界，不创建占位实现。
用户身份校验与会员权益判断分别处理；不能把前端会员标识当作服务端授权依据。
对外开放 API 未来复用同一业务层，不能绕过用户数据隔离。

## 跨平台方向

先完成响应式网页。之后 iOS/Android 使用 Capacitor，Windows 使用 Tauri，
复用网页代码和后端 API，系统通知、安全凭据存储等能力在需要时分别适配。

本阶段不安装原生封装依赖、不生成安装包、不开发离线缓存或同步。
iOS 原生构建阶段需要 macOS/Xcode 环境；封装成功与真机适配验收分别记录。

产品范围见[产品说明](product.md)，协作入口见[核心目录](../AGENTS.md)。
