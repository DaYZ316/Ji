# 2026-10-23 后端技术栈与模块目录验收

## 范围与环境

本次对当前未提交工作区实施 Java 25、MyBatis-Plus Java 数据访问与业务包模块化；保留既有账号、管理员和品牌改动。
最终技术栈为 Temurin Java 25、Spring Boot 4.1.1、MyBatis-Plus 3.5.17（Boot 4 Starter）和 Spring Modulith 2.1.1。
用户在实施期间明确要求移除 JPA 并使用 MP Java 写法，最终结果以此为准。
后端迁移未修改既有前端源码或 Flyway SQL；应用配置仅调整 MP 数据访问相关配置。收尾时用户追加授权提交、推送与版本更新，并确认版本为 0.1.1：同步 VERSION、前后端应用版本及更新日志，交付包含工作区既有管理员与品牌改动。
交付分支为 refactor/backend-mybatisplus-0.1.1；main 已启用自动部署，本次不合并 main、不触发手动 Release 或部署。远端状态以该分支实际提交与对应 Actions 为准。

本地为 macOS arm64，原有 Temurin 21.0.12.1 保留；通过 Adoptium 官方 API 获取 Temurin 25.0.5+8，核对 SHA-256 后独立解压到用户目录，仅通过当前命令的 JAVA_HOME 使用。
CI 配置已改为 Temurin 25，本节本地结果不代表远端 Actions 结果。本地与 Docker 统一 Java 主版本 25；本轮 Docker 运行镜像实际 JRE 为 Temurin 25.0.4.1+1，补丁版本与本地不同，未声称完全一致。

MP 完整运行检查使用 ji-backend:mp-verification；版本同步后再次构建 ji-backend:0.1.1-verification，并验证健康接口与非 root 用户，均使用 linux/amd64 构建。
数据库为独立 ji-java25-postgres-check PostgreSQL 18 容器，不挂载开发数据卷；后端使用 18080，端口优先级检查使用 18081；前端独立 Vite 使用 15173，不修改已有 5173 服务或 .env。
浏览器通过 http://localhost:15173 同源代理访问生产镜像，AUTH_COOKIE_SECURE=true；本地 loopback 检查不能替代公网 HTTPS 验收。

## 实现结果

- 单 Maven 应用按 identity、membership、administration、shared 划分；api 通过 NamedInterface 显式暴露，内部按实际职责组织。
- 管理员列表由独立管理模块组合 UserDirectory 与 MembershipQueries，账号不再反向依赖会员；跨模块不引用实体或 Mapper。
- JPA 实体注解、JpaRepository、EntityManager、Hibernate 配置和 ORM 依赖全部移除；使用 TableName、INPUT 类型的 TableId、BaseMapper、LambdaQueryWrapper、LambdaUpdateWrapper 和 MP Page。
- 不新增 XML Mapper、注解业务 SQL、自动 DDL 或手工拼接的用户 SQL；FOR UPDATE 仅为代码内固定 Wrapper 尾部，搜索内容作为参数绑定。
- 账号失败计数与锁定时间清空、角色变更、刷新轮换、退出、改密撤销和会员历史变更全部显式写入，保留原事务及 noRollbackFor 规则；会话 version 显式校验、递增。
- UserDirectory.lockExisting 使用 MANDATORY，用户锁保持到调用方事务结束；MyBatis 一级缓存设为 STATEMENT，关闭二级缓存。
- prod 的 MP 生成 SQL 和 Flyway 均使用 ji schema，dev 使用 public；UUID TypeHandler 保持 PostgreSQL UUID 类型，会员枚举 JSON 契约不变。
- 模块内部包关闭，allowedDependencies 固定依赖方向；架构检查不使用忽略规则。运行 Jar 仅含 Modulith API，不含架构分析、反例或事件持久化组件。
- 打包检查无 spring-data-jpa、spring-orm、jakarta.persistence-api、hibernate-core。hibernate-validator 属于参数校验，继续保留。

## 自动化检查

