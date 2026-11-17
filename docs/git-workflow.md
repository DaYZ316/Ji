# Git 协作

## 仓库与分支

目标仓库为 DaYZ316/Ji，保持私有，默认分支 main。
默认直接在 `main` 上完成用户授权的提交和推送；只有用户明确要求时才创建或切换到短期分支，例如
feat/manual-plan、fix/health-check、docs/onboarding。
PR 使用 Squash 合并，最终提交标题沿用符合规范的中文 PR 标题。
现有 Git 署名保持不变，不修改全局 Git 配置。

## 提交规范

遵循 Conventional Commits：type (scope): 中文描述，scope 可省略。
类型为 feat、fix、docs、chore、refactor、test、ci、build、style、perf、revert；
scope 使用英文模块名，例如 frontend、backend、training、auth、infra、release；只允许小写字母、数字及 `.`、`/`、`_`、`-`，不使用逗号拼接多个模块，跨主题修改可省略 scope。

~~~text
feat(training): 添加手动训练计划

说明变更原因和验证方式。
~~~

描述、正文、PR 标题与发布说明使用中文；代码标识、技术名称及协议关键字保留原文。
正文与标题之间空一行。破坏性变更在类型或范围后加 !，或使用 BREAKING CHANGE: 脚注。
提交类型说明变更性质，不会自动触发版本发布。

## 本地校验

仓库自带[提交检查脚本](../scripts/check-commit.mjs)和[提交钩子](../.githooks/commit-msg)。
新克隆后，在没有自定义 hooksPath 的情况下执行：

~~~powershell
git config --local core.hooksPath .githooks
~~~

已有自定义 hooksPath 或 commit-msg 时，保留现有行为并串联检查脚本，不直接覆盖。
检查器验证常规格式和描述包含中文；语义是否准确、正文是否清楚仍需人工检查。
CI 检查本次提交范围；PR 额外检查标题。

## 提交前

每次改完默认做一次本地提交；2026-11-04 用户要求，后续涉及后端修改的任务检查后直接推送云端，保持当前版本号并核对 CI
与相关部署状态。纯前端、文档等普通开发等待用户明确要求后再推送；CI / 构建 / 部署失败后的修复检查通过后继续推送且不更新版本号。不将编译、测试或
CI 核验作为每次本地小改动的前置流程，具体以[最新协作偏好](ai-collaboration.md#已确认的协作偏好)为准。

按[测试说明](testing.md)执行相关检查，确认暂存文件中没有实际 .env、日志、work/、
node_modules/、dist/、target/ 或数据卷内容。文档样例 .env.example 可以提交。
一次提交围绕同一个可解释目标；不要改写已经发布的标签或强推覆盖他人提交。

版本和正式发布遵循[版本管理](versioning.md)，其他协作要求见[核心目录](../AGENTS.md)。
