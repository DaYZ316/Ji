# 开源动作文本导入与国际化

日期：2026-11-02。基于当前 0.2.6 工作区，未更新版本、未推送、未部署。实现入口见[动作库](../exercises.md)、[国际化](../internationalization.md)和[AI 接入](../ai.md)。

## 代码与实际范围

- Java 25 / Spring Boot / MyBatis-Plus / Flyway / PostgreSQL 既有架构；新增 V15 来源与语言偏好、V16 固定文本导入，旧迁移保持原样。
- training 新增来源 / 翻译批量读取器、集中本地化、数据库分页与双语搜索、管理员翻译维护、稳定 ID 的 ExerciseCatalog 公共契约。identity 增加账号语言偏好接口，统一请求语言和现有错误约定保持兼容。
- React / TypeScript / i18next 既有方案；补齐 account、users、startup 英文，动态标签和日期跟随当前语言。保留语言切换 UI，登录读取账号偏好，切换立即刷新资源并按序保存。动作列表 / 详情清理过期语言请求，后台增加双语内容编辑区。
- 当前没有持久化训练计划、按组训练历史或 AI 计划生成 / 保存业务；本次只实现其可复用动作契约，不宣称这些尚不存在的流程已经验收。

## 来源与授权

主源 [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db)，固定 revision `f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5`。只读核对该提交 README、JSON 和 LICENSE.md：README 声明 Public Domain，LICENSE.md 使用 Unlicense。仓库内保存许可及剔除 images 的静态快照，运行时不访问 GitHub，不下载任何新图片 / GIF / 视频。快照规范 JSON SHA256 为 `2e8133d4500bb9ac509aa6c727d927b7a18040a830480a6d95dfe019446b5e60`。

现有 wger 图文署名和逐文件 CC BY / CC BY-SA 条件保留；不能将新来源许可套用于既有素材。详情额外展示来源许可，同时保留原内容署名。上游许可是本次使用依据，不代表独立确认所有贡献者的权属。

## 导入及迁移统计

以下为固定快照与隔离 PostgreSQL 干净基线实测，未向用户开发数据库或生产库导入：

| 项目 | 数量 |
| --- | ---: |
| 来源记录 / 成功建立来源关联 | 876 |
| 明确映射并复用旧 UUID | 22 |
| 新增确定 UUID 动作 | 854 |
| 无确认映射、保留兼容旧动作 | 683 |
| 全部保留的旧 UUID | 705 |
| 干净基线最终动作数 | 1559 |
| 原数据缺器械、归为 UNKNOWN | 77 |
| 清洗后重复来源 ID | 0 |

[完整迁移报告](../../scripts/exercises/free-exercise-report.json)列出全部映射和未映射旧动作。旧记录如果已被管理员改名，不猜测性覆盖；导入改用确定新 UUID，保留原记录，实际计数可能高于基线，SQL NOTICE 输出实际新增 / 复用 / 重复数。来源唯一约束、事务和 advisory lock 保护重复导入；个人动作、旧关系和非空人工内容不覆盖。

## 翻译覆盖与人工缺口

| 内容 | 当前覆盖 / 缺口 |
| --- | --- |
| 已实现页面 UI 资源 | 所有注册 namespace 中英完整性检查，沿用 i18next |
| 来源英文名称 | 876 / 876 |
| 来源英文步骤 | 871 / 876 |
| 来源中文名称与步骤 | 22 / 876，复用已有对应中文 |
| 缺中文的新动作 | 854，逐字段回退英文 |
| 兼容旧动作中文 | 保留 705 条原内容，准确性仍需专业审校 |
| 兼容旧动作缺英文教学 | 683；显示英文缺省提示，未伪造翻译 |

上游缺步骤的五条为 Iron_Cross、One-Arm_Kettlebell_Swings、Push_Press、Side_Bridge、Side_Jackknife。上游未提供独立 tips / mistakes，英文显示缺省提示。离线中文映射可复用，后台编辑支持后续人工修正；没有每次查询调用 AI 翻译。素材说明 / 署名保留原文，不计入 UI 译文完成率。

## 验证环境与命令

Node 24.22.1、pnpm 10、Java 25.0.5、Docker PostgreSQL 18.6 Testcontainers。默认 Node 14 无法执行当前脚本，验证均切换到 Node 24。

~~~sh
cd frontend
pnpm check
cd ../backend
./mvnw -q verify -Dapp.auth.github.callback-url=https://ji.example.test/api/v1/auth/github/callback -Dapp.auth.google.callback-url=https://ji.example.test/api/v1/auth/oauth/google/callback
cd ..
node scripts/exercises/import-free-exercise-db.mjs --verify
node --test scripts/exercises/import-free-exercise-db.test.mjs scripts/tooling.test.mjs
node scripts/check-docs.mjs
node scripts/version.mjs check
git diff --check
~~~

测试 OAuth 回调仅为隔离本机 loopback 环境，不连接实际 OAuth 上游；未修改应用校验、实际环境文件或密钥。

实际结果：

- 前端 `pnpm check` 通过：格式、ESLint、Stylelint、工程规范、全部前端回归、TypeScript 和 Vite 生产构建。原生测试合计 149 项，无失败 / 跳过；包含离线导入器四项测试。
- Java 25 `./mvnw -q verify` 通过，Surefire XML 汇总 116 项、失败 0、错误 0、跳过 0，包含 PostgreSQL 18.6 真实迁移、HTTP、Modulith 架构检查和生产 schema 测试；完成后端打包。
- 新建基线导入成功，V14 升级和 V16 SQL 重放均通过：来源 876 条，旧 UUID 全部保留，加入测试个人动作后总数 1560，重复导入数量不变，原收藏及管理员中英修订保持。
- 中文 / 英文 / 别名搜索、翻译缺失英文回退、语言偏好 API、管理员双语保存与搜索、AI 稳定引用、未知 / 歧义拒绝回归通过。前端账号水合、本地偏好、序列化保存、en-US 兼容、语言切换及过期请求隔离测试通过；不以这些受控测试代替浏览器体验。
- 固定快照 `--verify` 通过；导入器与仓库工具联合测试 11 项通过（其中导入器四项也纳入前端 check）。文档链接检查 69 份通过，版本一致 0.2.6，`git diff --check` 通过。

首次全量后端检查暴露新增迁移后旧版本断言仍为 14，已改为 16；生产测试同时受本机 OAuth loopback 环境影响，最终使用上方测试专用 HTTPS 回调通过，应用接口未改变。最终结果均使用上述支持版本。

## 未验证与后续人工工作

- 未执行生产 / 用户本地业务库迁移；上线前备份、核对 schema 并通过现有 Flyway 流程应用 V15 / V16。
- 未进行浏览器体验验收、真实 OAuth 或 AI 上游调用；明暗主题、窄屏、语言切换视觉和翻译编辑体验按项目分工由用户本地验收。
- 需人工审校 22 条旧内容对应、854 条新中文名称 / 步骤及 683 条旧英文教学；报告保留 683 条待匹配旧动作，不建议用名称近似批量合并。
- 训练历史尚无实际模型，验证保护全部旧动作 UUID、收藏及个人动作；未来训练计划与 AI 保存应使用 ExerciseCatalog 的稳定 UUID 并拒绝未知 / 歧义匹配。
