# Android WebView 应用检查（2026-11-19）

- 基线 `main` `813f160c`；本轮改动只替换 Android 端，网页与后端业务代码未改动。
- 删除 `android-native/`（Kotlin + Compose 原生客户端）与 `android/` 的 Bubblewrap TWA 工程文件，将 `android/` 改为单 Activity WebView 壳；网页与后端业务代码未改动。
- 工具链：JDK 17（`~/.ji-android/jdk17`）、Android SDK 36、Gradle 8.11.1、AGP 8.9.1。

## 构建

- `./gradlew :app:assembleDebug`：通过。
- `./gradlew :app:assembleRelease :app:bundleRelease`：通过，使用 `~/.ji-android/ji-release.keystore` 签名。
- `./gradlew :app:lintDebug`：通过；剩余提示仅为 AndroidX 版本可更新。
- 产出：`android/app/build/outputs/apk/release/app-release.apk`、`android/app/build/outputs/bundle/release/app-release.aab`。

## 元数据

- `aapt2 dump badging`：包名 `app.ji.training`，`versionCode 3`，`versionName 0.3.6`，`minSdk 24`，`targetSdk 36`，仅申请 `INTERNET` 权限。
- `apksigner verify --print-certs`：证书 SHA-256 为 `d948f8fc19fd3204c1a6bca730f27ab692fdf0e5d5f912810bca66ca2007102f`，与 `frontend/public/.well-known/assetlinks.json` 中旧 TWA 指纹一致，可作为旧包的升级安装。
- 壳的行为仅做静态核对：http / https 链接不交给外部浏览器，返回键先回退网页历史，状态栏与键盘使用系统栏 inset 留白。

## 未验证

- 真机安装与升级覆盖旧 TWA 包。
- 登录、Cookie 续期、返回键、键盘弹出、状态栏 / 手势条安全区。
- 锁屏与后台后的休息计时，以及 Google OAuth 在 WebView 内被拒绝的实际表现。
- 部署与商店发布均未执行。
