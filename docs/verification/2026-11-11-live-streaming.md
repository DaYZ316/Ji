# 小迹逐字投递检查记录（2026-11-11）

## 范围与环境

本记录对应 0.3.3 上的前后端流式投递改动，无数据库迁移、无新环境变量。现行规则见 [AI 接入](../ai.md#逐字投递与最终正文保证2026-11-11)。本地使用 Node 24.18.0、pnpm 10.33.0、Java 25.0.4；Docker 未运行，因此依赖测试容器的验收用例未在本地执行。

## 已执行

- 后端单元：`ChatLiveTextTests`、`BufferedChatTextTests`、`ChatSubscriptionsTests`、`ChatSignalsTests` 共 14 项通过。覆盖 live 视图按用户注册 / 移除、`accept` 立即产生可读全文、`createdAt` 与持久化入参一致、一次瞬时保存失败重试、live 唤醒与 durable 唤醒分离、提交 / 回滚隔离及订阅清理。
- 后端编译与打包：主代码与测试代码编译通过；`-DskipTests package` 生成 `ji-backend-0.3.3.jar` 成功。
- 前端定向：`replyPainter`、`replyStreaming`、`replyDocument`、`replyWorker`、`jio`、`chatTransport` 共 34 项通过，包含 token 级快照在下一帧显示、批次追赶、终态 / 隐藏 / 减少动态 flush、live 事件的游标隔离与既有 Worker 降级。
- 前端其余检查：`pnpm test:users` 81 项、`test:standards` 8 项、`test:i18n` 12 项、`test:session` 18 项、`test:scrollbar` 9 项、`test:toast` 48 项、`test:startup` 18 项通过；`pnpm lint`、`pnpm lint:css`、`pnpm build` 通过。改动文件的 Prettier 检查通过。
- 受控行为：Node 计时替身输入每次 1 个字的快照时，绘制器立即显示新增文字，不再等待 4 字以上积压或 100ms 批次；大快照仍在数帧内追平，完成后与收到全文一致。

## 未执行与本地环境限制

- `JioTaskTests` 新增的“上游完成前收到 live TEXT 事件”用例及既有 `ChatStreamsIntegrationTests` 需要 Docker / PostgreSQL 测试容器，本地 Docker 未运行，未执行；只能确认测试源码编译通过。CI 将执行完整后端测试，需按实际推送提交核对。
- 受工作区 `core.autocrlf=true` 影响，`pnpm format:check` 报告既有 `tests/fixtures/replyBrowser.html`，`pnpm test:exercises` 的 SQL 字符串比较也因 CRLF 与期望 LF 不一致失败；两项均不在本次改动文件内，Linux CI 使用 LF 检出，本地不作为本次回归结论。
- 未调用真实模型，未打开浏览器；Vercel / Render 代理后的首字延迟、真实服务商流式节奏、多实例降级路径、停止后的页面表现、长 Markdown / 表格 / 代码滚动与两套主题体验仍由用户在部署后验收。
- 多实例部署时 live 通道仅覆盖与模型同实例的 SSE 连接，其余连接退回 100ms 持久化快照；正文仍不写入 Redis。数据库硬故障时最多损失最后一次 100ms 保存窗口内的尾部，已落库正文与中断标记保留。

## 复现入口

~~~sh
# 后端（需要 Java 25）
bash ./mvnw --batch-mode --no-transfer-progress -Dtest=ChatLiveTextTests,BufferedChatTextTests,ChatSubscriptionsTests,ChatSignalsTests test
bash ./mvnw --batch-mode --no-transfer-progress -DskipTests package

# 前端
node --experimental-test-module-mocks --import ./tests/register.mjs --test tests/replyPainter.test.mjs tests/replyStreaming.test.mjs tests/replyDocument.test.mjs tests/replyWorker.test.mjs tests/jio.test.mjs tests/chatTransport.test.mjs
pnpm test:users
pnpm build
~~~
