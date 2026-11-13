# AI 流式输出性能验证（2026-11-09）

## 范围与环境

记录首轮批次优化、第二轮绘字修正和本轮 Worker 重构三个阶段；早期数据不代表当前浏览器结论。版本保持
0.3.2，无数据库迁移和协议修改；本轮仅重构前端，显式声明既有传递依赖。当前实现约束见 [AI 接入](../ai.md#流式展示与投递性能2026-11-09)。

本地使用 Node 24.22.1、Java 25.0.5。前两轮未打开浏览器；本轮按用户批准使用真实 Chrome 受控回放，开发构建复用
5173，生产诊断构建使用临时预览服务并主动清理。没有调用真实模型或写入业务数据，最终页面体验仍由用户确认。

## 定向检查

- 前端流式、Hook、任务状态、Agent 交互与 SSE 传输共 22 项通过。覆盖调度频率、重复 / 突发快照、事件边界、终态替换、隐藏 /
  减少动态、中文 / 跨批次表情 / 组合字符、节点上限和正式组件的 Markdown
  安全渲染。保留旧消息引用并检查重复快照不更新数组；消息行、工具卡、输入框的记忆化边界经过代码检查，未使用浏览器 Profiler
  测量实际提交次数。
- 后端 `ChatSubscriptionsTests`、`AgentStreamDecoderTests`、`ModularityTests` 共 11
  项通过。验证提交回调前不唤醒、提交后唤醒、回滚不通知、多订阅 / 用户隔离、通知合并、注册后等待前到达的信号、超时补偿、最小查询间隔及关闭清理。事务通知测试使用真实
  Spring 同步注册和模拟完成回调，不代表真实数据库或线上传输时延验收。
- 修改范围通过 Prettier、ESLint、Stylelint、TypeScript 检查；前端生产构建、后端 `-DskipTests package` 通过。未执行本地全量数据库验收，CI
  结果需对应推送提交核对。

复现入口：

~~~sh
# frontend
node --experimental-test-module-mocks --import ./tests/register.mjs --test tests/replyDocument.test.mjs tests/replyWorker.test.mjs tests/replyStreaming.test.mjs tests/jio.test.mjs tests/agent.test.mjs tests/chatTransport.test.mjs
node --import ./tests/register.mjs tests/replyPerformance.mjs

# backend
bash ./mvnw --batch-mode --no-transfer-progress -Dtest=ChatSubscriptionsTests,AgentStreamDecoderTests,ModularityTests test
bash ./mvnw --batch-mode --no-transfer-progress -DskipTests package
~~~

## 受控性能对照

脚本从 Git 读取优化前 `69c2158` 的真实显示 Hook，用虚拟时钟重放每 100ms 一次、共 10 次的追加快照，并留出 800ms
排空旧队列。Markdown 样本包含标题、强调、列表、表格、代码和连续中文，起始分别为 1000 与 20000 个字符。每个版本测量五次，时间取中位数；计时包含
Markdown 处理、文本节点计算及 React 服务端静态序列化，不包含浏览器布局、绘制或网络。

| 起始字符数 | 版本   | 显示更新次数 | Markdown 与 SSR 累计耗时 | 峰值 span 数 |
|------------|--------|--------------|--------------------------|--------------|
| 1000       | 优化前 | 84           | 60ms                     | 111          |
| 1000       | 优化后 | 10           | 4ms                      | 5            |
| 20000      | 优化前 | 84           | 291ms                    | 111          |
| 20000      | 优化后 | 10           | 16ms                     | 5            |

文本渲染对照复现旧版末尾 64 个逐字节点规则与新版片段状态模型；并非真实浏览器树的持续挂载测量。时长受机器与 JIT
状态影响，不能换算为页面帧率；更新次数和节点上限更适合用于检查工作量是否回退。该脚本需要包含 `69c2158` 的 Git 历史，不加入
CI 的常规测试运行。

## 批间连续绘制修正

用户反馈上一轮仍然顿挫。使用真实 `createReplyScheduler` 输入每 100ms 一次、每次增加 15 个字的快照，复现出可见文字仅在
100、200、300ms 等时点整批跳变。上文“84 次降到 10 次”证明工作量减少，不能证明输出节奏连续。

后续将文本可见进度从 React / Markdown 快照中分离：活动文本叶子仅维护两个 span，由独立动画帧追加文字，保持文本节点身份，不在每帧创建
React 状态或 Markdown 树；旧的四片段模型移入测试 fixture，仅用于保留上文历史对照。停止、隐藏、减少动态和完成时卸载绘制器，清理帧任务并直接展示已收内容。

受控时钟下，每 100ms 增加 15 字、共六批的样本保持 **6 次源快照发布**，产生 **42 次实际文字追加**；持续输入期间的绘字间隔为
16ms，最后一次在 804ms 完成。真实文本叶子的 DOM 替身回归验证两个节点稳定复用、批间文字确实增加、逐帧没有 React
状态写入、完成与卸载清理。另覆盖组合字符、权威替换、超过 2048 码元的大快照和最迟收尾；这些均是受控测试，不代表浏览器帧率或真实网络验收。

新增回归入口：

~~~sh
node --experimental-test-module-mocks --import ./tests/register.mjs --test tests/replyPainter.test.mjs tests/replyDocument.test.mjs tests/replyStreaming.test.mjs tests/replyWorker.test.mjs
~~~

## Worker 重构与真实 Chrome 回放

重构前以真实 `JioChat`、20 条历史消息和每 100ms 一次、共 40 次的 TEXT 快照复现：约 20000 字符结构化 Markdown 在普通 CPU 下最大
React 耗时 88.3ms，11 个主线程长任务，帧间隔 P95 33.5ms；4 倍降速下分别为 381.7ms、40 个长任务和 333.3ms。布局累计耗时明显低于脚本耗时，确认整条
Markdown 树重复处理是主要原因，前文 Node 计数不能替代此结论。

本轮改为消息独立订阅、Worker 全文解析、语义节点差量与单条回复绘字时钟。追加列表项时若只更新平铺的 children
数组，长列表仍会重新协调全部子节点；因此增加不产生 DOM 的 64 项分组。两万字符单段落的 trace 还暴露了 Chrome `appendData`
和整段排版开销，按字素拆分稳定文本节点并限制长文本块的布局后消除。长代码不使用该布局分块，保持原始换行。

开发构建实测如下；每组在字体和初始 Worker 解析完成后预热，包含最后的 COMPLETE 事件及最终全文比对：

| 输入                              | CPU  | 最大 React 耗时 | 帧间隔 P95 | 主线程长任务 | 输入到下一帧 P95 |
|-----------------------------------|------|-----------------|------------|--------------|------------------|
| 1000 字符短文                     | 1 倍 | 3.1ms           | 16.7ms     | 0            | 15.9ms           |
| 20000 字符结构化 Markdown         | 1 倍 | 0.7ms           | 16.7ms     | 0            | 15.1ms           |
| 20000 字符结构化 Markdown         | 4 倍 | 2.8ms           | 16.7ms     | 0            | 13.5ms           |
| 20000 字符单段落                  | 4 倍 | 4.0ms           | 16.8ms     | 0            | 15.9ms           |
| 20000 字符列表，持续新增列表项    | 4 倍 | 8.9ms           | 16.7ms     | 0            | 19.2ms           |
| 20000 字符连续代码块              | 4 倍 | 3.7ms           | 16.8ms     | 0            | 17.2ms           |
| 约 20000 字符单个表格，持续新增行 | 4 倍 | 9.8ms           | 16.7ms     | 0            | 18.6ms           |

另外记录从 Profiler `startTime` 到 `onRender` 回调的完整工作时间窗，以及 `commitTime` 到回调的提交阶段时间窗，避免将
`actualDuration` 误当作纯提交耗时。普通 CPU 两组最大完整工作时间窗分别为 3.3ms、0.8ms；七组最大提交阶段时间窗约
0.2–0.9ms。上述时间窗包含本模块子节点布局 Effect，仍不是整个应用所有后续副作用的耗时。

独立生产诊断构建使用项目 Vite 配置和真实聊天模块，仅将 React DOM 切到生产 profiling 入口以记录提交耗时。七组回放的帧间隔
P95 均为约 16.7–16.8ms、主线程长任务均为 0；结构化长 Markdown 普通 CPU 最大 React 耗时约 0.3ms，4 倍降速约 1.7ms，单段落约
1.1ms，持续增长列表约 3.7ms，代码约 1.2ms、长表格约 4.0ms。普通 CPU 的完整工作时间窗最大 1.3ms，七组提交阶段时间窗不超过约
0.9ms。Worker 产物为 `replyMarkdown.worker-ZnnnZs1N.js`，与正常生产构建一致。它验证生产编译后的同一组件链路，不等于已登录线上页面的真实模型和网络验收。

所有回放最终 DOM 文字与收到的 Markdown 解析全文一致，历史 DOM 保持稳定，未静默进入 Worker 降级。每组有 12 次真实 textarea
输入；输出期间的元素总数主要由既有 Markdown 结构决定，结构化长文约 5402 个元素，单段落约 178 个，增长列表约 3295 个、单个长表格约
8666 个（生产诊断外壳更少）。新增元素没有随绘字帧数逐字增长。每组约 93 次 Profiler 提交（长表格为 95
次）包含独立正文订阅、差量提交、终态和输入，不能当作 Markdown 全树渲染次数。

真实浏览器额外检查：向上阅读时新增消息保持滚动位置；减少动态时展示最新文字；模拟 Worker 异常后流式纯文本可读、完成恢复
Markdown；中断后迟到的 STREAMING 不覆盖最终文字。定向测试另覆盖突发合并、多消息与账号隔离、迟到结果、终态前差量暂存、缺失差量重置、StrictMode
清理重挂载、中文与组合字素、长代码、表格和后置引用。已经完成的历史在 Worker 异常后保留缓存。

复现入口（需要 Node 24、已安装 Google Chrome；`CHROME` 可指定可执行文件）：

~~~sh
# frontend，开发服务须已在 5173；所有 API 都由 fixture 拦截，未知请求直接失败
node tests/replyBrowserPerformance.mjs
# 临时构建、临时预览和 Chrome 进程由脚本清理，不替换用户已有服务
node tests/replyBrowserPerformance.mjs --production
# 只诊断一个样本，附主线程 trace 和 CPU 调用概况
REPLY_PROFILE_CASE=paragraph:4:20000 node tests/replyBrowserPerformance.mjs --trace
~~~

脚本检查 Worker 未降级、最终全文一致、历史 DOM 稳定、普通 CPU 提交不超过 16ms、帧间隔预算及零长任务；30fps 的 33.3ms
目标按实际帧周期并留 0.2ms 计时取整余量。诊断使用受控事件与固定历史，数据受机器负载影响；不测模型停顿、网络首字时间、真实生产账号或所有
Markdown 语义重排场景。旧调度器和片段插件已移至测试 fixture，仅服务历史对照。

最终本地完整 `pnpm check` 通过（212 项前端测试及生产构建）；最后补充的诊断指标另做格式与 ESLint 检查。版本保持
0.3.2，后端代码、HTTP / SSE 和数据库未修改。

## 待验收

首轮推送 `45d6348` 的后端完整 CI 已通过，Vercel 向该提交回报部署成功，Render 已核对该提交 Live。前端 CI 在原有阅读页
`useReadingNavigation` 的 Ref 参数识别处失败；参数改名 `trackRef` 后定向 ESLint 通过。重跑完整前端检查另发现阅读页四处零值单位和已有动作页缺失的英文
`showResults` 键，一并最小修复后，本地完整 `pnpm check` 通过。工具检查另因推送范围内的旧提交标题失败，采用新增修复提交保留历史；后续核验以最新推送提交为准。

推送后分别核对实际提交的 CI、Vercel 与 Render 状态；Ready / Live 不等于真实业务通过。用户本地体验短回复、长回复、表格 /
代码输出、输入响应、向上阅读及停止后最终内容。跨进程投递仍依赖 200ms 兜底查询，模型自身生成停顿未改变。
