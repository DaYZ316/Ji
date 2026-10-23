# 0.1.1 后端包命名验收

## 范围与基线

2026-10-23，在 refactor/backend-mybatisplus-0.1.1 分支、19b9bfb 基础上执行。
修改前工作区干净；该基线已经完成后端模块化与 MyBatis-Plus 验收。本次版本继续使用 0.1.1。

维护者确认根包为 io.github.dayz316.ji，采用 controller/service/mapper/entity/config 等常见分层名。
具体命名标准集中维护在[架构约定](../architecture.md)，本文只记录执行结果。

## 修改内容

- 迁移 40 个生产 Java 文件与 20 个测试 Java 文件，更新 package、import、目录和模块注解所属包。
- Maven groupId 与根包同步；UUID TypeHandler 扫描指向 shared.internal.typehandler。
- internal.application 改为 service，业务 internal.web 改为 controller；persistence 拆分为 mapper 与 entity。
- 安全配置归 identity.internal.config；全局异常处理、缓存过滤器和 JDBC 类型转换器分别归 handler、filter、typehandler。
- 反例放在 io.github.dayz316.modularityfixtures，位于应用根包外；保留封闭模块与显式 api 接口，不开放内部包。
- 增加包名全小写及 Controller、Mapper、实体、配置类位置检查；同步 README、开发说明和协作入口。
- 本次未修改前端业务代码、HTTP 契约或 Flyway 迁移。

## 本地检查

环境：macOS、Temurin 25.0.5+8、Docker Desktop，测试使用独立 PostgreSQL 容器。

~~~sh
cd backend
JAVA_HOME=/Users/zhaosheng/.local/share/ji/jdks/jdk-25.0.5+8/Contents/Home \
  bash ./mvnw --batch-mode --no-transfer-progress clean verify
~~~

- 29 项测试全部通过，无失败、错误或跳过。包括账号注册、登录、刷新轮换、密码变更撤销会话、退出、管理员权限与用户搜索分页、会员状态与并发变更、调用方事务持锁及批量查询。
- Modulith 检查四个生产模块的封闭边界和依赖；跨模块内部类型、循环依赖、未声明依赖三组反例仍被拒绝。
- 首轮迁移漏掉带注解的 package-info.java，架构测试拒绝了错误的公开接口与依赖声明；修正后重新 clean verify 通过。
- 逐一检查 Java 文件路径与 package 一致；JAR 的 Start-Class 为 io.github.dayz316.ji.JiApplication，Build-Jdk-Spec 为 25，版本 0.1.1，无旧 dev/ji class。
- 7 项工具测试通过；文档链接、版本一致性与 git diff --check 通过。

## 生产镜像运行

~~~sh
docker build --platform linux/amd64 -t ji-backend:0.1.1-naming-verification backend
~~~

使用独立 PostgreSQL 18 容器和临时网络运行 prod 镜像；凭据随机生成，只保存在临时文件，验收后移除容器、网络与凭据文件。

- linux/amd64 镜像构建成功；实际 Java 为 Temurin 25.0.4.1 LTS，进程用户为 ji。
- 新根包 JiApplication 启动成功；通过宿主机映射端口访问健康检查返回 200、UP。
- Flyway 在新 ji schema 创建历史表及 app_user、login_session、membership_subscription 三张业务表。
- 匿名管理员列表和生产 API 文档返回 401；CSRF 入口返回 200。

## 验证边界

本次包名调整执行了真实数据库集成测试与生产镜像启动检查，未新增浏览器操作验收。
此前浏览器覆盖及限制见[后端模块化验收](2026-10-23-backend-modernization.md)。
维护者已授权将 0.1.1 合并并推送 main；main 更新按现有配置进入 Render/Vercel 自动部署流程。
本记录证明本地检查结果，不将 Git 推送、CI 成功或自动部署触发当作云端运行成功，也不代表创建 GitHub Release。
