# OAuth 账号绑定与多平台扩展（2026-10-27）

## 本轮范围

按用户确认方案完成通用 OAuth 身份与绑定流程。当前仅提供 GitHub 真实适配器；登录页现有
GitHub、Google、微信按钮的展示、顺序、样式和动效保持不变，后两者继续提示未开放。本次发布更新版本至 0.2.0；本机 OAuth 密钥仍由
Git 忽略，未修改云端配置。发布提交与远端核验记录见下文。

## 实现结果

- 已绑定身份沿用普通会话登录；未绑定时进入独立完成页，选择验证已有账号绑定、注册并绑定或取消。不会先创建无密码账号。
- 新增、覆盖、解绑都验证迹账号密码。覆盖先展示原账号与新身份，确认时再次验证密码和原绑定标识；跨迹账号身份转移被拒绝。同一身份重复绑定可成功。
- 个人中心显示可用平台与实际绑定，支持发起绑定、更换及确认解绑。历史无密码账号只有在重新验证同一个已绑定平台身份后才能补设本地密码，再管理绑定。
- 覆盖、解绑、补设密码在事务内撤销原会话，给当前浏览器签发新会话，其他设备失效。普通新增绑定不撤销其他设备；改密、停用与处理中会话变化会阻止旧流程继续写入。
- 平台接入抽象为 `OAuthProvider`，注册表按平台代码发现适配器；`OAuthFlows` 负责 state、PKCE 与待处理流程，`OAuthAccounts`
  负责绑定和账号事务。使用字符串 subject，测试适配器采用非 GitHub 平台及字符串身份，不预建其他真实平台。
- V5 将旧 GitHub 绑定迁至 oauth_identity，保留用户、密码、昵称、会员与资料；替换专属字段和短期表。双唯一约束保护身份归属及同平台绑定，旧临时授权失效后需重新发起。
- 通用回调支持 LOGIN / BIND / PASSWORD_SETUP，GitHub 既有发起和回调地址保持兼容。Cookie proof 只经 HttpOnly Cookie
  关联，数据库只存摘要，凭据不进入 URL。授权码交换在消费 state 的短事务之后执行。
- 密码验证使用独立事务保存锁定计数，绑定业务重新锁用户并核对密码散列未变；注册与身份绑定一起回滚。相关操作采用用户 → 流程 →
  绑定 / 会话锁顺序，退出也先锁用户，避免反序锁。
- 新增的密码只保留于当前表单内存，取消、完成、失效或离开后清除。错误采用全局通知，兼容明暗主题与键盘；不确定的写请求结果、密码
  401 均不自动重放操作。

主要协议维护在[账号与会员](../account-membership.md#github-oauth-登录2026-10-27)
，新平台接入方式维护在[开发环境](../development.md#后续平台接入)。

## 实际检查

以下检查已执行通过：

- Java 25 下 `bash ./mvnw clean -DskipTests package`：后端主源码及测试源码编译、打包通过，测试明确跳过；clean 清除被替换的
  GitHub 专属旧 class。
- Node 24 下 `tsc -b --pretty false`：前端类型检查通过。
- 对本轮 OAuth 页面、API、会话内核及个人中心运行针对性 ESLint；对新增 / 修改回归源码运行针对性 ESLint，均通过。
- 对新增 OAuth CSS Module 运行针对性 Stylelint，通过；仅格式化本轮文件，`git diff --check` 通过。
- `git check-ignore backend/.env` 确认本机密钥文件受忽略；本轮未读取、修改或输出其内容。

未运行本地测试、前端生产构建、全量 pnpm check 或浏览器验收，也未执行数据库迁移、真实 GitHub 授权、CI 或云端部署。类型、静态检查与打包不代表业务验收。

## 回归入口

- `GithubOAuthClientTests`：受控 GitHub 端点、PKCE、最小权限及错误凭据边界。
- `OAuthFlowsTests`：平台 / 用途 / Cookie / state 关联、过期、重放和安全回跳。
- `OAuthAccountFlowTests`：隔离 PostgreSQL
  与测试平台适配器，覆盖未绑定不建号、取消、注册绑定、已绑定登录、密码失败锁定、跨账号拒绝、覆盖确认与旧快照、解绑及会话撤销、历史无密码补设、并发注册抢绑回滚、CSRF
  和停用。
- `DevelopmentInfrastructureTests`：V4 → V5 保留历史无密码 GitHub 账号、显示名与身份，检查身份及用户平台双唯一约束；开发和生产表集合断言同步到七张应用表。
- 前端 `oauth.test.mjs` 纳入 `test:users`，覆盖明确选择、覆盖二次提交、状态变化清理、补设密码、动态平台管理及解绑验证；
  `sessionRecovery.test.mjs` 覆盖 OAuth 写请求不重放、密码错误不退出和覆盖确认不提前发布会话。

上述回归源码已补齐，后端用例已编译，前端用例通过静态检查； **均未在本轮执行**。完整功能验收由用户在重启后端、应用 V5 后进行。

## 发布后 CI 修复（2026-10-27）

提交 `b08f474` 的 GitHub CI 中，提交 / 文档 / 版本检查和后端 `mvnw verify` 通过；前端 `pnpm check` 在 `test:users` 执行
OAuth 用例时失败。Node 测试 mock 将 `LoadingButton.tsx` 与 `LoadingState.tsx` 解析到真实 TSX 文件，但测试专用 loader
未提供这两个 UI 模块的替身。已在 OAuth 测试 loader 中返回轻量组件替身，并在 Node 24 本地运行 `pnpm test:users`，12 项（含
OAuth 6 项）通过。该修复随后的 GitHub CI 尚待确认；这不改变本记录中数据库迁移和真实 OAuth 尚未验收的结论。

后续提交 `d3d5933` 的 [CI](https://github.com/DaYZ316/Ji/actions/runs/40482548433) 中，文档 / 版本和后端检查通过，前端停在
`format:check`：新增的两个组件替身返回对象未符合 Prettier 换行要求。本地先用
`pnpm exec prettier --check tests/oauth.test.mjs` 复现，再仅格式化该文件；完整 `pnpm check`
（格式、ESLint、Stylelint、全部前端回归及生产构建）通过。构建仍有主包超过 500 KB
的提示，不影响构建成功。本次仅修复测试格式，不修改业务行为或版本，不重复运行后端构建；远端结果以本次修复提交为准。

## 可复用经验

需要刷新 Cookie 的 OAuth 管理写接口必须位于 Cookie 的 `/api/v1/auth` 作用域内，本轮解绑因此使用
`/auth/oauth/bindings/{provider}`；仅在测试中手工拼 Cookie
会掩盖浏览器实际行为。密码锁定计数与绑定业务事务需分离，否则绑定冲突回滚可能吞掉认证失败计数。短期授权在外部网络调用前消费，最终绑定再检查会话、密码及原绑定快照；这些规则已沉淀到[账号协议](../account-membership.md#github-oauth-登录2026-10-27)
和[测试说明](../testing.md)。
