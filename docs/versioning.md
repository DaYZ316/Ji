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

### 版本更新规则

按用户于 2026-10-29 的最新协作约定，普通缺陷修复、CI/构建修复、文档整理、格式调整和局部小改动不更新版本。新增功能或较大范围的产品优化，在授权推送前递增修订号（patch）1；例如
`0.0.10` 后可以是 `0.0.11`。次版本号、主版本号和预发布标识只有用户明确要求时才调整。

2026-11-04 用户补充：后续涉及后端修改的任务直接推送云端，保持当前版本号；这项规则优先于上述新增功能或较大范围优化的修订号递增规则。其他任务仍按原规则执行。
软件版本与接口协议版本分开管理，普通发版不修改 /api/v1。

## 递增规则

| 变更                                  | 版本处理                               |
|---------------------------------------|----------------------------------------|
| 当前工程框架                          | 0.0.1                                  |
| 账号登录闭环与两档会员框架            | 0.1.0                                  |
| 首个可用手动训练规划与记录版本        | 计划为 0.2.0                           |
| 普通修复、CI/构建修复、文档或格式调整 | 不更新版本                             |
| 新增功能或较大范围优化                | 递增修订号，例如 0.2.2                 |
| 用户明确要求的向后兼容新功能          | 递增次版本号，例如 0.3.0               |
| 用户明确要求的 0.x 不兼容变更         | 递增次版本号并记录迁移事项             |
| 用户明确要求公共接口稳定              | 发布 1.0.0，此后不兼容变更递增主版本号 |

版本是否更新取决于变更性质，不取决于是否推送；主版本和次版本由用户明确指定，提交类型不自动计算上级版本。
先行版示例为 0.1.0-alpha.1、0.1.0-beta.1、0.1.0-rc.1。

## 手动发布流程

1. 使用同步命令设置版本，在 [CHANGELOG.md](../CHANGELOG.md) 中添加对应版本的日期和中文变更说明。
2. 以 chore (release): 发布 v版本号 提交，合并到 main，确认 CI 通过。
3. 手动触发[发布工作流](../.github/workflows/release.yml)，输入与 VERSION 相同的版本：

~~~powershell
gh workflow run release.yml --repo DaYZ316/Ji --ref main -f version=0.0.1
~~~

4. 工作流重新检查这个确切提交，成功后创建带 v 前缀的注释标签及中文 GitHub Release，并自动调用[上传 Android 安装包工作流](../.github/workflows/android-release-assets.yml)构建安装包上传到该 Release 的 Assets。

发布只允许 main 上的 workflow_dispatch。检查或构建失败时不进入发布任务，
更新日志缺失、版本不一致或标签指向其他提交时发布失败。
已有正式 Release 不覆盖；同一提交已有标签但没有 Release 时允许补建。
预发布版本标记为 GitHub prerelease。发布任务使用 GitHub 自动提供的 Token，不在仓库保存个人 Token。
Release 的 Assets 统一承载对应版本的 Android 安装包：仓库配置 Android 签名 Secrets（见[开发环境](development.md#android-应用webview-壳)）时自动上传正式签名 `ji-android-<版本>-webview.apk`、`.aab` 与 `release-manifest.json`，并通过 [sync-public-release.mjs](../scripts/sync-public-release.mjs) 自动在当前 Release 说明末尾维护 SHA-256 校验值供应用内自动更新；未配置签名 Secrets 时自动上传可共存安装的 `ji-android-<版本>-dev-webview.apk`。原独立公开分发仓 `DaYZ316/Ji-releases` 已合并回本仓库。已有 Release 补传或替换安装包可单独手动触发 `android-release-assets.yml` 并传入标签名（可选传入 `ref` 指定构建提交）。

发布记录不可原地改写；新的修复使用新版本。提交规范见[Git 协作](git-workflow.md)。
