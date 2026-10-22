# 数据库迁移

此目录由 Flyway 扫描。当前阶段没有业务表，也没有占位 SQL。

新增业务表时添加版本化 SQL，例如 V1__create_users.sql。
已经执行的迁移不可修改，应添加后续版本。Hibernate 仅校验结构，不负责建表。
