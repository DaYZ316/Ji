# 黑白 Logo 轮廓统一验收

2026-10-25，用户指出白色 Logo 与黑色 Logo 轮廓不一致，要求以黑色版修正白色版。

## 修改

原先两个 SVG 从各自原图提取，主体和橙点路径均不同。以现有 ji-logo-light.svg 为标准，复制完整主体和橙点轮廓生成 ji-logo-dark.svg，仅将主体填色由 #191C20 改为 #F7F8FA。黑色标准文件保持原样，原始 PNG 留作历史来源。

同步 favicon.svg 的深色分支，使其与浅色分支共享完全相同的轮廓。Brand 的页面图片、preferences 的动态 favicon、index.html 的默认 favicon 均使用 v=6 缓存版本，避免继续使用旧图。其他图标、主题切换逻辑与布局不变。

## 检查

- XML 属性校验通过：黑白 SVG 根属性、viewBox、两个 path 的 d / fill-rule 完全相同；唯一配色差异为主体，橙点均为 #FF683B。favicon 两个主题分支的路径也与黑色标准逐项一致。
- 明暗 × 1440 / 390px 共 4 组实际浏览器检查：图片加载完成，使用对应 v=6 SVG；同宽度下 Logo 的位置、尺寸一致，均显示完整轮廓。已复核黑白截图。
- 页面始终只声明一个 rel=icon，与有效主题对应；切换和刷新后均使用 v=6。此处核对资源与 DOM 声明，未单独截取浏览器原生标签栏。
- 前端 typecheck、lint、build、文档链接及 diff 检查通过；黑色 SVG 无差异。

证据为被忽略的 `.taste-skill/logo-contour/` 与 `work/logo-contour-results.json`。本轮未提交、推送或部署。当前规范见[品牌规范](../brand.md)；旧记录中的“两套轮廓分别保留”以本轮要求为准。
