<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/public/brand/ji-logo-dark.svg" />
    <img src="./frontend/public/brand/ji-logo-light.svg" alt="迹" width="92" />
  </picture>

  <h1>迹</h1>
  <p><strong>让每一次进步，都有迹可循</strong></p>
  <p>面向个人力量训练者的训练排期、逐组记录、饮食换算与 AI 辅助应用</p>

  <p>
    <a href="https://github.com/DaYZ316/Ji/releases/latest">
      <img src="https://img.shields.io/github/v/release/DaYZ316/Ji?style=flat-square&label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC&color=F74E18" alt="最新版本" />
    </a>
    <a href="https://github.com/DaYZ316/Ji/releases">
      <img src="https://img.shields.io/github/downloads/DaYZ316/Ji/total?style=flat-square&label=%E7%B4%AF%E8%AE%A1%E4%B8%8B%E8%BD%BD&color=191C20" alt="累计下载" />
    </a>
    <img src="https://img.shields.io/badge/%E5%B9%B3%E5%8F%B0-Web%20%C2%B7%20Android%207.0%2B-191C20?style=flat-square" alt="支持平台" />
    <img src="https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87%20%C2%B7%20English-191C20?style=flat-square" alt="支持语言" />
  </p>

  <p>
    <a href="https://frontend-rho-hazel-40.vercel.app"><strong>打开网页版</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/DaYZ316/Ji/releases/latest"><strong>下载 Android 客户端</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/DaYZ316/Ji/releases"><strong>版本更新记录</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/DaYZ316/Ji/issues"><strong>反馈与建议</strong></a>
  </p>
</div>

---

## 核心亮点速览

| 876 条 | 4–8 周 | 3 档 | 28 天 |
| :---: | :---: | :---: | :---: |
| 动作库（873 条双帧演示） | 周期排课与自动减载 | 中餐油量快捷换算 | 体重趋势与自适应 TDEE |

版本号见 [VERSION](VERSION)，逐版变更见 [CHANGELOG](CHANGELOG.md)。实现进度与验收状态集中在[验收索引](docs/verification/README.md)。

---

## 产品能力

### 训练排期与逐组执行
- 支持**单次模板**（每人最多 10 份、每份最多 50 项动作、每项 1–30 组）、**7 日循环周课表**与**4–8 周训练小周期**，内置自动减载周，生效时不改动原有计划模板。
- 训练中清晰区分**热身 / 正式 / 递减 / 力竭**组属性，支持 **RPE 半档标记**与单手快捷调重。
- 健身房信号不佳或弱网状态下照常逐组记录与计时（本地命令队列），恢复网络后自动同步。
- 器械被占用时支持**原地平替**同靶肌群动作；结束训练后自动生成 **PR 与 e1RM 成长战报**。已结束训练（`COMPLETED` / `ENDED_EARLY`）支持原地修正备注与已完成组数据并自动重算指标，`ABANDONED` 保持只读。

### Android 原生后台休息提醒
- 锁屏或切去回消息时，组间休息依然能**准时响铃与震动**提醒下一组开始。
- 内置 **3-2-1 倒数**与多种提示音色，可按训练环境自由搭配提醒节奏与循环时长。
- 连接有线或蓝牙耳机时自动切换为**耳机独占播放**，避免在安静场所或健身房尴尬外放。
- 提醒响起时，按**音量键、电源键锁屏、耳机媒体键**或点击通知即可一键停铃。

### 876 条双帧演示动作库
- 876 条固定来源开源动作，中文名称及已有原文对应的中文分步要点，873 条配有**起始位 + 顶点位双帧图示**。
- 覆盖**负重、自重、辅助、时长、距离**五类记录口径，贴合不同动作形态。
- 支持按目标肌群、器械快速筛选与收藏；官方动作与个人动作物理分库，可复制官方动作改写并追溯来源，也可自由创建个人专属动作。

### 饮食管理与进步中枢
- 根据当日实际训练负荷**动态叠加热量与碳水加成**，练得多吃得更有据可依。
- 针对中餐堂食习惯提供**少油 / 正常 / 重油三档油量快捷换算**，常用餐食可存为模板一键复用。
- 结合每日体重 **EMA 平滑趋势**过滤短期水分波动，基于有效记餐门槛（10 天起步、28 天窗口）反推**自适应 TDEE**，每周一自动生成校准建议。

