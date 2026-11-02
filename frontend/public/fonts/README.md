# 字体来源与许可

本应用使用 MiSans、Manrope、马善政毛笔体与 Caveat。字体文件随迹应用发布，不作为独立字体包分发。

- MiSans：小米官方字体服务提供的简体中文 WOFF2 原始切片，400、500、600 字重各 50 片，共 150 片。保留官方 unicode-range；仅调整 CSS 为本地地址，未修改字体轮廓或重制切片。
- MiSans CSS 来源：https://font.sec.miui.com/font/css?family=MiSans:400,500,600:Chinese_Simplify&display=swap 。字体二进制来源为其声明的 cdn-file.hyperos.mi.com 官方地址。
- MiSans 官方介绍：https://hyperos.mi.com/font/zh/ 。原始许可 PDF 来源：https://hyperos.mi.com/font-download/MiSans字体知识产权许可协议.pdf ，本地保存在 MiSans-License.pdf。
- Manrope：Google Fonts CSS 提供的 Latin 可变 WOFF2，原始文件 wght 轴为 200～800，应用声明使用 400～700（2026-10-25 为英文入口按钮增加 700）；取得时 CSS 来源：https://fonts.googleapis.com/css2?family=Manrope:wght@400..600&display=swap 。文件来源：https://fonts.gstatic.com/s/manrope/v20/xn7gYHE41ni1AdIRggexSg.woff2 。保留原始字体，不修改字体轮廓。
- Manrope 使用 SIL Open Font License 1.1，完整版权及许可在 Manrope-OFL.txt，来源：https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/OFL.txt 。
- 马善政毛笔体（Ma Shan Zheng）：仅用于默认头像中文首字，采用 400 字重（2026-11-02 用户要求改用毛笔风格，替换龙藏体）。笔画饱满，保留原始起收笔；Google Fonts CSS 提供的 WOFF2 切片共 92 片（91 个编号切片与 1 个 latin 切片），保留原始 unicode-range，仅将地址改为本地 ma-shan-zheng.<编号>.woff2，CSS 追加在 fonts.css 末尾；未修改字体轮廓。CSS 来源：https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&display=swap ，字体介绍：https://fonts.google.com/specimen/Ma+Shan+Zheng/about ，取得日期 2026-11-02。
- 马善政毛笔体使用 SIL Open Font License 1.1，允许随应用商用嵌入和分发；完整版权与许可在 Ma-Shan-Zheng-OFL.txt，来源：https://raw.githubusercontent.com/google/fonts/main/ofl/mashanzheng/OFL.txt 。
- Caveat：仅用于默认头像英文及其他拉丁字母首字，采用 600 字重；与中文马善政毛笔体分别选型，按首字字符判断，不跟随界面语言。使用 Google Fonts 的 Latin、Latin Extended 两片原始 WOFF2，保留 unicode-range，地址改为本地 caveat-600-latin.woff2 与 caveat-600-latin-ext.woff2，未修改字体轮廓。CSS 来源：https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap ，字体介绍：https://fonts.google.com/specimen/Caveat/about ，取得日期 2026-11-02。
- Caveat 使用 SIL Open Font License 1.1，允许随应用商用嵌入和分发；完整版权与许可在 Caveat-OFL.txt，来源：https://raw.githubusercontent.com/google/fonts/main/ofl/caveat/OFL.txt 。

取得日期：2026-10-24（后续新增字体的日期见各条）。许可文件及说明保留在本目录。字体加载采用 swap，不预加载中文切片。
