# 登录前入口按钮字重验收

2026-10-25，按用户要求加粗「开始使用 / Let's Start」按钮文字。

通过 agent-reach 网页读取并以浏览器核对 [Lusion](https://lusion.co/) 实际计算样式：页头 LET'S TALK 按钮及内部容器均为 Aeonik、font-weight 500，当前参考窗口字号 16.8px、行高 19.32px。本站原为 MiSans / Manrope 500；保留字体，按钮单独使用现有 weight-semibold（600）增加视觉份量，不将不同字体的相同字重视为相同视觉效果。

## 实际检查

- 浏览器确认按钮与文字均计算为 600。390px 下中文按钮宽 119.34375px、高 44.796875px，与修改前相同；英文按钮宽 145.90625px。
- 中英 × 明暗 × 1440 / 768 / 390 / 320px 共 16 组布局通过，无重叠或横向溢出。
- 英文按钮可见键盘焦点时文字右移 21px、左箭头归零、圆点缩放为零，截图中标签完整；登录地址仍为 `/login?returnTo=%2Faccount`，本轮不涉及真实认证验收。
- 前端 typecheck、lint、build、文档链接及 diff 检查通过。

本地证据为被忽略的 `.taste-skill/button-weight/` 与 `work/header-button-weight.json`。当前参数统一维护在[全站视觉设计](../visual-design.md)。未提交、推送或部署。

## 同日补充：英文单独使用 700

用户反馈英文加粗不明显。先核对用户当前 Chrome 页面，英文按钮已计算为 600；再读取本地 WOFF2 的 fvar 表，确认 Manrope 原始 wght 范围为 200～800，而字体声明仅开放 400～600。因此本轮将声明扩展至 400～700，英文按钮单独使用 700，中文保持 600；沿用原始字体文件，不启用合成粗体。

用户当前页面已确认英文计算为 700；中英 × 明暗 × 1440 / 768 / 390 / 320px 共 16 组复核，无重叠或横向溢出，中文计算为 600、英文为 700。截图与布局证据在被忽略的 `.taste-skill/english-weight-fix/` 和 `work/english-weight-fix-layouts.json`。前端 typecheck、lint、build、文档链接及 diff 检查通过。未提交、推送或部署。
