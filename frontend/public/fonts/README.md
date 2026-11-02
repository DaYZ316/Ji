# 字体来源与许可

本应用使用 MiSans、Manrope 与龙藏体。字体文件随迹应用发布，不作为独立字体包分发。

- MiSans：小米官方字体服务提供的简体中文 WOFF2 原始切片，400、500、600 字重各 50 片，共 150 片。保留官方 unicode-range；仅调整 CSS 为本地地址，未修改字体轮廓或重制切片。
- MiSans CSS 来源：https://font.sec.miui.com/font/css?family=MiSans:400,500,600:Chinese_Simplify&display=swap 。字体二进制来源为其声明的 cdn-file.hyperos.mi.com 官方地址。
- MiSans 官方介绍：https://hyperos.mi.com/font/zh/ 。原始许可 PDF 来源：https://hyperos.mi.com/font-download/MiSans字体知识产权许可协议.pdf ，本地保存在 MiSans-License.pdf。
- Manrope：Google Fonts CSS 提供的 Latin 可变 WOFF2，原始文件 wght 轴为 200～800，应用声明使用 400～700（2026-10-25 为英文入口按钮增加 700）；取得时 CSS 来源：https://fonts.googleapis.com/css2?family=Manrope:wght@400..600&display=swap 。文件来源：https://fonts.gstatic.com/s/manrope/v20/xn7gYHE41ni1AdIRggexSg.woff2 。保留原始字体，不修改字体轮廓。
- Manrope 使用 SIL Open Font License 1.1，完整版权及许可在 Manrope-OFL.txt，来源：https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/OFL.txt 。
- 龙藏体（Long Cang）：仅用于默认头像首字（2026-11-02 替换志莽行书，继续采用手写风格）。字体基于书法家 Chen Xiaomin 的手写字，笔画具有自然纹理和顿挫，作为小尺寸头像首字的候选选择，实际效果待用户本地体验。Google Fonts CSS 提供的 WOFF2 切片共 92 片（91 个编号切片与 1 个 latin 切片），保留原始 unicode-range，仅将地址改为本地 long-cang.<编号>.woff2，CSS 追加在 fonts.css 末尾；未修改字体轮廓。CSS 来源：https://fonts.googleapis.com/css2?family=Long+Cang&display=swap ，字体介绍：https://fonts.google.com/specimen/Long+Cang/about ，取得日期 2026-11-02。
- 龙藏体使用 SIL Open Font License 1.1，允许随应用商用嵌入和分发；完整版权与许可在 Long-Cang-OFL.txt，来源：https://raw.githubusercontent.com/google/fonts/main/ofl/longcang/OFL.txt 。

取得日期：2026-10-24。许可文件及说明保留在本目录。字体加载采用 swap，不预加载中文切片。
