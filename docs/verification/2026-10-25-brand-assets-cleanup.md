# 品牌图片清理验收

2026-10-25，按用户要求整理 Logo 图片，删除无用资源。

## 引用核对与范围

检查前端组件、HTML、Manifest、样式、脚本和文档。Brand 与动态 favicon 均使用黑白 SVG；原始 ji-logo-light.png / ji-logo-dark.png 无运行时引用。白色原始 PNG 仍为统一轮廓前的来源图，继续发布会与当前标准混淆。

删除 frontend/public/brand 下这两张原始 PNG，共 2,642,279 字节（约 2.6 MB）。保留已统一轮廓的两张 SVG、分享图、SVG 默认 favicon、ICO 兼容入口、Apple 图标及两个 Manifest 图标；各用途在[品牌规范](../brand.md)集中登记。保留既有访问地址；本轮不修改运行时代码。

## 验证

- 逐项检查当前 HTML、Manifest、Brand 和主题 favicon 的本地资源均存在；没有引用已删 PNG 的运行时代码。
- 黑白 SVG 的 viewBox 和完整路径仍一致，仅主体填色不同。
- 前端 build 通过；构建产物包含全部在用图片，已删两张 PNG 未进入产物。
- 文档链接及 diff 检查通过。此前验收记录中的“原始 PNG 保留”属于历史状态，当前清单以品牌规范为准。

本轮仅删除上述两个已跟踪图片并整理文档，保留工作区其他改动；未提交、推送或部署。
