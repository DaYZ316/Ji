# 版本管理

## 唯一依据

根目录 [VERSION](../VERSION) 保存不含 v 前缀的完整 SemVer。
[前端包版本](../frontend/package.json)与[后端应用版本](../backend/pom.xml)必须与其一致，
不在后端另加 SNAPSHOT。依赖版本独立管理，版本同步不修改 Spring Boot 等依赖版本。

~~~powershell
node scripts/version.mjs check
node scripts/version.mjs set 0.1.0
~~~

set 会同步三个位置；check 只读校验。支持 alpha、beta、rc 等合法 SemVer 预发布标识。

### 推送版本规则

按用户于 2026-10-29 的项目协作约定，每次授权提交并推送都递增修订号（patch）1；例如 `0.0.10` 后可以是 `0.0.11`。只有用户明确要求时才递增次版本号、主版本号或调整预发布标识。未推送的本地提交不自动改版。
软件版本与接口协议版本分开管理，普通发版不修改 /api/v1。

## 递增规则

| 变更 | 版本处理 |
| --- | --- |
| 当前工程框架 | 0.0.1 |
| 账号登录闭环与两档会员框架 | 0.1.0 |
| 首个可用手动训练规划与记录版本 | 计划为 0.2.0 |
| 用户授权提交并推送 | 默认递增修订号，即使是文档、工具或前端小改动 |
| 用户明确要求的向后兼容新功能 | 递增次版本号，例如 0.2.0 |
| 用户明确要求的 0.x 不兼容变更 | 递增次版本号并记录迁移事项 |
| 用户明确要求公共接口稳定 | 发布 1.0.0，此后不兼容变更递增主版本号 |

未推送的文档或工具维护不必单独发版；按协作约定推送时仍递增修订号。主版本和次版本由用户明确指定，提交类型不自动计算上级版本。
先行版示例为 0.1.0-alpha.1、0.1.0-beta.1、0.1.0-rc.1。

## 手动发布流程

1. 使用同步命令设置版本，在 [CHANGELOG.md](../CHANGELOG.md) 中添加对应版本的日期和中文变更说明。
2. 以 chore(release): 发布 v版本号 提交，合并到 main，确认 CI 通过。
3. 手动触发[发布工作流](../.github/workflows/release.yml)，输入与 VERSION 相同的版本：

~~~powershell
gh workflow run release.yml --repo DaYZ316/Ji --ref main -f version=0.0.1
~~~

4. 工作流重新检查这个确切提交，成功后创建带 v 前缀的注释标签及中文 GitHub Release。

发布只允许 main 上的 workflow_dispatch。检查或构建失败时不进入发布任务，
更新日志缺失、版本不一致或标签指向其他提交时发布失败。
已有正式 Release 不覆盖；同一提交已有标签但没有 Release 时允许补建。
预发布版本标记为 GitHub prerelease。发布任务使用 GitHub 自动提供的 Token，不在仓库保存个人 Token。
当前 Release 交付源码及发布说明，不代表已有安装包或已部署业务服务。

发布记录不可原地改写；新的修复使用新版本。提交规范见[Git 协作](git-workflow.md)。
