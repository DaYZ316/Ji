# 2026-10-25 国际化框架验收

## 代码范围与环境

版本 0.1.2；实现范围与兼容约定见[国际化架构](../internationalization.md)。前端沿用当前 app/pages/shared 目录及视觉基础；已有
Redis 草稿不纳入本次提交。

用户本轮明确采用 GitHub 上传后核对 Vercel、Render 重部署并进行远端验收。验证不创建或修改线上账号，不操作会员、密码或数据库。

## 提交前检查

- Node 24.18.0、pnpm 10.33.0；前端 pnpm check 通过，包括 8 项工程规范测试、7 项国际化测试、类型及生产构建。
- 使用项目级 Java 25.0.4.1；后端打包通过，3 项 InternationalizationTests 与 5 项 ModularityTests 通过。
- 国际化测试使用独立 MVC/Security 上下文和受控 IdentityService；证明本地响应规则，不代表真实数据库账号闭环。
- 本次代码提交的 GitHub CI 已通过完整 Maven verify，包含隔离 PostgreSQL 集成测试；前端与工具检查同样通过。

## 远端验收

以下为用户调整验收分工前已经完成的检查，均针对代码提交 `c379cd4bf9805452919ed51e8b067707fa1327b6`。

| 项目       | 结果与证据                                                                                                                                                                                                           |
|------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| GitHub     | 已推送 main；[CI 40191954362](https://github.com/DaYZ316/Ji/actions/runs/40191954362) 的工具、前端、后端三项全部成功                                                                                                 |
| Vercel     | [部署 8sdEapPVKR838ZWUeWy8nVwfSAzt](https://vercel.com/da-yz/frontend/8sdEapPVKR838ZWUeWy8nVwfSAzt) 为 Ready，Production 指向 c379cd4                                                                                |
| Render     | [部署 dep-dbev3c95efls73bdgjf0](https://dashboard.render.com/web/srv-dbdcfunb9u1s7397c9eg/deploys/dep-dbev3c95efls73bdgjf0) 为 Auto-Deploy、Live，Source 为 c379cd4，耗时 3m48s；日志显示 0.1.2，20:14:14 GMT+8 上线 |
| 数据库迁移 | Render 日志显示现有 ji schema 版本 2，无需新迁移                                                                                                                                                                     |
| 页面       | [公开站点](https://frontend-rho-hazel-40.vercel.app/) 的 404 在中英 × 深浅主题 × 320/768/1440 宽度共 12 组检查中无横向溢出；语言刷新、跨路由、Enter/Space 和表单输入保留通过                                         |
| 同源接口   | 7 组语言协商、两种语言下的 CSRF、字段校验、无凭据刷新和无效 JSON 共 15 组预期拒绝响应通过；状态、code、fields 与 Content-Language 符合约定                                                                           |
| 健康       | 同源 health、liveness 均为 200/UP                                                                                                                                                                                    |
| 错误保留   | 随机测试用户名的两次预期失败登录：中文错误在切换英文后仍标记 zh-CN，下一次请求返回英文并标记 en；未注册账号或执行密码、会员修改                                                                                      |

本轮随后，用户明确后续部署完成后由其自行验收，有问题再反馈。收到指令后停止进一步功能验收，只完成文档收尾；正式用户验收状态仍为待反馈。

## 验证边界

其他页面正文仍是中文，未宣称全站双语完成。

既有 Chrome 会话在本次前后端滚动部署期间及之后仍显示 `REFRESH_SUPERSEDED` /
登录恢复失败；独立匿名浏览器会话没有该错误，预期失败登录可正常返回本地化业务错误。该既有会话恢复问题未在本轮扩展修复，不能据本轮结果宣称真实用户登录恢复已验收。

线上账号写流程及管理员登录页面不在本次无写入验收中；登录后页头保留后续真实账号验收事项。未触发正式标签及 GitHub Release。
