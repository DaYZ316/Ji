# AI 流式输出性能验证（2026-11-09）

## 范围与环境

前后端一起优化显示批次、片段淡入、渲染隔离、滚动调度及事务提交后的 SSE 唤醒；保持版本 0.3.2，无数据库迁移、协议修改或新增依赖。实现约束见 [AI 接入](../ai.md#流式展示与投递性能2026-11-09)。

本地使用 Node 24.22.1、Java 25.0.5。未启动额外前端服务，未打开浏览器或调用真实模型；页面验收仍由用户完成。

## 定向检查

- 前端流式、Hook、任务状态、Agent 交互与 SSE 传输共 22 项通过。覆盖调度频率、重复 / 突发快照、事件边界、终态替换、隐藏 / 减少动态、中文 / 跨批次表情 / 组合字符、节点上限和正式组件的 Markdown 安全渲染。保留旧消息引用并检查重复快照不更新数组；消息行、工具卡、输入框的记忆化边界经过代码检查，未使用浏览器 Profiler 测量实际提交次数。
- 后端 `ChatSubscriptionsTests`、`AgentStreamDecoderTests`、`ModularityTests` 共 11 项通过。验证提交回调前不唤醒、提交后唤醒、回滚不通知、多订阅 / 用户隔离、通知合并、注册后等待前到达的信号、超时补偿、最小查询间隔及关闭清理。事务通知测试使用真实 Spring 同步注册和模拟完成回调，不代表真实数据库或线上传输时延验收。
- 修改范围通过 Prettier、ESLint、Stylelint、TypeScript 检查；前端生产构建、后端 `-DskipTests package` 通过。未执行本地全量数据库验收，CI 结果需对应推送提交核对。

复现入口：

~~~sh
# frontend
node --experimental-test-module-mocks --import ./tests/register.mjs --test tests/replyHook.test.mjs tests/replyStreaming.test.mjs tests/jio.test.mjs tests/agent.test.mjs tests/chatTransport.test.mjs
node --import ./tests/register.mjs tests/replyPerformance.mjs

# backend
bash ./mvnw --batch-mode --no-transfer-progress -Dtest=ChatSubscriptionsTests,AgentStreamDecoderTests,ModularityTests test
bash ./mvnw --batch-mode --no-transfer-progress -DskipTests package
~~~

## 受控性能对照

脚本从 Git 读取优化前 `69c2158` 的真实显示 Hook，用虚拟时钟重放每 100ms 一次、共 10 次的追加快照，并留出 800ms 排空旧队列。Markdown 样本包含标题、强调、列表、表格、代码和连续中文，起始分别为 1000 与 20000 个字符。每个版本测量五次，时间取中位数；计时包含 Markdown 处理、文本节点计算及 React 服务端静态序列化，不包含浏览器布局、绘制或网络。

| 起始字符数 | 版本 | 显示更新次数 | Markdown 与 SSR 累计耗时 | 峰值 span 数 |
| --- | --- | --- | --- | --- |
| 1000 | 优化前 | 84 | 60ms | 111 |
| 1000 | 优化后 | 10 | 4ms | 5 |
| 20000 | 优化前 | 84 | 291ms | 111 |
| 20000 | 优化后 | 10 | 16ms | 5 |

文本渲染对照复现旧版末尾 64 个逐字节点规则与新版片段状态模型；并非真实浏览器树的持续挂载测量。时长受机器与 JIT 状态影响，不能换算为页面帧率；更新次数和节点上限更适合用于检查工作量是否回退。该脚本需要包含 `69c2158` 的 Git 历史，不加入 CI 的常规测试运行。

## 批间连续绘制修正

用户反馈上一轮仍然顿挫。使用真实 `createReplyScheduler` 输入每 100ms 一次、每次增加 15 个字的快照，复现出可见文字仅在 100、200、300ms 等时点整批跳变。上文“84 次降到 10 次”证明工作量减少，不能证明输出节奏连续。

后续将文本可见进度从 React / Markdown 快照中分离：活动文本叶子仅维护两个 span，由独立动画帧追加文字，保持文本节点身份，不在每帧创建 React 状态或 Markdown 树；旧的四片段模型移入测试 fixture，仅用于保留上文历史对照。停止、隐藏、减少动态和完成时卸载绘制器，清理帧任务并直接展示已收内容。

受控时钟下，每 100ms 增加 15 字、共六批的样本保持 **6 次源快照发布**，产生 **42 次实际文字追加**；持续输入期间的绘字间隔为 16ms，最后一次在 804ms 完成。真实文本叶子的 DOM 替身回归验证两个节点稳定复用、批间文字确实增加、逐帧没有 React 状态写入、完成与卸载清理。另覆盖组合字符、权威替换、超过 2048 码元的大快照和最迟收尾；这些均是受控测试，不代表浏览器帧率或真实网络验收。

新增回归入口：

~~~sh
node --experimental-test-module-mocks --import ./tests/register.mjs --test tests/replyPainter.test.mjs tests/replyPaintDom.test.mjs tests/replyStreaming.test.mjs tests/replyHook.test.mjs
~~~

## 待验收

首轮推送 `45d6348` 的后端完整 CI 已通过，Vercel 向该提交回报部署成功，Render 已核对该提交 Live。前端 CI 在原有阅读页 `useReadingNavigation` 的 Ref 参数识别处失败；参数改名 `trackRef` 后定向 ESLint 通过。重跑完整前端检查另发现阅读页四处零值单位和已有动作页缺失的英文 `showResults` 键，一并最小修复后，本地完整 `pnpm check` 通过。工具检查另因推送范围内的旧提交标题失败，采用新增修复提交保留历史；后续核验以最新推送提交为准。

推送后分别核对实际提交的 CI、Vercel 与 Render 状态；Ready / Live 不等于真实业务通过。用户本地体验短回复、长回复、表格 / 代码输出、输入响应、向上阅读及停止后最终内容。跨进程投递仍依赖 200ms 兜底查询，模型自身生成停顿未改变。