### 小迹 AI 助手
- 支持**拍照或一句话记餐**，拆解食材与份量供你核对后后台异步入账；照片仅用于当次识别，**不留存原图**。
- 结合你的目标与器材条件，一键生成单次 / 整周 / **4–8 周训练周期草案**，保存前可自由调整。
- 训练中遇力竭或偏离目标时，提供简洁的**组间动态调重**建议；练完自动附带克制的课后短评复盘。
- 长期记忆你的器材环境、作息频率与动作禁忌，**所有记忆透明可见**，支持随时编辑或删除；接入规则见 [AI 接入](docs/ai.md)。

### 账号、管理与会员
- 支持注册、登录、会话续期 / 撤销、GitHub / Google OAuth、账号绑定、个人与身体档案、**一键导出完整 JSON 数据备份**及普通账号自助永久注销。
- 提供 **Free / Go / Plus / Direct** 四档权益、FEFO 双池积分限额与兑换码生成 / 核销 / 作废（在线支付尚未开放）；管理员支持用户管理、官方动作与 AI 渠道管理及只读迁移浏览。
- 全模块支持**浅色 / 深色双主题**与**简体中文 / English 双语切换**。

---

## 获取与安装

### 网页版（桌面 / iOS / 移动浏览器）
无需安装，直接打开 [**迹 · 网页版**](https://frontend-rho-hazel-40.vercel.app) 即可使用，账号与训练数据多端实时同步。

### Android 客户端（Android 7.0+）
1. 前往 [**Releases 最新版本**](https://github.com/DaYZ316/Ji/releases/latest)，下载 `ji-android-<版本>-webview.apk`。
2. 点击安装包按系统提示完成安装（首次安装需在系统设置中允许当前应用安装未知来源应用）。
3. 安装后无需再手动找包：App 启动时会自动静默检查新版本，下载时**自动校验官方安装包完整性**并支持应用内一键覆盖升级；也可随时前往 **设置 → 外观与语言 → 应用版本** 手动检查更新。

> [!TIP]
> 每人同时只能进行一次训练。断网时训练进行页本地计时与命令队列继续，联网后重放同步；未开启训练、计划编辑与跨端历史仍需在线，完整跨端离线同步与在线收单尚未实现。Android 应用使用 WebView 壳加载网页并桥接组间休息系统通知与自动更新，不维护独立原生客户端。

---

## 常见问题

<details>
<summary><strong>迹和普通健身课程 App 有什么不同？</strong></summary>

迹不卖成品视频课，也不做社区打卡或排行榜。它面向自己安排训练或从纸笔笔记迁移过来的训练者，把计划排期、组间计时、负荷递增、饮食换算与代谢反馈连成一条清晰可追溯的记录链。
</details>

<details>
<summary><strong>健身房信号不好或断网时还能记录训练吗？</strong></summary>

可以。训练进行中即使信号不佳，记录每组重量、次数和组间休息倒计时依然流畅响应，恢复网络后会自动同步。浏览动作库、制定计划与查看历史需要联网。
</details>

<details>
<summary><strong>拍照记餐会保存我的照片吗？</strong></summary>

不会。上传的餐盘照片仅用于当次食材识别与热量估算，识别完成后不会留存原图。
</details>

<details>
<summary><strong>之前装过体验版（<code>.dev</code>），换正式版会丢数据吗？</strong></summary>

不会。所有训练计划、历史记录、饮食与个人档案均保存在你的云端账号中。体验版与正式版可共存安装；切换至正式版后，后续所有正式版本均可直接在应用内无缝覆盖升级。
</details>

<details>
<summary><strong>如何手动核对下载的安装包是否为官方原版？</strong></summary>

每个正式 Release 的说明末尾均附有 **SHA-256 校验值**（以及同目录的 `release-manifest.json`）。使用应用内自动更新时会自动完成校验；如果是手动下载，可比对文件的 SHA-256 摘要是否完全一致。
</details>

---

## 反馈与说明

使用过程中如遇问题或有功能建议，欢迎前往 [**Issues**](https://github.com/DaYZ316/Ji/issues) 提交反馈。反馈时建议附上：

- 设备型号与系统版本（如 Android 版本 / 浏览器）
- 复现步骤或出现问题的页面
- 方便的话附上相关截图

---

## 面向开发者

### 技术与结构

| 层   | 技术栈                                                              |
|------|---------------------------------------------------------------------|
| 前端 | React 19、TypeScript、Vite、React Router、CSS Modules               |
| 后端 | Java 25、Spring Boot 4.1.2、Spring Security、MyBatis-Plus、Spring Modulith |
| 数据 | PostgreSQL（Flyway 管理迁移）；个人资料可选 Redis 缓存              |

```text
Ji/
├── frontend/                 # 网页、共享控件与业务页面
├── backend/                  # 模块化单体
│   └── src/main/java/io/github/dayz316/ji/
│       ├── identity/         # 账号、认证、资料与会话
│       ├── membership/       # 订阅与资格判断
│       ├── administration/   # 管理员跨模块操作
│       ├── training/         # 动作库、计划、周课表、逐组执行与历史
│       ├── nutrition/        # 饮食目标、餐食、常吃、体重与自适应 TDEE
│       ├── ai/               # AI 连接、积分限额、规划与练后报告
│       └── shared/           # 共享配置与基础能力
├── android/                  # WebView 壳应用（后台休息提醒与自动更新）
├── infra/                    # PostgreSQL、Redis Compose
├── scripts/                  # 版本、文档、发布与工具检查
└── docs/                     # 产品、开发与验证记录
```

部署使用 Vercel 网页、Render 后端和 Supabase PostgreSQL；前端通过同源 API 访问后端，不直接访问数据库。推送 `main` 按现有配置自动部署，CI 或平台 Ready / Live 不代表业务验收通过。

### 本地开发

准备 Java 25、Node.js 24（至少 24.12）、pnpm 10.33.0；运行集成测试时需要 Docker。以下命令适用于 macOS / Linux，Windows 使用 PowerShell 的对应复制命令和 `.\mvnw.cmd`。

1. 参考 [backend/.env.example](backend/.env.example) 准备不入库的 `backend/.env`，按[开发环境](docs/development.md)配置数据库和认证参数。连接实际数据库前核对目标与迁移；升级前备份，不能将旧版后端直接回退运行在新结构上。
2. 在 `backend` 目录运行 `bash ./mvnw spring-boot:run`，启动会应用 Flyway 迁移。
3. 在 `frontend` 目录运行 `pnpm install --frozen-lockfile`，再运行 `pnpm dev`。默认代理目标及 `dev:local` / `dev:cloud` 的区别见开发文档；不要仅凭前端源码判断后端已有新接口。

| 入口         | 地址                                        |
|--------------|---------------------------------------------|
| 网页         | http://127.0.0.1:5173/                      |
| 训练         | http://127.0.0.1:5173/training              |
| 后端健康检查 | http://127.0.0.1:8080/actuator/health       |
| 开发接口文档 | http://127.0.0.1:8080/swagger-ui/index.html |

系统没有预置账号或管理员密码。管理员初始化、OAuth 和缓存配置见[账号与会员](docs/account-membership.md)及开发文档；实际 `.env`、密钥和数据库数据不得提交。

### 检查

```sh
# 根目录：文档与版本
node scripts/check-docs.mjs
node scripts/version.mjs check

# 前端：格式、代码规范、受控回归及生产构建
(cd frontend && pnpm check)

# 后端：测试、模块边界与打包；需要独立 Docker 测试容器
(cd backend && bash ./mvnw verify)
```

训练后端回归使用独立 PostgreSQL 容器，不连接开发数据卷；前端受控回归不替代浏览器体验。完整分工与检查范围见[测试说明](docs/testing.md)。

### 文档导航

- [训练模块](docs/training.md)：容量、执行、计时、恢复与历史。
- [饮食模块](docs/nutrition.md)：目标、记餐、油量换算与自适应 TDEE。
- [动作库](docs/exercises.md)：来源、许可、官方 / 个人分库及复制追溯。
- [开发环境](docs/development.md)与[数据库迁移](backend/src/main/resources/db/migration/README.md)：启动、配置、Android 壳、备份与升级。
- [产品说明](docs/product.md)、[路线图](docs/roadmap.md)与[架构](docs/architecture.md)：当前范围与模块边界。
- [Git 协作](docs/git-workflow.md)、[版本管理](docs/versioning.md)与 [AGENTS.md](AGENTS.md)：协作入口和交付要求。
