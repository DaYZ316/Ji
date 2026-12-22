package app.ji.training;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;

import androidx.activity.result.ActivityResultLauncher;
import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 基于 GitHub Releases 的 Android 应用内自动更新管理器：
 * 负责 ETag 静默检查、SemVer 比对、流式下载、SHA-256 完整性校验与系统安装器唤起。
 */
public final class AppUpdateManager {

    public interface StateListener {
        void onStateChanged(String stateJson);
    }

    private static final String PREFS_NAME = "ji_app_update_prefs";
    private static final String KEY_LAST_AUTO_CHECK_AT = "last_auto_check_at";
    private static final String KEY_LAST_CHECKED_AT = "last_checked_at";
    private static final String KEY_ETAG = "etag";
    private static final String KEY_CACHED_RELEASE_JSON = "cached_release_json";
    private static final String KEY_IGNORED_VERSION = "ignored_version";

    private static final String UPDATES_DIR = "updates";
    private static final String APK_MIME = "application/vnd.android.package-archive";
    private static final long AUTO_CHECK_COOLDOWN_MS = 6L * 60L * 60L * 1000L;
    private static final long OLD_CACHE_MAX_AGE_MS = 7L * 24L * 60L * 60L * 1000L;
    private static final long PROGRESS_THROTTLE_MS = 120L;
    private static final int CONNECT_TIMEOUT_MS = 10_000;
    private static final int CHECK_READ_TIMEOUT_MS = 15_000;
    private static final int DOWNLOAD_READ_TIMEOUT_MS = 30_000;
    private static final int MAX_REDIRECTS = 5;
    private static final int MAX_JSON_BYTES = 1024 * 1024;

    private static final Set<String> ALLOWED_HOSTS = new HashSet<>(Arrays.asList(
            "api.github.com",
            "github.com",
            "objects.githubusercontent.com",
            "release-assets.githubusercontent.com",
            "github-releases.githubusercontent.com"));

