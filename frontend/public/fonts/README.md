# 字体来源与许可

本应用使用 MiSans 与 Manrope。字体文件随迹应用发布，不作为独立字体包分发。

- MiSans：小米官方字体服务提供的简体中文 WOFF2 原始切片，400、500、600 字重各 50 片，共 150 片。保留官方 unicode-range；仅调整
  CSS 为本地地址，未修改字体轮廓或重制切片。
- MiSans CSS 来源：https://font.sec.miui.com/font/css?family=MiSans:400,500,600:Chinese_Simplify&display=swap
  。字体二进制来源为其声明的 cdn-file.hyperos.mi.com 官方地址。
- 手机底栏中文使用 900 字重，2026-11-18 从[小米官方字体 CSS](https://font.sec.miui.com/font/css?family=MiSans:900:Chinese_Simplify&display=swap) 取得覆盖「主页、训练、动作库」的两片原始 WOFF2，只在底栏声明这七个字的 `unicode-range`。
- MiSans 官方介绍：https://hyperos.mi.com/font/zh/ 。原始许可 PDF
  来源：https://hyperos.mi.com/font-download/MiSans字体知识产权许可协议.pdf ，本地保存在 MiSans-License.pdf。
- Manrope：Google Fonts CSS 提供的 Latin 可变 WOFF2，原始文件 wght 轴为 200～800，应用声明使用 400～700（2026-10-25 为英文入口按钮增加
  700）；取得时 CSS 来源：https://fonts.googleapis.com/css2?family=Manrope:wght@400..600&display=swap
  。文件来源：https://fonts.gstatic.com/s/manrope/v20/xn7gYHE41ni1AdIRggexSg.woff2 。保留原始字体，不修改字体轮廓。
- Manrope 使用 SIL Open Font License 1.1，完整版权及许可在
  Manrope-OFL.txt，来源：https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/OFL.txt 。

取得日期：2026-10-24。许可文件及说明保留在本目录。字体加载采用 swap，不预加载中文切片。
