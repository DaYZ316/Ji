# 数据库迁移

此目录由 Flyway 扫描。V1__identity_and_membership.sql 创建账号、登录会话与会员订阅表。
V2__user_role.sql 为用户增加角色，默认 USER，管理员由受控命令显式设置。
迁移使用环境配置指定的 schema，dev 为 public，prod 为 ji，不在 SQL 中硬编码。
已经执行的迁移不可修改，应添加后续版本。MyBatis-Plus 只执行数据访问，不负责建表；表结构与约束由 Flyway 迁移和集成测试验证。
