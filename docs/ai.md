# AI 接入

## 动作库兼容入口（2026-11-02）

当前 AI 功能是连接、模型选择与生成连通性测试，尚无训练计划生成 / 保存 / 历史流程。本次不扩展该业务。`training.api.ExerciseCatalog` 提供分页 candidates、按稳定 UUID 获取 reference、按中英名称 / 翻译 / 别名精确 match；遵循当前用户可见性及请求语言。匹配缺失或存在歧义时返回空，不创建动作，不猜测相似名称。后续计划生成应先提供库内候选并要求返回 ID，保存前按当前用户校验 ID，名称只作展示；未知名称进入可控人工确认流程。动作来源及翻译规则见[动作库](exercises.md#标准开源文本库2026-11-02)。

## 当前能力

本地实现双模式接入基础设施：所有登录用户可选内置服务（BUILTIN）或多套自带密钥配置（BYOK），入口 /account#ai。提供配置管理、默认选择、模型列表及固定内容的非流式生成测试。聊天、健身建议和业务操作仍未实现。

支持 Bearer API key、GET /models、POST /chat/completions。Base URL 是完整接口前缀，不自动补充 /v1；其他原生协议暂不支持。内置服务默认未启用，不影响其他业务。

## 后端配置

| 变量 | 默认值 / 含义 |
| --- | --- |
| AI_ENCRYPTION_KEY | 未设置；独立随机 32 字节的 Base64，用于 AES-256-GCM |
| AI_ALLOW_LOCAL_API | false；设为 true 后允许访问后端所在机器的回环及私有局域网 AI 地址 |
| AI_BUILTIN_ENABLED | false |
| AI_BUILTIN_NAME | 迹内置 AI |
| AI_BUILTIN_BASE_URL | 公网 HTTPS 接口前缀 |
| AI_BUILTIN_API_KEY | 平台密钥 |
| AI_BUILTIN_MODEL | 精确模型 ID |
| AI_LIMIT_FREE_BYOK / AI_LIMIT_FREE_BUILTIN | 普通用户每日次数 |
| AI_LIMIT_MEMBER_BYOK / AI_LIMIT_MEMBER_BUILTIN | 会员每日次数 |
| AI_LIMIT_PREMIUM_BYOK / AI_LIMIT_PREMIUM_BUILTIN | 高级会员每日次数 |
| AI_LIMIT_USER_UUID_BYOK / AI_LIMIT_USER_UUID_BUILTIN | UUID 替换为大写用户 UUID，短横线改下划线；覆盖等级默认值 |
| AI_LIMIT_BUILTIN_GLOBAL | 内置服务所有用户共享的每日次数 |
| app.ai.cleanup.enabled | true；CLI profiles 不运行清理 |

所有次数空值表示不限额，0 禁止，正整数限制；非法值拒绝出站调用。会员等级从当前订阅获取。全部秘密只放后端，不使用 VITE_*，不提交实际 .env。

主密钥独立于登录签名密钥，需要安全备份。当前加密格式版本为 1，未提供在线主密钥轮换工具；替换主密钥前必须完成已有密文的重加密，不能直接替换环境值。缺失主密钥时拒绝凭据保存和解密，仍可显示脱敏元数据。环境变更后按云平台要求创建新部署。

## 接口与数据

前缀 /api/v1/ai，全部要求登录，写操作保留 CSRF。

| 接口 | 用途 |
| --- | --- |
| GET /settings | 脱敏配置、来源、预设及内置状态 |
| POST /connections | 保存配置 |
| PUT /connections/{id} | 修改本人配置 |
| DELETE /connections/{id} | 删除本人配置 |
| PUT /selection | BUILTIN 或 BYOK + connectionId |
| POST /models | 获取已保存来源的模型列表 |
| POST /checks | 固定内容生成测试 |
| GET /usage | 本人当日次数、额度、已知 Token 与重置时间 |

保存配置不调用服务商。密钥留空保留，更换地址须重新提交密钥。地址、模型、密钥变更清除旧测试结果；删除选中配置恢复内置来源，不触发外部请求。已发出的请求不保证能因删除或关闭页面撤销；后续请求无法读取已删除配置。测试结果只在配置快照未变时回写。

V14 新增 ai_connection、ai_selection、ai_daily_usage、ai_daily_budget。用户外键阻止意外删除账号，选择复合外键保证只能引用本人配置；先恢复选择再删连接。来源编码固定 BUILTIN=0、BYOK=1。密钥仅以带独立 nonce 的 AES-GCM 密文保存，附加认证数据绑定用户及配置 UUID。

每天按 Asia/Shanghai 分桶。调用前短事务原子占额：内置服务先锁全局日期，再锁用户；所有个人配置共享同一来源用量。外部 HTTP 不占事务。占额后失败、超时或进程中断仍保留次数，不自动重试；中断可能使成功/失败计数未更新。Token 仅累计上游返回的已知数值，NULL 表示尚未获得，不代表完整账单。不记录模型回复和测试正文，不估算金额。90 天前的记录每小时分批清理，每轮最多 500 行。

## 网络与错误

默认仅允许公网 HTTPS。`AI_ALLOW_LOCAL_API=true` 时额外允许回环和私有局域网地址，HTTP 仅允许这些本地地址；公网 HTTP、链路本地和其他特殊地址仍被拒绝。此开关适用于所有登录用户的 AI 配置，开启后他们可请求后端所在网络的服务，仅在可信环境开启。预检查与实际 HTTP DNS 解析均执行地址校验，拒绝 URL 凭据、查询参数、片段，禁止自动重定向、重试及系统代理，保留 TLS 验证。返回体限制 1 MiB。

本机 Ollama 的自带密钥配置：先在后端环境启用开关并重启后端，然后在账号 AI 页面添加配置，Base URL 填 `http://127.0.0.1:11434/v1`，API Key 填 `ollama`，模型填 `qwen3.5:4b`。`/v1` 必须手动填写；地址相对于后端进程，远程或容器后端的 `127.0.0.1` 不是用户电脑。保存自带密钥还需要配置 `AI_ENCRYPTION_KEY`。

Windows Docker Desktop 后端访问宿主机 Ollama 时，Base URL 使用 `http://host.docker.internal:11434/v1`，并在 `backend/.env.docker.local` 设置 `AI_ALLOW_LOCAL_API=true`。若开关已开启却仍提示仅支持公网 HTTPS，检查是否仍运行不支持该开关的旧镜像，按[Docker 本地启动说明](development.md)重新构建镜像。2026-11-01 已验证更新后的本地容器健康检查为 UP，并从容器取得 Ollama 的 `qwen3.5:4b` 模型列表；配置保存与生成测试由用户在页面验收。

本机排查经验：先确认前端代理的 8080 端口由 Windows 进程还是 Docker 容器监听，再确认运行中的进程已载入新代码及开关。普通本地后端读取 `backend/.env`，Docker 本地后端通过 Compose 读取 `backend/.env.docker.local`；修改后需重新创建容器，步骤见[开发环境](development.md#2-后端)。Docker Desktop 容器如需访问宿主机 Ollama，可检查 `host.docker.internal:11434` 是否可达，并使用 `http://host.docker.internal:11434/v1`；访问能力取决于实际网络配置。

错误沿用 ProblemDetail 和中英文资源；上游认证错误映射为 502 + AI_UPSTREAM_AUTH_FAILED，不作为 Ji 的登录失效。额度耗尽返回 429，未配置返回 503，上游超时返回 504。普通前端请求仍为 8 秒超时，模型获取为 10 秒，连接测试为 125 秒；本地 HTTP 模型的后端生成测试为 120 秒，其他来源仍为 20 秒。

## 验证状态

2026-10-31 本地实现，前端生产构建与 Java 25 后端跳过测试打包通过。新增加密防篡改、地址校验、用户隔离、选择与删除、测试失效、失败计数、并发个人额度及平台预算回归，未在本地执行。提交 024c1db 的 [GitHub CI](https://github.com/DaYZ316/Ji/actions/runs/41175217408) 中，前端完整检查、后端测试与打包、提交文档版本检查全部通过；该提交的 Vercel 部署成功。Render 部署尚未核验，真实服务商调用与页面体验仍待验收。

尚未应用真实数据库迁移、配置线上密钥、执行真实服务商请求或部署。真实验收应使用专用测试密钥，覆盖未配置内置、配置增删改、模型发现、正常生成、无效密钥、超时、额度、跨用户访问，以及两种主题、窄屏和键盘。页面体验由用户验收。上线前备份数据库、核对 Flyway 历史；代码回退不删除新增表，不使用 Flyway clean。

参考：[CC Switch 配置管理](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/en/2-providers/2.1-add.md)、[Spring HTTP 客户端](https://docs.spring.io/spring-framework/reference/integration/rest-clients.html)。
