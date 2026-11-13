# GitHub OAuth 接入记录（2026-10-27）

本文记录初次 GitHub 接入与应用注册；后续首次授权的账号创建规则、通用平台、绑定 /
解绑及验证状态以[OAuth 账号绑定记录](2026-10-27-oauth-bindings.md)
和[当前账号协议](../account-membership.md#github-oauth-登录2026-10-27)为准，以下保留初次实现事实。

## 范围与实现

用户要求实现 GitHub OAuth 登录，并明确尚无 OAuth App，本轮先完成代码和配置说明。保留已有登录 /
注册页面未提交修改；不更新版本、不提交、不推送、不创建或部署云端应用。

- 登录与注册的 GitHub 按钮接入发起接口；沿用同源请求、CSRF、全局通知及既有主题样式。
- 后端完成授权 URL、state / Cookie 绑定、PKCE S256、授权码交换、公开身份读取、一次性回调消费、账号创建或复用、刷新 Cookie
  与前端安全回跳。
- 账号按数值 GitHub ID 识别，不按名称或邮箱自动绑定；默认 USER / ACTIVE / FREE。GitHub 新账号没有本地密码，个人中心隐藏密码表单；停用仍阻止登录。
- Flyway V4
  增加身份字段和短期授权记录；过期索引支持清理，唯一身份约束保护并发首次登录。协议主要维护在[账号与会员](../account-membership.md#github-oauth-登录2026-10-27)
  ，配置步骤维护在[开发环境](../development.md#github-oauth-配置)。

## 实际检查

在 macOS 使用项目独立 Temurin 25.0.5+8，从 backend 执行：

~~~sh
JAVA_HOME=/Users/zhaosheng/.local/share/ji/jdks/jdk-25.0.5+8/Contents/Home bash ./mvnw -DskipTests package
~~~

结果：BUILD SUCCESS，后端主源码与测试源码编译成功，打包成功。测试按项目默认约定跳过。前端仅格式化本轮涉及文件，未执行类型检查、构建、测试、pnpm
check 或浏览器验收。

新增 `GithubOAuthClientTests`、`GithubLoginAttemptsTests`、`GithubOAuthFlowTests`，分别覆盖受控 GitHub HTTP 与 PKCE、state /
Cookie / 过期 / 一次性消费，以及隔离 PostgreSQL 下的应用 HTTP / CSRF / 会话恢复 / 并发账号 /
停用。用例源码已编译，未执行；不能据此宣称测试通过。现有基础设施用例的表集合已同步加入 github_login_attempt。

前端 `feedbackPages.test.mjs` 同步新认证导出与 Hook
测试环境，注册阶段断言对齐当前保留的第三方区域，并加入回调成功后跨标签页通知、匿名会话下取消 / 失败 / 失效等通知的回归源码；未执行这些前端用例。

## 后续浏览器注册

用户随后明确要求通过浏览器注册应用，优先让同一应用同时支持线上与本地回调。已在 DaYZ316 的 GitHub
设置中注册 [迹 Ji](https://github.com/settings/applications/3967921)，页面显示 `Application created successfully`。通过
Vercel 域名设置确认正式域名为 frontend-rho-hazel-40.vercel.app，并在新应用设置页核对线上、本地两条回调均已保存：

- `https://frontend-rho-hazel-40.vercel.app/api/v1/auth/github/callback`
- `http://127.0.0.1:5173/api/v1/auth/github/callback`

两条回调的通配匹配均关闭，Device Flow 未开启，注册时保留默认 Token 到期设置。GitHub 当前支持最多 10
条回调，已同步修正开发文档此前建议另建应用的默认做法；这不改变每个后端实例只配置一个明确 callback URL 的约定。

注册完成时未生成 Client Secret；随后用户明确批准生成并仅写入本机 `backend/.env`。GitHub 要求 sudo 身份验证，用户自行完成后，新
Secret 已安全写入本机文件，未在聊天输出或上传云端。原先不存在 `backend/.env`，本次只创建 Client ID、Secret、本地 callback
三项配置；读回校验三项均唯一且非空，文件权限为 600，Git 忽略规则已确认。浏览器重新加载后密钥原文不再显示。未重启用户后端服务，需由用户重启以读取新配置。

截图在密钥原文隐藏后保存于本机临时交付目录，不进入仓库。浏览器再次验证属于 GitHub 的实际安全要求，无需让用户通过聊天提供密码、验证码或
Secret。

## 待验证

OAuth App 已创建，本机后端凭据已配置，云端尚未配置；未执行真实 GitHub 授权、用户浏览器联调、数据库迁移运行、Docker 集成回归、CI
或云端部署检查。Vite 与 Vercel 代理的真实 Set-Cookie / Location 行为仍待用户在重启后端后验收。GitHub
凭据只放后端，不能写入前端变量或提交到仓库。

## 可复用经验

回调必须配置为网页公开 origin 下的 API 路径，通过现有同源代理转发。若直接回到后端端口或 Render 域名，相对路径回跳会留在后端地址，且不同域的
Cookie 无法恢复网页会话。state
消费应在供应方请求前用独立短事务完成，防止重放并避免在外部网络等待期间持有数据库连接。通用验证策略已加入[测试说明](../testing.md)。