    private final Context appContext;
    private final StateListener listener;
    private final SharedPreferences prefs;
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "ji-app-update");
        thread.setDaemon(true);
        return thread;
    });
    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "ji-app-update-dl");
        thread.setDaemon(true);
        return thread;
    });
    private final Object lock = new Object();
    private final AtomicBoolean checking = new AtomicBoolean(false);
    private final AtomicBoolean downloading = new AtomicBoolean(false);
    private final AtomicBoolean downloadCancelled = new AtomicBoolean(false);
    private final AtomicBoolean released = new AtomicBoolean(false);

    private String status = "idle";
    private String latestVersion = "";
    private String tagName = "";
    private String releaseNotes = "";
    private String publishedAt = "";
    private String releasePageUrl = BuildConfig.UPDATE_RELEASES_URL;
    private String apkName = "";
    private String apkUrl = "";
    private String apkSha256 = "";
    private String manifestUrl = "";
    private long apkSize = 0L;
    private long downloadedBytes = 0L;
    private long totalBytes = 0L;
    private int progress = 0;
    private boolean manual = false;
    private boolean promptVisible = false;
    private String ignoredVersion = "";
    private long lastCheckedAt = 0L;
    private String errorCode = "";
    private File verifiedApkFile;
    private boolean waitingForUnknownSourcesPermission = false;

    public AppUpdateManager(Context context, StateListener listener) {
        this.appContext = context.getApplicationContext();
        this.listener = listener;
        this.prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        this.ignoredVersion = prefs.getString(KEY_IGNORED_VERSION, "");
        this.lastCheckedAt = prefs.getLong(KEY_LAST_CHECKED_AT, 0L);
    }

    public void cleanupOldUpdates() {
        executor.execute(() -> {
            File dir = getUpdatesDir();
            File[] files = dir.listFiles();
            if (files == null) {
                return;
            }
            long cutoff = System.currentTimeMillis() - OLD_CACHE_MAX_AGE_MS;
            String currentVersion = getCurrentVersion();
            for (File file : files) {
                if (!file.isFile()) {
                    continue;
                }
                String name = file.getName();
                boolean expired = file.lastModified() < cutoff;
                boolean stalePart = name.endsWith(".part");
                boolean obsoleteApk = false;
                if (name.startsWith("ji-update-") && name.endsWith(".apk")) {
                    String ver = name.substring("ji-update-".length(), name.length() - ".apk".length());
                    obsoleteApk = compareSemVer(ver, currentVersion) <= 0;
                }
                if (expired || stalePart || obsoleteApk) {
                    //noinspection ResultOfMethodCallIgnored
                    file.delete();
                }
            }
        });
    }

    public String getVersionInfoJson() {
        JSONObject json = new JSONObject();
        try {
            json.put("versionName", getCurrentVersion());
            json.put("versionCode", BuildConfig.VERSION_CODE);
            json.put("isDebug", BuildConfig.DEBUG);
            json.put("updateSupported", true);
        } catch (JSONException ignored) {
            return "{}";
        }
        return json.toString();
    }

    public String getStateJson() {
        synchronized (lock) {
            return buildStateJsonLocked();
        }
    }

    public void checkForUpdate(boolean isManual) {
        if (released.get()) {
            return;
        }
        if (downloading.get()) {
            if (isManual) {
                synchronized (lock) {
                    manual = true;
                    promptVisible = true;
                }
                emitState();
            }
            return;
        }
        long now = System.currentTimeMillis();
        if (!isManual) {
            long lastAuto = prefs.getLong(KEY_LAST_AUTO_CHECK_AT, 0L);
            if (lastAuto > 0L && now - lastAuto < AUTO_CHECK_COOLDOWN_MS) {
                return;
            }
        }
        if (!checking.compareAndSet(false, true)) {
            return;
        }

        synchronized (lock) {
            manual = isManual;
            errorCode = "";
            if (isManual) {
                status = "checking";
                promptVisible = false;
            }
        }
        if (isManual) {
            emitState();
        }

        executor.execute(() -> {
            try {
                performCheck(isManual);
            } finally {
                checking.set(false);
            }
        });
    }

    private void performCheck(boolean isManual) {
        long now = System.currentTimeMillis();
        String cachedJson = prefs.getString(KEY_CACHED_RELEASE_JSON, "");
        String etag = prefs.getString(KEY_ETAG, "");
        HttpURLConnection conn = null;
        try {
            Map<String, String> headers = new LinkedHashMap<>();
            headers.put("Accept", "application/vnd.github+json");
            headers.put("X-GitHub-Api-Version", "2022-11-28");
            if (!etag.isEmpty() && !cachedJson.isEmpty()) {
                headers.put("If-None-Match", etag);
            }
            conn = openValidatedConnection(
                    BuildConfig.UPDATE_API_URL, CHECK_READ_TIMEOUT_MS, headers);

            int code = conn.getResponseCode();
            String releaseJsonStr;
            if (code == HttpURLConnection.HTTP_NOT_MODIFIED && !cachedJson.isEmpty()) {
                releaseJsonStr = cachedJson;
            } else if (code >= 200 && code < 300) {
                releaseJsonStr = readBoundedString(conn.getInputStream(), MAX_JSON_BYTES);
                String nextEtag = conn.getHeaderField("ETag");
                SharedPreferences.Editor editor = prefs.edit();
                editor.putString(KEY_CACHED_RELEASE_JSON, releaseJsonStr);
                if (nextEtag != null && !nextEtag.trim().isEmpty()) {
                    editor.putString(KEY_ETAG, nextEtag.trim());
                }
                editor.apply();
            } else if (code == HttpURLConnection.HTTP_FORBIDDEN || code == 429) {
                String remaining = conn.getHeaderField("X-RateLimit-Remaining");
                if ("0".equals(remaining) || code == 429) {
                    handleCheckError(isManual, "rate_limited");
                } else {
                    handleCheckError(isManual, "network");
                }
                return;
            } else {
                handleCheckError(isManual, "network");
                return;
            }

            SharedPreferences.Editor timeEditor = prefs.edit();
            timeEditor.putLong(KEY_LAST_CHECKED_AT, now);
            if (!isManual) {
                timeEditor.putLong(KEY_LAST_AUTO_CHECK_AT, now);
            }
            timeEditor.apply();

            applyParsedRelease(releaseJsonStr, isManual, now);
        } catch (SocketTimeoutException e) {
            handleCheckError(isManual, "timeout");
        } catch (IOException | JSONException | RuntimeException e) {
            handleCheckError(isManual, "network");
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private void handleCheckError(boolean isManual, String code) {
        if (!isManual) {
            return;
        }
        synchronized (lock) {
            status = "error";
            errorCode = code;
            manual = true;
            promptVisible = false;
        }
        emitState();
    }

    private void applyParsedRelease(String releaseJsonStr, boolean isManual, long checkedAt)
            throws JSONException {
        JSONObject release = new JSONObject(releaseJsonStr);
        if (release.optBoolean("draft", false) || release.optBoolean("prerelease", false)) {
            synchronized (lock) {
                lastCheckedAt = checkedAt;
                status = "up_to_date";
                manual = isManual;
                promptVisible = false;
                errorCode = "";
            }
            emitState();
            return;
        }

        String rawTag = release.optString("tag_name", "").trim();
        String remoteVersion = normalizeVersion(rawTag);
        String body = release.optString("body", "").trim();
        String published = release.optString("published_at", "").trim();
        String htmlUrl = release.optString("html_url", BuildConfig.UPDATE_RELEASES_URL).trim();
        if (!isAllowedHttpsUrl(htmlUrl)) {
            htmlUrl = BuildConfig.UPDATE_RELEASES_URL;
        }

        String currentVersion = getCurrentVersion();
        if (remoteVersion.isEmpty() || compareSemVer(remoteVersion, currentVersion) <= 0) {
            synchronized (lock) {
                lastCheckedAt = checkedAt;
                latestVersion = remoteVersion;
                tagName = rawTag;
                releaseNotes = body;
                publishedAt = published;
                releasePageUrl = htmlUrl;
                status = "up_to_date";
                manual = isManual;
                promptVisible = false;
                errorCode = "";
            }
            emitState();
            return;
        }

        ApkAsset asset = selectApkAsset(release.optJSONArray("assets"));
        if (asset == null) {
            if (isManual) {
                synchronized (lock) {
                    lastCheckedAt = checkedAt;
                    latestVersion = remoteVersion;
                    tagName = rawTag;
                    releaseNotes = body;
                    publishedAt = published;
                    releasePageUrl = htmlUrl;
                    status = "error";
                    errorCode = "no_asset";
                    manual = true;
                    promptVisible = false;
                }
                emitState();
            }
            return;
        }

        String resolvedSha = asset.sha256;
        if (resolvedSha.isEmpty() && !asset.manifestUrl.isEmpty()) {
            resolvedSha = fetchManifestSha256(asset.manifestUrl);
        }

        File cachedApk = getFinalApkFile(remoteVersion);
        boolean alreadyReady = cachedApk.isFile() && matchesLocalIntegrity(cachedApk, resolvedSha, asset.size);

        synchronized (lock) {
            lastCheckedAt = checkedAt;
            latestVersion = remoteVersion;
            tagName = rawTag;
            releaseNotes = body;
            publishedAt = published;
            releasePageUrl = htmlUrl;
            apkName = asset.name;
            apkUrl = asset.url;
            apkSha256 = resolvedSha;
            manifestUrl = asset.manifestUrl;
            apkSize = asset.size;
            totalBytes = asset.size;
            downloadedBytes = alreadyReady ? cachedApk.length() : 0L;
            progress = alreadyReady ? 100 : 0;
            verifiedApkFile = alreadyReady ? cachedApk : null;
            manual = isManual;
            errorCode = "";
            status = alreadyReady ? "ready_to_install" : "available";
            boolean isIgnored = !ignoredVersion.isEmpty()
                    && compareSemVer(remoteVersion, ignoredVersion) == 0;
            promptVisible = isManual || !isIgnored;
        }
        emitState();
    }

    public void startDownload() {
        if (released.get()) {
            return;
        }
        final String targetUrl;
        final String targetVersion;
        final String expectedSha;
        final long expectedSize;
        synchronized (lock) {
            if (apkUrl.isEmpty() || latestVersion.isEmpty()) {
                status = "error";
                errorCode = "no_asset";
                emitState();
                return;
            }
            File existing = getFinalApkFile(latestVersion);
            if (existing.isFile() && matchesLocalIntegrity(existing, apkSha256, apkSize)) {
                verifiedApkFile = existing;
                downloadedBytes = existing.length();
                totalBytes = existing.length();
                progress = 100;
                status = "ready_to_install";
                errorCode = "";
                promptVisible = true;
                emitState();
                return;
            }
            if (!downloading.compareAndSet(false, true)) {
                return;
            }
            downloadCancelled.set(false);
            targetUrl = apkUrl;
            targetVersion = latestVersion;
            expectedSha = apkSha256;
            expectedSize = apkSize;
            status = "downloading";
            downloadedBytes = 0L;
            totalBytes = expectedSize;
            progress = 0;
            errorCode = "";
            promptVisible = true;
        }
        emitState();

        downloadExecutor.execute(() -> {
            try {
                performDownload(targetUrl, targetVersion, expectedSha, expectedSize);
            } finally {
                downloading.set(false);
            }
        });
    }

    private void performDownload(
            String targetUrl, String targetVersion, String expectedSha, long expectedSize) {
        File dir = getUpdatesDir();
        if (!dir.exists() && !dir.mkdirs()) {
            failDownload("storage");
            return;
        }
        File partFile = new File(dir, "ji-update-" + sanitizeFileToken(targetVersion) + ".apk.part");
        File finalFile = getFinalApkFile(targetVersion);
        if (partFile.exists()) {
            //noinspection ResultOfMethodCallIgnored
            partFile.delete();
        }

        HttpURLConnection conn = null;
        InputStream in = null;
        FileOutputStream out = null;
        try {
            Map<String, String> headers = new LinkedHashMap<>();
            headers.put("Accept", "application/octet-stream");
            conn = openValidatedConnection(targetUrl, DOWNLOAD_READ_TIMEOUT_MS, headers);
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                failDownload(code == 403 || code == 429 ? "rate_limited" : "network");
                return;
            }
            long contentLength = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                    ? conn.getContentLengthLong()
                    : conn.getContentLength();
            long total = contentLength > 0L ? contentLength : expectedSize;

            in = new BufferedInputStream(conn.getInputStream());
            out = new FileOutputStream(partFile);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            byte[] buffer = new byte[16 * 1024];
            long received = 0L;
            int lastPercent = -1;
            long lastEmitAt = 0L;
            int read;
            while ((read = in.read(buffer)) != -1) {
                if (downloadCancelled.get() || released.get()) {
                    closeQuietly(out);
                    out = null;
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                    synchronized (lock) {
                        status = "available";
                        downloadedBytes = 0L;
                        progress = 0;
                        errorCode = "";
                    }
                    emitState();
                    return;
                }
                out.write(buffer, 0, read);
                digest.update(buffer, 0, read);
                received += read;

                int pct = total > 0L
                        ? (int) Math.min(100L, (received * 100L) / total)
                        : 0;
                long now = SystemClock.elapsedRealtime();
                if (pct != lastPercent && (now - lastEmitAt >= PROGRESS_THROTTLE_MS || pct == 100)) {
                    lastPercent = pct;
                    lastEmitAt = now;
                    synchronized (lock) {
                        downloadedBytes = received;
                        totalBytes = total;
                        progress = pct;
                    }
                    emitState();
                }
            }
            out.flush();
            closeQuietly(out);
            out = null;

            synchronized (lock) {
                status = "verifying";
                downloadedBytes = received;
                totalBytes = total > 0L ? total : received;
                progress = 100;
            }
            emitState();

            String actualSha = bytesToHex(digest.digest());
            if (!expectedSha.isEmpty() && !expectedSha.equalsIgnoreCase(actualSha)) {
                //noinspection ResultOfMethodCallIgnored
                partFile.delete();
                failDownload("integrity_failed");
                return;
            }

            if (finalFile.exists() && !finalFile.delete()) {
                //noinspection ResultOfMethodCallIgnored
                partFile.delete();
                failDownload("storage");
                return;
            }
            if (!partFile.renameTo(finalFile)) {
                //noinspection ResultOfMethodCallIgnored
                partFile.delete();
                failDownload("storage");
                return;
            }

            synchronized (lock) {
                verifiedApkFile = finalFile;
                downloadedBytes = finalFile.length();
                totalBytes = finalFile.length();
                progress = 100;
                status = "ready_to_install";
                errorCode = "";
                promptVisible = true;
            }
            emitState();
        } catch (SocketTimeoutException e) {
            //noinspection ResultOfMethodCallIgnored
            partFile.delete();
            failDownload("timeout");
        } catch (IOException | NoSuchAlgorithmException | RuntimeException e) {
            //noinspection ResultOfMethodCallIgnored
            partFile.delete();
            failDownload(isStorageError(e) ? "storage" : "network");
        } finally {
            closeQuietly(out);
            closeQuietly(in);
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private void failDownload(String code) {
        synchronized (lock) {
            status = "error";
            errorCode = code;
            promptVisible = true;
        }
        emitState();
    }

    public void cancelDownload() {
        downloadCancelled.set(true);
    }

    public void installDownloadedApk(
            Activity activity, ActivityResultLauncher<Intent> unknownSourcesLauncher) {
        File apkFile;
        synchronized (lock) {
            if (verifiedApkFile == null && !latestVersion.isEmpty()) {
                File candidate = getFinalApkFile(latestVersion);
                if (candidate.isFile() && matchesLocalIntegrity(candidate, apkSha256, apkSize)) {
                    verifiedApkFile = candidate;
                }
            }
            apkFile = verifiedApkFile;
        }
        if (apkFile == null || !apkFile.isFile()) {
            startDownload();
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !activity.getPackageManager().canRequestPackageInstalls()) {
            synchronized (lock) {
                waitingForUnknownSourcesPermission = true;
                status = "permission_required";
                errorCode = "";
                promptVisible = true;
            }
            emitState();
            try {
                Intent settingsIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName()));
                unknownSourcesLauncher.launch(settingsIntent);
            } catch (ActivityNotFoundException | SecurityException e) {
                synchronized (lock) {
                    waitingForUnknownSourcesPermission = false;
                    status = "error";
                    errorCode = "install_failed";
                }
                emitState();
            }
            return;
        }

        launchInstaller(activity, apkFile);
    }

    public void onUnknownSourcesPermissionResult(
            Activity activity, ActivityResultLauncher<Intent> unknownSourcesLauncher) {
        boolean pending;
        synchronized (lock) {
            pending = waitingForUnknownSourcesPermission;
            waitingForUnknownSourcesPermission = false;
        }
        if (!pending) {
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !activity.getPackageManager().canRequestPackageInstalls()) {
            synchronized (lock) {
                status = "permission_required";
                promptVisible = true;
            }
            emitState();
            return;
        }
        installDownloadedApk(activity, unknownSourcesLauncher);
    }

    private void launchInstaller(Activity activity, File apkFile) {
        try {
            Uri uri = FileProvider.getUriForFile(
                    activity, BuildConfig.APPLICATION_ID + ".fileprovider", apkFile);
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(uri, APK_MIME);
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                    | Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(installIntent);
            synchronized (lock) {
                status = "ready_to_install";
                errorCode = "";
            }
            emitState();
        } catch (IllegalArgumentException | ActivityNotFoundException | SecurityException e) {
            synchronized (lock) {
                status = "error";
                errorCode = "install_failed";
            }
            emitState();
        }
    }

    public void dismissPrompt(boolean ignoreCurrentVersion) {
        synchronized (lock) {
            promptVisible = false;
            if (ignoreCurrentVersion && !latestVersion.isEmpty()) {
                ignoredVersion = latestVersion;
                prefs.edit().putString(KEY_IGNORED_VERSION, ignoredVersion).apply();
            }
        }
        emitState();
    }

    public void openExternalUrl(Activity activity, String requestedUrl) {
        String candidate = requestedUrl == null ? "" : requestedUrl.trim();
        if (candidate.isEmpty() || !isAllowedHttpsUrl(candidate)) {
            synchronized (lock) {
                candidate = isAllowedHttpsUrl(releasePageUrl)
                        ? releasePageUrl
                        : BuildConfig.UPDATE_RELEASES_URL;
            }
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(candidate));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException ignored) {
            // 系统无可用浏览器时保持当前页面。
        }
    }

    public void release() {
        released.set(true);
        downloadCancelled.set(true);
        executor.shutdownNow();
        downloadExecutor.shutdownNow();
    }

    private void emitState() {
        if (released.get() || listener == null) {
            return;
        }
        final String json;
        synchronized (lock) {
            json = buildStateJsonLocked();
        }
        listener.onStateChanged(json);
    }

    private String buildStateJsonLocked() {
        JSONObject json = new JSONObject();
        try {
            json.put("status", status);
            json.put("currentVersion", getCurrentVersion());
            json.put("currentVersionCode", BuildConfig.VERSION_CODE);
            json.put("isDebugBuild", BuildConfig.DEBUG);
            json.put("latestVersion", latestVersion);
            json.put("tagName", tagName);
            json.put("releaseNotes", releaseNotes);
            json.put("publishedAt", publishedAt);
            json.put("releasePageUrl", releasePageUrl);
            json.put("apkName", apkName);
            json.put("apkSize", apkSize);
            json.put("downloadedBytes", downloadedBytes);
            json.put("totalBytes", totalBytes);
            json.put("progress", progress);
            json.put("manual", manual);
            json.put("promptVisible", promptVisible);
            json.put("ignoredVersion", ignoredVersion);
            json.put("lastCheckedAt", lastCheckedAt);
            json.put("errorCode", errorCode);
        } catch (JSONException ignored) {
            return "{}";
        }
        return json.toString();
    }

    private File getUpdatesDir() {
        return new File(appContext.getCacheDir(), UPDATES_DIR);
    }

    private File getFinalApkFile(String version) {
        return new File(getUpdatesDir(), "ji-update-" + sanitizeFileToken(version) + ".apk");
    }

    private static String sanitizeFileToken(String raw) {
        return raw.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private static boolean matchesLocalIntegrity(File file, String expectedSha, long expectedSize) {
        if (!file.isFile() || file.length() <= 0L) {
            return false;
        }
        if (!expectedSha.isEmpty()) {
            String actual = computeFileSha256(file);
            return actual != null && expectedSha.equalsIgnoreCase(actual);
        }
        return expectedSize <= 0L || file.length() == expectedSize;
    }

    private static String computeFileSha256(File file) {
        InputStream in = null;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            in = new BufferedInputStream(new FileInputStream(file));
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) {
                digest.update(buffer, 0, read);
            }
            return bytesToHex(digest.digest());
        } catch (IOException | NoSuchAlgorithmException e) {
            return null;
        } finally {
            closeQuietly(in);
        }
    }

    private static String bytesToHex(byte[] bytes) {
        char[] hex = new char[bytes.length * 2];
        final char[] digits = "0123456789abcdef".toCharArray();
        for (int i = 0; i < bytes.length; i++) {
            int v = bytes[i] & 0xFF;
            hex[i * 2] = digits[v >>> 4];
            hex[i * 2 + 1] = digits[v & 0x0F];
        }
        return new String(hex);
    }

    private String fetchManifestSha256(String url) {
        HttpURLConnection conn = null;
        try {
            conn = openValidatedConnection(
                    url, CHECK_READ_TIMEOUT_MS, Collections.emptyMap());
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                return "";
            }
            String body = readBoundedString(conn.getInputStream(), 256 * 1024);
            JSONObject manifest = new JSONObject(body);
            JSONObject apk = manifest.optJSONObject("apk");
            if (apk == null) {
                return "";
            }
            String sha = apk.optString("sha256", "").trim().toLowerCase(Locale.ROOT);
            return sha.matches("[a-f0-9]{64}") ? sha : "";
        } catch (IOException | JSONException | RuntimeException ignored) {
            return "";
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private HttpURLConnection openValidatedConnection(
            String initialUrl, int readTimeoutMs, Map<String, String> headers) throws IOException {
        String current = initialUrl;
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            if (!isAllowedHttpsUrl(current)) {
                throw new IOException("Disallowed update URL host");
            }
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(readTimeoutMs);
            conn.setRequestProperty("User-Agent", "Ji-Android/" + getCurrentVersion());
            if (headers != null) {
                for (Map.Entry<String, String> entry : headers.entrySet()) {
                    if (i > 0 && "If-None-Match".equalsIgnoreCase(entry.getKey())) {
                        continue;
                    }
                    conn.setRequestProperty(entry.getKey(), entry.getValue());
                }
            }
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.trim().isEmpty()) {
                    throw new IOException("Redirect without Location header");
                }
                current = new URL(new URL(current), location.trim()).toString();
                continue;
            }
            return conn;
        }
        throw new IOException("Too many redirects");
    }

    private static boolean isAllowedHttpsUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty()) {
            return false;
        }
        Uri uri = Uri.parse(rawUrl);
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            return false;
        }
        String host = uri.getHost();
        if (host == null) {
            return false;
        }
        String lower = host.toLowerCase(Locale.ROOT);
        if (ALLOWED_HOSTS.contains(lower)) {
            return true;
        }
        String configuredHost = Uri.parse(BuildConfig.UPDATE_API_URL).getHost();
        return configuredHost != null && configuredHost.equalsIgnoreCase(lower);
    }

    private static String readBoundedString(InputStream stream, int maxBytes) throws IOException {
        try (InputStream in = new BufferedInputStream(stream);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int total = 0;
            int read;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > maxBytes) {
                    throw new IOException("Response exceeds limit");
                }
                out.write(buffer, 0, read);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static ApkAsset selectApkAsset(JSONArray assets) {
        if (assets == null) {
            return null;
        }
        ApkAsset preferred = null;
        ApkAsset fallback = null;
        String manifestDownloadUrl = "";
        for (int i = 0; i < assets.length(); i++) {
            JSONObject asset = assets.optJSONObject(i);
            if (asset == null) {
                continue;
            }
            String name = asset.optString("name", "").trim();
            String url = asset.optString("browser_download_url", "").trim();
            if (!isAllowedHttpsUrl(url)) {
                continue;
            }
            if ("release-manifest.json".equalsIgnoreCase(name)) {
                manifestDownloadUrl = url;
                continue;
            }
            if (!name.toLowerCase(Locale.ROOT).endsWith(".apk")) {
                continue;
            }
            long size = asset.optLong("size", 0L);
            String sha = extractSha256Digest(asset.optString("digest", ""));
            boolean isDevApk = name.toLowerCase(Locale.ROOT).endsWith("-dev-webview.apk");
            ApkAsset candidate = new ApkAsset(name, url, size, sha, "");
            if (BuildConfig.DEBUG) {
                if (isDevApk && preferred == null) {
                    preferred = candidate;
                } else if (!isDevApk && fallback == null) {
                    fallback = candidate;
                }
            } else {
                if (!isDevApk && preferred == null) {
                    preferred = candidate;
                }
            }
        }
        ApkAsset chosen = preferred != null ? preferred : fallback;
        if (chosen == null) {
            return null;
        }
        return new ApkAsset(chosen.name, chosen.url, chosen.size, chosen.sha256, manifestDownloadUrl);
    }

    private static String extractSha256Digest(String digest) {
        if (digest == null) {
            return "";
        }
        String trimmed = digest.trim().toLowerCase(Locale.ROOT);
        if (trimmed.startsWith("sha256:")) {
            trimmed = trimmed.substring("sha256:".length());
        }
        return trimmed.matches("[a-f0-9]{64}") ? trimmed : "";
    }

    private static String getCurrentVersion() {
        String raw = BuildConfig.VERSION_NAME == null ? "0.0.0" : BuildConfig.VERSION_NAME;
        if (BuildConfig.DEBUG && raw.endsWith("-dev")) {
            raw = raw.substring(0, raw.length() - "-dev".length());
        }
        return normalizeVersion(raw);
    }

    private static String normalizeVersion(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim();
        if (trimmed.startsWith("v") || trimmed.startsWith("V")) {
            trimmed = trimmed.substring(1);
        }
        int buildIndex = trimmed.indexOf('+');
        if (buildIndex >= 0) {
            trimmed = trimmed.substring(0, buildIndex);
        }
        return trimmed.trim();
    }

    static int compareSemVer(String leftRaw, String rightRaw) {
        String left = normalizeVersion(leftRaw);
        String right = normalizeVersion(rightRaw);
        if (left.equals(right)) {
            return 0;
        }
        String[] leftSplit = left.split("-", 2);
        String[] rightSplit = right.split("-", 2);
        String[] leftCore = leftSplit[0].split("\\.");
        String[] rightCore = rightSplit[0].split("\\.");
        int maxCore = Math.max(leftCore.length, rightCore.length);
        for (int i = 0; i < maxCore; i++) {
            int l = i < leftCore.length ? parseIntSafe(leftCore[i]) : 0;
            int r = i < rightCore.length ? parseIntSafe(rightCore[i]) : 0;
            if (l != r) {
                return Integer.compare(l, r);
            }
        }
        boolean leftPre = leftSplit.length > 1 && !leftSplit[1].isEmpty();
        boolean rightPre = rightSplit.length > 1 && !rightSplit[1].isEmpty();
        if (leftPre == rightPre) {
            if (!leftPre) {
                return 0;
            }
            return comparePrerelease(leftSplit[1], rightSplit[1]);
        }
        return leftPre ? -1 : 1;
    }

    private static int comparePrerelease(String left, String right) {
        String[] lp = left.split("\\.");
        String[] rp = right.split("\\.");
        int min = Math.min(lp.length, rp.length);
        for (int i = 0; i < min; i++) {
            if (lp[i].equals(rp[i])) {
                continue;
            }
            boolean lNum = lp[i].matches("\\d+");
            boolean rNum = rp[i].matches("\\d+");
            if (lNum && rNum) {
                return Integer.compare(parseIntSafe(lp[i]), parseIntSafe(rp[i]));
            }
            if (lNum != rNum) {
                return lNum ? -1 : 1;
            }
            return lp[i].compareTo(rp[i]);
        }
        return Integer.compare(lp.length, rp.length);
    }

    private static int parseIntSafe(String token) {
        try {
            return Integer.parseInt(token);
        } catch (NumberFormatException ignored) {
            return 0;
        }
    }

    private static boolean isStorageError(Exception e) {
        String msg = e.getMessage();
        return msg != null && msg.toLowerCase(Locale.ROOT).contains("no space");
    }

    private static void closeQuietly(java.io.Closeable closeable) {
        if (closeable == null) {
            return;
        }
        try {
            closeable.close();
        } catch (IOException ignored) {
            // 忽略关闭流异常。
        }
    }

    private static final class ApkAsset {
        final String name;
        final String url;
        final long size;
        final String sha256;
        final String manifestUrl;

        ApkAsset(String name, String url, long size, String sha256, String manifestUrl) {
            this.name = name;
            this.url = url;
            this.size = size;
            this.sha256 = sha256;
            this.manifestUrl = manifestUrl;
        }
    }
}
