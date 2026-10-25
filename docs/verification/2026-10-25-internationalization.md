# 2026-10-25 国际化框架验收

## 代码范围与环境

版本 0.1.2；实现范围与兼容约定见[国际化架构](../internationalization.md)。前端沿用当前 app/pages/shared 目录及视觉基础；已有 Redis 草稿不纳入本次提交。

用户本轮明确采用 GitHub 上传后核对 Vercel、Render 重部署并进行远端验收。验证不创建或修改线上账号，不操作会员、密码或数据库。

## 提交前检查

- Node 24.18.0、pnpm 10.33.0；前端 pnpm check 通过，包括 8 项工程规范测试、7 项国际化测试、类型及生产构建。
- 使用项目级 Java 25.0.4.1；后端打包通过，3 项 InternationalizationTests 与 5 项 ModularityTests 通过。
- 国际化测试使用独立 MVC/Security 上下文和受控 IdentityService；证明本地响应规则，不代表真实数据库账号闭环。
- 完整 PostgreSQL 集成测试交由本次确切提交的 GitHub CI 执行；本记录后续补充远端结果。

## 远端验收

待推送后记录：GitHub 提交与 CI、Vercel Ready 提交、Render Live 提交和版本日志、公开域名页面及同源 API 的双语响应。

## 验证边界

其他页面正文仍是中文，未宣称全站双语完成。线上账号写流程及管理员登录页面不在本次无写入验收中；登录后页头保留后续真实账号验收事项。未触发正式标签及 GitHub Release。
