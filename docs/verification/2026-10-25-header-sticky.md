# 登录前页头吸顶验收

2026-10-25，用户确认滚动页面时页头应始终留在屏幕顶部，替代此前随正文滚走的约定。仅修改登录前共享页头定位；登录后导航、按钮尺寸和动效不变。

## 实现与复现

修改前本地首页页头为 static，滚动 563px 后页头顶部为 -563px，已离开屏幕。共享 publicHeader 改用 `position: sticky; top: 0; z-index: 1`，保留页面底色和文档流占位，不引入滚动监听或额外占位元素。

## 实际检查

- 首页在 1440 / 768 / 390 / 320px 下实际滚动 550 / 379 / 800 / 800px，页头顶部均保持 0，无横向溢出。顶部正文起点分别为 96 / 80 / 72 / 72px，与对应页头高度一致。
- 390px 登录、注册页分别实际滚动 271 / 371px 后页头顶部保持 0。点击开始使用进入 `/login?returnTo=%2Faccount`，再进入注册页仍保留 returnTo；未提交认证表单。
- 前端 typecheck、lint、build 通过；文档链接和 diff 检查通过。
- 截图与运行数据保存在被忽略的 `.taste-skill/header-sticky/` 和 `work/header-sticky-results.json`。

以上为本地滚动与布局检查，不代表真实认证或云端验收。未提交、推送或部署。现行约定见[全站视觉设计](../visual-design.md)，原页头记录保留为[历史验收](2026-10-24-public-header.md)。

## 同日补充：参考站透明背景

用户要求核对参考站页头背景。实际读取 [Lusion](https://lusion.co/) 的 header、header-container、header-right 及其伪元素：顶部和滚动后背景均为 `rgba(0, 0, 0, 0)`，无 backdrop-filter；外层 pointer-events 为 none，控件独立启用交互。截图确认内容直接从页头背后经过，未出现实色条或毛玻璃。

移除本地 publicHeader 的页面底色，改为透明，并让空白区域穿透点击，Logo、按钮和状态文字恢复 pointer-events。吸顶、文档流占位、控件配色与按钮动效不变；上文“保留页面底色”为此次修改前的历史结果。

明暗 × 1440 / 768 / 390 / 320px 共 8 组浏览器检查，顶部及滚动后的背景均为透明、无模糊；吸顶位置保持 0、无横向溢出。实际命中测试确认空白区域落到底层内容、控件中心仍命中按钮；鼠标语言往返切换与主题切换可用。截图复核确认正文可从 Logo 与按钮后经过。

typecheck、lint、build、文档链接及 diff 检查通过。证据为被忽略的 `.taste-skill/header-transparent/` 与 `work/header-transparent-results.json`。未提交、推送或部署。