| 检查 | 结果 |
| --- | --- |
| 修改前 Java 21/JPA 下 bash ./mvnw --batch-mode --no-transfer-progress verify | 21 项测试通过 |
| 最终 Java 25/MP 下 bash ./mvnw --batch-mode --no-transfer-progress clean verify | 28 项测试通过，0 失败、0 错误、0 跳过 |
| 同步为 0.1.1 后再次 clean verify | 28 项测试通过，Jar 应用版本为 0.1.1 |
| Node 24.22.1 前端 typecheck、lint、build | 0.1.1 全部通过；保留既有前端实现 |
| 工具及文档检查 | 7 项工具测试、23 份 Markdown 链接、0.1.1 版本与发布日志检查通过 |
| ModularityTests | 实际生产模块检查与三组反例，共 4 项通过；另断言所有生产模块均非 OPEN |
| ModuleBoundaryTests | 必须已有事务、锁保持至调用方事务结束、缺失用户错误，以及批量查询语句数，共 3 项通过 |
| 原有业务与基础设施 | 21 项继续通过，覆盖认证、刷新轮换、改密撤销、管理员授权、搜索分页、会员状态与并发变更、迁移兼容及数据库故障 |

Modulith 默认排除测试类；反例样例位于独立 modularityfixtures 包，仅反例检查显式导入测试类。实际生产模块检查仍使用默认生产代码扫描，未放宽规则。
SQL 次数由测试上下文的 MyBatis StatementHandler 拦截器统计，不记录参数；三个用户的会员批量读取只准备一条 SQL，空页零查询。
测试还断言登录成功后 lockedUntil 真正清空、failedAttempts 归零；刷新版本递增、并发旧凭据 200/409、搜索引号及 SQL 注入样式输入保持参数查询。

## 生产镜像与真实链路

- 最终 MP 镜像 linux/amd64 构建成功，运行用户为 ji，非 root；运行依赖中无 JPA/Hibernate ORM，无应用 XML Mapper。
- PORT=10000 可从宿主机 18080 访问；同时指定 SERVER_PORT=10001 时，从 18081 映射访问成功，验证覆盖优先级。
- 新库初始化由自动化验证，ji schema 包含 app_user、login_session、membership_subscription 与 flyway_schema_history；V1、V2 均成功。
- 将旧 JPA 镜像替换为 MP 镜像并复用同一个独立测试库，不修改表、数据或签名密钥：已有管理员、用户、会员和 Cookie 会话可继续读取，刷新后会话 version 写回为 1。
- MP 镜像缺失 DB_URL 或 DB_USERNAME 的独立启动均非零退出，无本地连接回退。
- 整体健康与 liveness 均为 200；生产 OpenAPI、Swagger 与匿名管理员查询为 401。
- 暂停独立测试数据库后，整体健康为 503，liveness 仍为 200；恢复后整体健康回到 200。
- MP membership-cli 将原有 MEMBER 用户改为 PREMIUM，正常退出，旧订阅保留为撤销历史，新订阅生效。
- 浏览器已验证旧会话刷新恢复、管理员组合列表与搜索；MP 下新用户注册、普通用户权限拦截和退出。最终新增用户及 PREMIUM 变更后的管理员重新登录回归尚未完成：收尾时浏览器工具 URL 策略拒绝访问本地验收页，未绕过限制。
- 前一阶段列表截图保存在本机 /tmp/ji-java25-verification/browser-users.png；该图不作为最终 MP 新用户及 PREMIUM 列表的证据，不提交测试截图、数据或凭据。

## 边界与清理

云端未部署，本轮不代表远端 CI 或云端业务验收。浏览器回归桌面列表及搜索，跨页切换、并发生效时间边界由自动化覆盖；未重新执行移动端、深色或公网 HTTPS 检查。
移除 Hibernate ORM 后不再有启动期实体结构校验；结构及约束由 Flyway 和真实 PostgreSQL 集成测试验证。本轮不声明吞吐量或内存性能提升。

0.1.1 镜像复用独立测试库启动成功，整体健康返回 200 UP，镜像为 linux/amd64、USER=ji；最终 Jar 不含 JPA/Hibernate ORM 或 XML Mapper。
与实施前 SHA-256 基线比较，17 个既有前端源码及 SQL 文件全部一致；版本同步只额外更新前端 package.json 的应用版本。
已删除本次三个测试容器及其匿名卷、测试网络、临时测试环境文件与旧验收镜像标签；15173 验收服务已退出。保留 0.1.1 验收镜像和项目专用 JDK 25，原有 5173 服务（PID 76980）继续运行，未调整全局 Java 配置。
提交前执行 git diff --check，并核对暂存区不包含实际 .env、密钥、日志、target、dist、node_modules 或数据库数据。
