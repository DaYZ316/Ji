# Android 原生端构建检查（2026-11-18）

## 基线

- 基线 `main` `91d296ae`。本轮新增 `android-native/`，未改动网页与后端业务代码；`android/` 的 TWA 工程保留，待原生端真机验收后再决定是否移除。
- 工具链：JDK 17（`~/.jdks/ms-17.0.20`）、Android SDK 36（`~/.ji-android/android-sdk`）、Gradle 8.14.3、AGP 8.13.0、Kotlin 2.2.20、Compose BOM 2024.12.01。

## 实现

- Kotlin + Jetpack Compose 原生客户端，直接调用现有 REST API，不加载网页资源。
- 覆盖登录（CSRF + Bearer + 刷新 Cookie）、Keystore 加密的刷新令牌、计划列表与详情、开始训练、逐组开始 / 完成 / 跳过、组间休息倒计时、暂停 / 恢复、完成 / 提前结束 / 放弃、训练历史、个人资料与退出。
- debug 包 `app.ji.training.dev`，可与 TWA 安装包共存；版本 `0.3.6-dev`（`versionCode` 3），`minSdk` 26，`targetSdk` 36。
- 页面使用 Ji 语义色、Manrope 可变字体与品牌图标。

## 实际检查

- `.\gradlew.bat :app:assembleDebug`：`BUILD SUCCESSFUL`（1m 40s），产物 `app/build/outputs/apk/debug/app-debug.apk`（约 11 MB）。
- `aapt2 dump badging`：包名 `app.ji.training.dev`、`versionCode` 3、`versionName` 0.3.6-dev、`minSdkVersion` 26、`targetSdkVersion` 36、应用名“迹”。
- `apksigner verify`：debug 证书签名通过（`CN=Android Debug`）。
- `adb devices`：无连接设备；未安装、未运行。

## 未验证

- 真机安装与启动、登录与刷新、计划读取、逐组命令与 409 冲突同步、锁屏 / 后台后的计时、键盘与安全区、返回键、深浅主题、图标显示及网络切换。
- 发布签名、AAB 与商店上架。账号注册、计划编辑、动作库与 AI 尚未迁移到原生端。

## 分发

- 已推送 `main` `8ebd6e8d`，CI 通过；GitHub 预发布 `v0.3.6-android.1` 附带 `ji-android-0.3.6-debug.apk`（SHA-256 `9c8e4202a545877a7d850816027d86b44662f755062304c4995357c4ac316095`），未更新 `VERSION`。
- 该包为 debug 签名，仅供真机预览；正式发布仍需 release keystore 与新的版本流程。
