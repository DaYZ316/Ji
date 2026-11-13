# 小迹逐字输出检查记录（2026-11-11）

## 合并后检查（2026-11-12）

基于远程 `108d3b6` 合入本地未提交的任务级 live SSE 与纯文本绘制。用户明确保留远程思考 / 工具过程及账号级输出设置；正文不恢复
Markdown Worker。思考通过任务级 live 帧传递，用户级事件流保留工具、任务状态及通知未读数，正文和思考不写事件表。

- `pnpm build` 通过，存在超过 500 kB 的分包提示；合并涉及的前端源码 ESLint 与 Prettier 检查通过。
- Java 25 下 `mvnw.cmd --batch-mode --no-transfer-progress -DskipTests package` 通过，包含测试源码编译；编译器提示部分既有代码使用过时
  API 或未检查操作。
- 文档链接、版本一致性与 Git 差异检查通过，版本保持 0.3.3。
- 本轮未运行测试、真实模型、浏览器或数据库迁移，未推送及部署；下文合并前测试结果不能作为本轮合并的运行证据。

## 范围与环境

本记录对应合并远程思考 / 工具展示之前、0.3.3 上的任务级 live SSE 与纯文本逐字绘制，当时无数据库迁移、无新环境变量；下列检查不代表合并后代码已通过。本地使用
Java 25.0.4、Node 24.18.0、pnpm 10.33.0；Docker 未运行，因此依赖测试容器的后端集成用例未在本地执行。未提交、未推送。

## 已执行

- 后端编译：主代码与测试代码 `test-compile` 通过。
- 后端单元：`ChatLiveTextTests`、`ChatLiveStreamTests`、`BufferedChatTextTests`、`ChatSubscriptionsTests`、
  `ChatSignalsTests`、`AgentStreamDecoderTests`、`ModularityTests` 共 26 项通过。覆盖 live 槽位的追加 / 完成 /
  中断、迟到分片与轮次隔离、等待唤醒、清理；用假 sink 验证 `snapshot → append → done`、工具轮次换 entry、`idle`
  首帧；保存器延迟、失败、停止屏障与 live 同 entry / createdAt。
- 前端类型检查与构建：`pnpm typecheck`、`pnpm build` 通过。
- 前端定向：`pnpm test:users` 65 项通过，包含新增的 live 归并（entry / append / snapshot / done、同 ID、元数据通知次数、释放）与绘制器（token
  立即显示、积压追赶、快照重置、字素、减少动态、flush）；`pnpm test:standards` 8 项通过。
- 前端改动文件 ESLint：`JioChat`、`LiveReply`、`useJioLive`、`livePainter`、`liveReplies`、`jioApi`、`client` 通过。全量
  `pnpm lint` 被工作区中无关的 `frontend/src/pages/users/FlywayPage.tsx` 既有 `react-hooks/set-state-in-effect`
  报错阻断，未修改该文件。
- 文档与版本：`node scripts/check-docs.mjs` 56 份 Markdown 通过，`node scripts/version.mjs check` 为 0.3.3。
- 端点响应在 `TaskController` 设置 `Cache-Control: no-cache, no-transform` 与 `X-Accel-Buffering: no`，`SseEmitter(0L)`
  无应用层超时，pump 每 10 秒发送 `: keepalive`，单连接最长 10 分钟。

## 未执行与本地环境限制

- `JioTaskTests`、`ChatStreamsIntegrationTests` 需要 Docker / PostgreSQL 测试容器，本地未运行；只能确认测试源码编译通过。CI
  将执行完整后端测试，需按实际提交核对。
- 未调用真实模型，未打开浏览器；停止、刷新、多标签、长文本、两套主题和移动端体验由用户本地验收。
- 未实测 Vercel / Render 链路的逐帧到达时间。live 端点已设置 `Cache-Control: no-cache, no-transform` 与
  `X-Accel-Buffering: no`，并按 10 秒心跳发送；若线上代理或压缩攒批，需按[开发环境](../development.md#聊天实时流部署与排查)
  排查，不能仅靠前端动画判断。
- 多实例部署时 live 只在跑模型的实例生效，其余连接按 1.5 秒持久快照显示；本地没有双实例证据。

## 复现入口

~~~powershell
# 后端（Windows，Java 25）
$env:JAVA_HOME='C:\Users\dayz\.jdks\jdk-25.0.4.1+1'
cd backend
cmd /c "mvnw.cmd --batch-mode --no-transfer-progress -DskipTests test-compile"
cmd /c "mvnw.cmd --batch-mode --no-transfer-progress -Dtest=ChatLiveTextTests,ChatLiveStreamTests,BufferedChatTextTests,ChatSubscriptionsTests,ChatSignalsTests,AgentStreamDecoderTests,ModularityTests test"

# 前端
cd frontend
pnpm typecheck
pnpm test:users
pnpm build
~~~
