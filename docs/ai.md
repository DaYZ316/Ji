# AI 接入

## 当前能力

本地实现双模式接入基础设施：所有登录用户可选内置服务（BUILTIN）或多套自带密钥配置（BYOK），入口 /account#ai。提供配置管理、默认选择、模型列表及固定内容的非流式生成测试。聊天、健身建议和业务操作仍未实现。

支持 Bearer API key、GET /models、POST /chat/completions。Base URL 是完整接口前缀，不自动补充 /v1；其他原生协议暂不支持。内置服务默认未启用，不影响其他业务。

## 后端配置

| 变量 | 默认值 / 含义 |
| --- | --- |
| AI_ENCRYPTION_KEY | 未设置；独立随机 32 字节的 Base64，用于 AES-256-GCM |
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

用户自定义来源仅允许公网 HTTPS；`dev` 且不同时启用 `prod` 时，内置来源可使用固定地址 `http://127.0.0.1:11434/v1` 连接同机 Ollama，其他本地地址仍被拒绝。Ollama 作为内置来源可在 `backend/.env` 配置 `AI_BUILTIN_ENABLED=true`、`AI_BUILTIN_NAME=Ollama Qwen3.5 4B`、`AI_BUILTIN_BASE_URL=http://127.0.0.1:11434/v1`、`AI_BUILTIN_API_KEY=ollama`（占位）和 `AI_BUILTIN_MODEL=qwen3.5:4b`，后端与 Ollama 必须在同一网络命名空间，修改后重启后端。内置服务使用本地模型时测试超时为 120 秒，首次加载可能较慢。拒绝 URL 凭据、查询参数、片段及特殊地址。预检查与实际 HTTP DNS 解析均校验公网地址，禁止自动重定向、重试及系统代理，保留 TLS 验证。返回体限制 1 MiB。

错误沿用 ProblemDetail 和中英文资源；上游认证错误映射为 502 + AI_UPSTREAM_AUTH_FAILED，不作为 Ji 的登录失效。额度耗尽返回 429，未配置返回 503，上游超时返回 504。普通前端请求仍为 8 秒超时，模型获取和测试局部延长到 10 秒和 25 秒。

## 验证状态

2026-10-31 本地实现，前端生产构建与 Java 25 后端跳过测试打包通过。新增加密防篡改、地址校验、用户隔离、选择与删除、测试失效、失败计数、并发个人额度及平台预算回归，未在本地执行。提交 024c1db 的 [GitHub CI](https://github.com/DaYZ316/Ji/actions/runs/41175217408) 中，前端完整检查、后端测试与打包、提交文档版本检查全部通过；该提交的 Vercel 部署成功。Render 部署尚未核验，真实服务商调用与页面体验仍待验收。

尚未应用真实数据库迁移、配置线上密钥、执行真实服务商请求或部署。真实验收应使用专用测试密钥，覆盖未配置内置、配置增删改、模型发现、正常生成、无效密钥、超时、额度、跨用户访问，以及两种主题、窄屏和键盘。页面体验由用户验收。上线前备份数据库、核对 Flyway 历史；代码回退不删除新增表，不使用 Flyway clean。

参考：[CC Switch 配置管理](https://github.com/farion1231/cc-switch/blob/main/docs/user-manual/en/2-providers/2.1-add.md)、[Spring HTTP 客户端](https://docs.spring.io/spring-framework/reference/integration/rest-clients.html)。

2026-10-31 本机 Ollama 已发现 `qwen3.5:4b`，兼容接口的固定生成请求已直接验证；Ji 登录后的模型发现和连接测试仍须重启后端并验收。
