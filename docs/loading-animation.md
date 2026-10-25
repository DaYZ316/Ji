# 全局加载动画：律动轨迹

2026-10-25 用户确认：统一现有运行时加载，采用独立轨迹符号，具有运动感和律动；不增加 React 就绪前的启动动画。本地检查及边界见[加载动画验收](verification/2026-10-25-loading-animation.md)。

## 调研与设计依据

| 参考 | 观察与本项目取舍 |
| --- | --- |
| [Breathwrk](https://60fps.design/shots/breathwrk-loading-animation) | 资料展示四条绿色图形的连续变形与文案交叉过渡；借鉴柔和的循环节奏，不照搬形状。 |
| [GO Club](https://60fps.design/shots/go-club-pulse-loading-animation) | 资料展示生成中的脉冲图标及完成后的内容揭示；借鉴有节奏的收放，完成时立即交还内容。 |
| [Whistle](https://60fps.design/shots/whistle-text-fade-pulse-animation) | 资料展示按钮内的加载反馈；采用原位反馈，但保留原始按钮文字以避免宽度跳动。 |
| [Fluent Spinner](https://fluent2.microsoft.design/components/web/react/core/spinner/usage) | 等待限定在相关区域，说明具体正在执行的任务，其余区域保持可操作。 |
| [Geist Spinner](https://vercel.com/geist/spinner) | 单次操作使用紧凑图标、准确忙碌状态、减少动态偏好和不重复的状态说明。 |

前三项是第三方录屏资料及其描述，不代表已测量原应用的精确动效参数。以下尺寸、时间与造型是“迹”的原创设计值。使用现有品牌色和原生 SVG/CSS，不下载或复制参考产品素材，也不添加动画运行库。

## 造型与节奏

- 32×32 viewBox，圆心 (16,16)，轨迹半径 10，240°圆弧，线宽 2.8，圆角端点；前端连接半径 2.4 的圆点。
- 圆弧继承文字色，品牌模式圆点使用 `--primary`；按钮模式整体继承文字色。颜色均来自现有主题变量。
- 一圈 1600ms、顺时针，关键帧 `0%/0° → 25%/45° → 65%/270° → 100%/360°`，各段 ease-in-out，形成蓄力、加速、收稳的循环。
- md / lg 同步执行 `1 → 1.04 → 1` 的 1600ms 收放；sm 仅旋转，保持行内和按钮稳定。
- sm / md / lg 分别为 16 / 32 / 56px 的布局尺寸。缩放只作用于内部图形，不改变占位。
- 文字立即出现；图形延迟 200ms，再以 120ms 淡入。请求结束由现有状态立即卸载，不强制最低展示时间，不追加完成动画。
- 减少动态时取消全部动画，显示完整静态图形；基础样式本身可见，不依赖动画才能显现。

动效参数只维护在 LoadingIndicator 的 CSS Module；本说明记录设计约定，不新增全站动效 Token。

## 直接使用

组件位于 `frontend/src/shared/ui`，遵循现有依赖方向及相邻 CSS Module 约定。

```tsx
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'

// 装饰性图标：父级已有状态文字与语义时使用。
<LoadingIndicator size="sm" tone="inherit" />

// 局部或页面等待：label 从现有国际化资源取得。
<LoadingState label={t(($) => $.loading.membership)} />
<LoadingState size="lg" layout="block" label={t(($) => $.session.waiting)} />

// 按钮始终保留原始文字；只在请求执行时设 busy。
<LoadingButton
  busy={busy}
  busyLabel={t(($) => $.loading.submitting)}
  type="submit"
>
  {t(($) => $.actions.login)}
</LoadingButton>
```

| 接口 | 参数与默认值 |
| --- | --- |
| LoadingIndicator | `size?: 'sm' \| 'md' \| 'lg'`，默认 md；`tone?: 'brand' \| 'inherit'`，默认 brand；整体为装饰性内容。 |
| LoadingState | 必填 `label: string`；`layout?: 'inline' \| 'block'`，默认 inline；`size` 默认 md；自身提供单一 `role="status"` 与当前语言。 |
| LoadingButton | 原生 button 属性加必填 `busy: boolean`、`busyLabel: string`；忙碌时禁用并设 aria-busy；保留固定图标槽和原文字，独立礼貌播报进行中的说明。 |

LoadingButton 的图标槽在空闲时也占位，避免中英文或慢请求导致按钮跳宽。忙碌时保留主/次按钮的可读配色，仍使用原生 disabled 防止重复提交。不要把 LoadingState 放进另一个 live region，或在同一按钮旁再添加第二个播报。

## 已接入与边界

- 受保护页面恢复登录：主内容区显示 lg；Shell 的 `sessionLoadingInContent` 隐藏页头重复的恢复加载提示。首页同样在主体账号区域承接恢复状态。
- 登录/注册页的恢复登录：页头 sm；提交按钮仅对应真实提交状态，保留原始文字。恢复中仍禁止提交。
- 账号和会员资料读取、管理员权限检查、用户列表读取：使用现有状态分支和共享 LoadingState；失败、空数据、权限与重试逻辑保持原有语义。
- 首页账号、会员读取：各自的独立请求在对应区域显示动画。页头账号文字不重复播报同一用户读取。
- 首页服务连接：按钮承担动画及连接中的播报，旁边状态摘要在等待期间保持静态文字；完成/失败后恢复原有状态播报。
- 改密与退出：以 `password | logout | null` 区分当前操作，两个按钮互斥禁用，只有实际操作的按钮旋转。失败后恢复可操作状态。
- 加载与相关按钮文字已接入 common 中英文资源，容器标明实际语言；其他尚未国际化的业务正文仍按原边界保留中文。

不增加全局遮罩、请求计数器、网络拦截器、虚假进度、后端接口或业务功能；保留单次请求超时、CSRF、刷新、认证及权限规则。

### 可选冷启动等待

2026-10-26 用户确认：冷启动等待通过独立部署变量启用，默认关闭。开关、重试窗口和停止条件统一维护在[开发环境](development.md)，检查结果见[唤醒体验验收](verification/2026-10-26-service-wake.md)。

启用时，首页、页头与受保护页面共用连接阶段和慢连接提示，沿用上述轨迹组件及现有布局。先显示“正在连接服务…”，超过 8 秒显示“首次连接可能需要约一分钟，请稍候”；就绪后显示原有恢复登录提示。首页正文仍可浏览，登录表单恢复期间禁用；不增加全站等待页，也不把网络异常认定为实例休眠。连接、提示与失败文案提供中英资源，切换语言不重新发起请求。

## 本地预览

在已有前端开发服务打开 `/__loading-preview`。页面可开始/结束演示、切换主题与语言、启用静态预览，展示三种尺寸和按钮。系统减少动态偏好同样生效。

路由与动态导入仅在 `import.meta.env.DEV` 中注册；生产构建不包含预览路由和页面模块。预览仍使用项目 Shell，应用本身可能执行正常的恢复登录请求；预览按钮只操作本地演示状态，不提交业务数据。
