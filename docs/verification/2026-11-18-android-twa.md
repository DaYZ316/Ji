# Android TWA 安装包检查（2026-11-18）

## 基线

- 基线：`21e4a85c`（main）。同期其他会话的训练页提交（`031d80df`、`396dac91`、`21e4a85c`）不属于本次范围。
- 本轮新增 `android/` TWA 工程与 `frontend/public/.well-known/assetlinks.json`，并将
  `frontend/public/site.webmanifest` 的 `display` 从 `browser` 改为 `standalone`。
- 已推送 `main` 并由 Vercel 部署；未连接真机。

## 实现

- 包名 `app.ji.training`，启动地址 `https://frontend-rho-hazel-40.vercel.app/training`，版本取 `VERSION`（0.3.5），
  `versionCode` 为 1，`minSdkVersion` 24，`targetSdkVersion` 36。
- 签名密钥在仓库外 `~/.ji-android/ji-release.keystore`。`twa-manifest.json` 只保存相对占位路径，构建时用
  `--signingKeyPath` 指向真实密钥。
- `assetlinks.json` 声明包名与证书 SHA-256 指纹，指纹来自本次签名证书。
- 首次构建因 Android Browser Helper 2.7.4 要求 `minSdkVersion` 至少 24（工程默认 21）失败，改用 24 后通过。

## 实际检查

- 前端 `corepack pnpm build`：通过。`dist/site.webmanifest` 为 `standalone`，`dist/.well-known/assetlinks.json` 存在。
- `bubblewrap build`（Bubblewrap 1.27.0、JDK 17、Android SDK 36）：通过，生成
  `android/app-release-signed.apk`（约 2.0 MB）与 `android/app-release-bundle.aab`。
- `apksigner verify`：APK 签名 v2、v3 验证通过；证书 SHA-256 为
  `d948f8fc19fd3204c1a6bca730f27ab692fdf0e5d5f912810bca66ca2007102f`，与 `assetlinks.json` 一致。
- `aapt2 dump badging`：包名、`versionCode 1`、`versionName 0.3.5`、`minSdkVersion 24`、`targetSdkVersion 36`
  和应用名“迹”均符合预期。APK 文件 SHA-256 为
  `465aada32007efe7a5cca3fd3e4b38ffadb9fbd81fc10fba13fd47e4f50040f6`。
- `adb devices`：无已连接设备。
- 部署后检查：`/.well-known/assetlinks.json` 返回 200 和 `application/json`，内容与包名、指纹一致；
  `site.webmanifest` 为 `standalone`，`/training` 返回 200。Google Digital Asset Links 的 `assetlinks:check`
  返回 `linked: true`。

## 未验证

- 真机安装、登录回跳、锁屏后的计时与逐组记录、键盘弹出、状态栏与手势条安全区、系统返回键和网络切换均未验证。
