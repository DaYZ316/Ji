package app.ji.training;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.ActivityManager;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.AccelerateDecelerateInterpolator;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.ColorUtils;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.util.Locale;

/**
 * 单 Activity 的 WebView 壳：全屏沉浸式加载已部署网页，状态栏与底部手势条透明悬浮于页面之上。
 */
public class MainActivity extends ComponentActivity {

    public static final String EXTRA_DISMISS_ALERT = "dismiss_alert";
    private static final String THEME_BRIDGE = "JiShell";
    private static final String NATIVE_BRIDGE = "JiNative";
    private static final String SHELL_PREFS = "ji_shell_prefs";
    private static final String KEY_LAST_PAGE_THEME = "last_page_theme";
    private static final long SPLASH_MAX_HOLD_MS = 1800L;
    private static final long SPLASH_EXIT_DURATION_MS = 180L;
    private static final long AUTO_UPDATE_CHECK_DELAY_MS = 2500L;
    private static final int REST_NOTIFICATION_ID = RestTimerReceiver.REST_NOTIFICATION_ID;
    private static volatile boolean workoutForegroundVisible;
    // 同步网页主题及顶/底边缘实际背景色，自动决定透明状态栏与手势条图标明暗并保持窗口/多任务卡片底色一致。
    private static final String THEME_SYNC_SCRIPT =
            "(function(){"
                    + "var toHex=function(c){"
                    + "if(!c)return '';"
                    + "var m=c.match(/^rgba?\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)(?:\\s*,\\s*([\\d.]+))?\\s*\\)$/);"
                    + "if(!m)return '';"
                    + "var a=m[4]===undefined?1:parseFloat(m[4]);"
                    + "if(!(a>=0.95))return '';"
                    + "var p=function(v){return ('0'+Math.max(0,Math.min(255,parseInt(v,10))).toString(16)).slice(-2);};"
                    + "return '#'+p(m[1])+p(m[2])+p(m[3]);"
                    + "};"
                    + "var sample=function(x,y,fb){"
                    + "var el=document.elementFromPoint(x,y);"
                    + "while(el&&el.nodeType===1){"
                    + "var h=toHex(getComputedStyle(el).backgroundColor);"
                    + "if(h)return h;"
                    + "el=el.parentElement;"
                    + "}"
                    + "return fb;"
                    + "};"
                    + "var send=function(){"
                    + "try{"
                    + "var theme=document.documentElement.dataset.theme||'';"
                    + "var rootHex=toHex(getComputedStyle(document.documentElement).backgroundColor);"
                    + "var w=window.innerWidth||0,h=window.innerHeight||0;"
                    + "var topHex=(w>4&&h>4)?sample(2,2,rootHex):rootHex;"
                    + "var bottomHex=(w>4&&h>4)?sample(2,h-2,rootHex):rootHex;"
                    + "var b=window." + THEME_BRIDGE + ";"
                    + "if(b&&b.applyAppearance){b.applyAppearance(theme,rootHex,topHex,bottomHex);}"
                    + "else if(b&&b.applyTheme){b.applyTheme(theme);}"
                    + "}catch(e){}"
                    + "};"
                    + "var scheduled=false;"
                    + "var schedule=function(){"
                    + "if(scheduled)return;"
                    + "scheduled=true;"
                    + "requestAnimationFrame(function(){scheduled=false;send();});"
                    + "};"
                    + "var scheduleNav=function(){schedule();setTimeout(send,120);setTimeout(send,360);};"
                    + "if(!window.__jiThemeObserver){"
                    + "window.__jiThemeObserver=new MutationObserver(scheduleNav);"
                    + "window.__jiThemeObserver.observe(document.documentElement,"
                    + "{attributes:true,attributeFilter:['data-theme']});"
                    + "var rootEl=document.getElementById('root');"
                    + "if(rootEl){"
                    + "window.__jiRootObserver=new MutationObserver(scheduleNav);"
                    + "window.__jiRootObserver.observe(rootEl,{childList:true});"
                    + "}"
                    + "var wrap=function(fn){return function(){var r=fn.apply(this,arguments);scheduleNav();return r;};};"
                    + "history.pushState=wrap(history.pushState);"
                    + "history.replaceState=wrap(history.replaceState);"
                    + "window.addEventListener('popstate',scheduleNav);"
                    + "window.addEventListener('resize',schedule);"
                    + "}"
                    + "scheduleNav();"
                    + "})();";
    // 在触摸开始时向原生下拉刷新容器报告当前 DOM 是否处于弹窗、抽屉、输入框或已滚动子容器内。
    private static final String PULL_REFRESH_GUARD_SCRIPT =
            "(function(){"
                    + "if(window.__jiPullGuard)return;"
                    + "window.__jiPullGuard=true;"
                    + "var NO_PULL='input,textarea,select,[contenteditable=\"true\"],[role=\"slider\"],[data-no-pull-refresh],[data-mobile-navigation]';"
                    + "var BLOCK_UI='dialog[open],[data-jio-open],:popover-open:not([data-toast-viewport],[data-scrollbar-overlay],ol[popover=\"manual\"]),header [aria-expanded=\"true\"]';"
                    + "var BLOCK_ROOT='[data-mobile-keyboard],[data-startup],[data-route-transition],[data-theme-transition]';"
                    + "var isBlocked=function(target){"
                    + "if(window.scrollY>1||document.documentElement.scrollTop>1)return true;"
                    + "if(document.documentElement.matches(BLOCK_ROOT))return true;"
                    + "if(document.querySelector(BLOCK_UI)!==null)return true;"
                    + "if(!(target instanceof Element))return false;"
                    + "if(target.closest(NO_PULL))return true;"
                    + "var el=target;"
                    + "while(el&&el!==document.documentElement){"
                    + "var cs=getComputedStyle(el);"
                    + "var oy=cs.overflowY;"
                    + "if((oy==='auto'||oy==='scroll'||oy==='overlay')&&el.scrollHeight>el.clientHeight+1){"
                    + "if(el.scrollTop>1||cs.overscrollBehaviorY==='contain')return true;"
                    + "}"
                    + "el=el.parentElement;"
                    + "}"
                    + "return false;"
                    + "};"
                    + "var report=function(b){"
                    + "try{"
                    + "var s=window." + THEME_BRIDGE + ";"
                    + "if(s&&s.setPullRefreshBlocked)s.setPullRefreshBlocked(!!b);"
                    + "}catch(e){}"
                    + "};"
                    + "window.addEventListener('touchstart',function(e){"
                    + "report(!e.touches||e.touches.length!==1||isBlocked(e.target));"
                    + "},{passive:true,capture:true});"
                    + "var clear=function(){report(false);};"
                    + "window.addEventListener('touchend',clear,{passive:true,capture:true});"
                    + "window.addEventListener('touchcancel',clear,{passive:true,capture:true});"
                    + "})();";

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable splashTimeoutRunnable = this::markFirstContentReady;
    private final Runnable autoUpdateCheckRunnable = this::runAutoUpdateCheck;
    private volatile boolean firstContentReady;
    private volatile boolean currentPageIsAppOrigin;
    private boolean autoUpdateCheckScheduled;
    private AppUpdateManager appUpdateManager;

    private FrameLayout root;
    private PullToRefreshLayout pullToRefresh;
    private WebView webView;
    private View errorView;
    private ImageView errorLogo;
    private TextView errorTitle;
    private TextView errorHint;
    private Button errorRetryButton;
    private String pageTheme;
    private int safeTopPx;
    private int safeRightPx;
    private int safeBottomPx;
    private int safeLeftPx;
    private int effectiveBottomPx;
    private int imeBottomPx;
    private volatile boolean pullRefreshBlocked;
    private boolean activityResumed;
    private boolean workoutPageActive;
    private volatile boolean foregroundAlertActive;
    private boolean notificationPermissionRequested;
    private ValueCallback<Uri[]> pendingFilePathCallback;
    private Uri pendingCameraUri;
    private File pendingCameraFile;
    private final ActivityResultLauncher<Intent> cameraCaptureLauncher =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(),
                    result -> handleCameraCaptureResult(result.getResultCode(), result.getData()));
    private final ActivityResultLauncher<PickVisualMediaRequest> pickVisualMediaLauncher =
            registerForActivityResult(new ActivityResultContracts.PickVisualMedia(),
                    uri -> finishFileChooser(uri != null ? new Uri[] {uri} : null, false));
    private final ActivityResultLauncher<Intent> fileChooserLauncher =
            registerForActivityResult(new ActivityResultContracts.StartActivityForResult(),
                    result -> handleFileChooserResult(result.getResultCode(), result.getData()));
    private final ActivityResultLauncher<String> notificationPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {});
    private final ActivityResultLauncher<Intent> unknownSourcesLauncher =
            registerForActivityResult(
                    new ActivityResultContracts.StartActivityForResult(),
                    result -> handleUnknownSourcesPermissionResult());

    private void runAutoUpdateCheck() {
        if (appUpdateManager != null) {
            appUpdateManager.checkForUpdate(false);
        }
    }

    private void handleUnknownSourcesPermissionResult() {
        if (appUpdateManager != null) {
            appUpdateManager.onUnknownSourcesPermissionResult(this, unknownSourcesLauncher);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splashScreen = SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);

        configureSplashScreen(splashScreen);
        configureEdgeToEdgeWindow();

        String savedTheme = readSavedPageTheme();
        if (savedTheme != null) {
            pageTheme = savedTheme;
        }
        boolean initialDark = isEffectiveDarkTheme();

        root = new FrameLayout(this);

        pullToRefresh = new PullToRefreshLayout(this);
        pullToRefresh.setReducedMotion(isReducedMotionEnabled());
        pullToRefresh.setCanChildScrollUpCallback(() -> imeBottomPx > 0
                || (errorView != null && errorView.getVisibility() == View.VISIBLE)
                || (webView != null && webView.getScrollY() > 0)
                || pullRefreshBlocked);
        pullToRefresh.setOnRefreshListener(() -> {
            if (webView == null) {
                pullToRefresh.finishRefresh(false);
                return;
            }
            pullRefreshBlocked = false;
            errorView.setVisibility(View.GONE);
            if (webView.getUrl() != null) {
                webView.reload();
            } else {
                webView.loadUrl(BuildConfig.START_URL);
            }
        });

        webView = new WebView(this);
        pullToRefresh.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(pullToRefresh, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        errorView = createErrorView();
        errorView.setVisibility(View.GONE);
        root.addView(errorView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            // WebView 全屏铺满至状态栏、挖孔/曲面角与底部手势条背后，不再由外壳填充固定色块；
            // 外层仅在软键盘弹出时避让输入法高度，同时将实测安全区通过 CSS 变量注入网页。
            Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            safeTopPx = safe.top;
            safeRightPx = safe.right;
            safeBottomPx = safe.bottom;
            safeLeftPx = safe.left;
            imeBottomPx = ime.bottom;
            effectiveBottomPx = ime.bottom > 0 ? 0 : safe.bottom;

            view.setPadding(0, 0, 0, ime.bottom);
            if (pullToRefresh != null) {
                pullToRefresh.setSafeTopPx(safeTopPx);
            }
            applyErrorViewInsets();
            injectSafeAreaInsets();
            return WindowInsetsCompat.CONSUMED;
        });

        configureWebView();
        appUpdateManager = new AppUpdateManager(this, this::dispatchAppUpdateStateToWeb);
        appUpdateManager.cleanupOldUpdates();
        RestTimerReceiver.ensureNotificationChannel(this);
        RestAlertService.setAlertStateListener(this::dispatchNativeAlertStateToWeb);
        applyShellTheme(initialDark);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        }
        if (webView.getUrl() == null) {
            webView.loadUrl(BuildConfig.START_URL);
        } else {
            markFirstContentReady();
        }
        handleIncomingIntent(getIntent());
    }

    public static boolean isWorkoutForegroundVisible() {
        return workoutForegroundVisible;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent != null && intent.getBooleanExtra(EXTRA_DISMISS_ALERT, false)) {
            intent.removeExtra(EXTRA_DISMISS_ALERT);
            dismissAnyActiveRestAlert();
        }
    }

    private void applyErrorViewInsets() {
        if (errorView == null) {
            return;
        }
        int basePad = dp(32);
        errorView.setPadding(
                basePad + safeLeftPx,
                basePad + safeTopPx,
                basePad + safeRightPx,
                basePad + effectiveBottomPx);
    }

    private void injectSafeAreaInsets() {
        if (webView == null) {
            return;
        }
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) {
            density = 1f;
        }
        String script = String.format(
                Locale.US,
                "(function(){var s=document.documentElement&&document.documentElement.style;if(!s)return;"
                        + "s.setProperty('--ji-safe-top','%.2fpx');"
                        + "s.setProperty('--ji-safe-right','%.2fpx');"
                        + "s.setProperty('--ji-safe-bottom','%.2fpx');"
                        + "s.setProperty('--ji-safe-left','%.2fpx');})();",
                safeTopPx / density,
                safeRightPx / density,
                effectiveBottomPx / density,
                safeLeftPx / density);
        webView.evaluateJavascript(script, null);
    }

    private void configureSplashScreen(SplashScreen splashScreen) {
        splashScreen.setKeepOnScreenCondition(() -> !firstContentReady);
        mainHandler.postDelayed(splashTimeoutRunnable, SPLASH_MAX_HOLD_MS);
        splashScreen.setOnExitAnimationListener(splashScreenView -> {
            View view = splashScreenView.getView();
            if (isReducedMotionEnabled()) {
                splashScreenView.remove();
                return;
            }
            view.animate()
                    .alpha(0f)
                    .setDuration(SPLASH_EXIT_DURATION_MS)
                    .setInterpolator(new AccelerateDecelerateInterpolator())
                    .withEndAction(splashScreenView::remove)
                    .start();
        });
    }

    private void markFirstContentReady() {
        if (firstContentReady) {
            return;
        }
        firstContentReady = true;
        mainHandler.removeCallbacks(splashTimeoutRunnable);
        if (!autoUpdateCheckScheduled && appUpdateManager != null) {
            autoUpdateCheckScheduled = true;
            mainHandler.postDelayed(autoUpdateCheckRunnable, AUTO_UPDATE_CHECK_DELAY_MS);
        }
    }

    private boolean isReducedMotionEnabled() {
        try {
            float scale = Settings.Global.getFloat(
                    getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f);
            return scale == 0f;
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private void configureEdgeToEdgeWindow() {
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // 系统滚动条由网页隐藏；全版本禁用 WebView 过度滚动（含 Android 12+ 边缘拉伸与旧版边缘光晕）。
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, true);

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        webView.addJavascriptInterface(new ThemeBridge(), THEME_BRIDGE);
        webView.addJavascriptInterface(new NativeBridge(), NATIVE_BRIDGE);
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                return handleShowFileChooser(callback, params);
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutsideWebView(request.getUrl());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                currentPageIsAppOrigin = isAppUrl(url);
                errorView.setVisibility(View.GONE);
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                currentPageIsAppOrigin = isAppUrl(url);
                injectSafeAreaInsets();
                markFirstContentReady();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                currentPageIsAppOrigin = isAppUrl(url);
                injectSafeAreaInsets();
                markFirstContentReady();
                pullRefreshBlocked = false;
                if (pullToRefresh != null) {
                    pullToRefresh.finishRefresh(true);
                }
                webView.evaluateJavascript(THEME_SYNC_SCRIPT, null);
                webView.evaluateJavascript(PULL_REFRESH_GUARD_SCRIPT, null);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    markFirstContentReady();
                    pullRefreshBlocked = false;
                    if (pullToRefresh != null) {
                        pullToRefresh.finishRefresh(false);
                    }
                    errorView.setVisibility(View.VISIBLE);
                }
            }
        });
    }

    /**
     * 网页通过 data-theme 与顶/底实际渲染底色报告外观；壳层据此更新系统栏图标明暗与窗口底色。
     */
    private final class ThemeBridge {
        @JavascriptInterface
        public void applyTheme(String theme) {
            runOnUiThread(() -> {
                if (isAppPage()) {
                    applyPageAppearance(theme, null, null, null);
                }
            });
        }

        @JavascriptInterface
        public void applyAppearance(String theme, String baseHex, String topHex, String bottomHex) {
            runOnUiThread(() -> {
                if (isAppPage()) {
                    applyPageAppearance(theme, baseHex, topHex, bottomHex);
                }
            });
        }

        @JavascriptInterface
        public boolean hasNativePullToRefresh() {
            return true;
        }

        @JavascriptInterface
        public void setPullRefreshBlocked(boolean blocked) {
            pullRefreshBlocked = blocked;
        }

        @JavascriptInterface
        public String getAppVersionInfo() {
            if (!currentPageIsAppOrigin || appUpdateManager == null) {
                return "{}";
            }
            return appUpdateManager.getVersionInfoJson();
        }

        @JavascriptInterface
        public String getAppUpdateState() {
            if (!currentPageIsAppOrigin || appUpdateManager == null) {
                return "{}";
            }
            return appUpdateManager.getStateJson();
        }

        @JavascriptInterface
        public void checkAppUpdate(boolean manual) {
            runOnUiThread(() -> {
                if (isAppPage() && appUpdateManager != null) {
                    appUpdateManager.checkForUpdate(manual);
                }
            });
        }

        @JavascriptInterface
        public void startAppUpdateDownload() {
            runOnUiThread(() -> {
                if (isAppPage() && appUpdateManager != null) {
                    appUpdateManager.startDownload();
                }
            });
        }

        @JavascriptInterface
        public void cancelAppUpdateDownload() {
            runOnUiThread(() -> {
                if (isAppPage() && appUpdateManager != null) {
                    appUpdateManager.cancelDownload();
                }
            });
        }

        @JavascriptInterface
        public void installAppUpdate() {
            runOnUiThread(() -> {
                if (isAppPage() && appUpdateManager != null) {
                    appUpdateManager.installDownloadedApk(MainActivity.this, unknownSourcesLauncher);
                }
            });
        }

        @JavascriptInterface
        public void dismissAppUpdate(boolean ignoreVersion) {
            runOnUiThread(() -> {
                if (isAppPage() && appUpdateManager != null) {
                    appUpdateManager.dismissPrompt(ignoreVersion);
                }
            });
        }

        @JavascriptInterface
        public void openUpdateExternalUrl(String url) {
            runOnUiThread(() -> {
                if (isAppPage() && appUpdateManager != null) {
                    appUpdateManager.openExternalUrl(MainActivity.this, url);
                }
            });
        }
    }

    /**
     * 网页通过 JiNative 桥接原生组间休息闹钟、通知与震动能力。
     */
    private final class NativeBridge {
        @JavascriptInterface
        public void scheduleRestTimer(long endAtEpochMs, String exerciseName) {
            runOnUiThread(() -> {
                if (!isAppPage()) {
                    return;
                }
                scheduleRestAlarm(
                        endAtEpochMs,
                        exerciseName,
                        true,
                        "CHIME",
                        75,
                        true,
                        true,
                        false,
                        0,
                        "ONCE",
                        15);
            });
        }

        @JavascriptInterface
        public void scheduleRestTimerV2(
                long endAtEpochMs, String exerciseName, String optionsJson) {
            boolean soundEnabled = true;
            String preset = "CHIME";
            int volume = 75;
            boolean vibrationEnabled = true;
            boolean restEndEnabled = true;
            boolean countdownEnabled = false;
            int targetSeconds = 0;
            String alertMode = "ONCE";
            int alertDurationSeconds = 15;
            if (optionsJson != null && !optionsJson.isEmpty()) {
                try {
                    JSONObject json = new JSONObject(optionsJson);
                    soundEnabled = json.optBoolean("soundEnabled", true);
                    preset = json.optString("preset", "CHIME");
                    volume = json.optInt("volume", 75);
                    vibrationEnabled = json.optBoolean("vibrationEnabled", true);
                    restEndEnabled = json.optBoolean("restEndEnabled", true);
                    countdownEnabled = json.optBoolean("countdownEnabled", false);
                    targetSeconds = json.optInt("targetSeconds", 0);
                    alertMode = json.optString("alertMode", "ONCE");
                    alertDurationSeconds = json.optInt("alertDurationSeconds", 15);
                } catch (JSONException ignored) {
                    // 解析失败时使用默认配置。
                }
            }
            final boolean fSound = soundEnabled;
            final String fPreset = preset;
            final int fVolume = volume;
            final boolean fVibration = vibrationEnabled;
            final boolean fRestEnd = restEndEnabled;
            final boolean fCountdown = countdownEnabled;
            final int fTargetSeconds = targetSeconds;
            final String fMode = alertMode;
            final int fDuration = alertDurationSeconds;
            runOnUiThread(() -> {
                if (!isAppPage()) {
                    return;
                }
                scheduleRestAlarm(
                        endAtEpochMs,
                        exerciseName,
                        fSound,
                        fPreset,
                        fVolume,
                        fVibration,
                        fRestEnd,
                        fCountdown,
                        fTargetSeconds,
                        fMode,
                        fDuration);
            });
        }

        @JavascriptInterface
        public boolean handlesRestAudioNatively() {
            return true;
        }

        @JavascriptInterface
        public boolean isRestAlertActive() {
            return RestAlertService.isAlerting();
        }

        @JavascriptInterface
        public void cancelRestTimer() {
            runOnUiThread(() -> {
                if (!isAppPage()) {
                    return;
                }
                cancelRestAlarm();
            });
        }

        @JavascriptInterface
        public void stopRestAlert() {
            runOnUiThread(() -> {
                foregroundAlertActive = false;
                RestAlertService.stop(MainActivity.this);
                NotificationManager manager = getSystemService(NotificationManager.class);
                if (manager != null) {
                    manager.cancel(REST_NOTIFICATION_ID);
                }
            });
        }

        @JavascriptInterface
        public void setWorkoutForeground(boolean visible) {
            runOnUiThread(() -> {
                workoutPageActive = visible;
                refreshWorkoutForegroundVisible();
            });
        }

        @JavascriptInterface
        public void setForegroundAlertActive(boolean active) {
            foregroundAlertActive = active;
        }

        @JavascriptInterface
        public void vibratePattern(String patternCsv) {
            long[] pattern = parseVibrationCsv(patternCsv);
            if (pattern.length > 0) {
                RestAlertService.triggerVibration(MainActivity.this, pattern);
            }
        }

        @JavascriptInterface
        public void cancelVibration() {
            RestAlertService.cancelVibration(MainActivity.this);
        }
    }

    private boolean handleShowFileChooser(ValueCallback<Uri[]> callback,
            WebChromeClient.FileChooserParams params) {
        finishFileChooser(null, true);
        pendingFilePathCallback = callback;
        boolean imageOnly = isImageOnly(params);
        boolean multiple = params != null
                && params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE;

        if (params != null && params.isCaptureEnabled() && imageOnly && launchCamera()) {
            return true;
        }
        try {
            if (imageOnly && !multiple) {
                pickVisualMediaLauncher.launch(new PickVisualMediaRequest.Builder()
                        .setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE)
                        .build());
                return true;
            }
        } catch (ActivityNotFoundException | SecurityException ignored) {
            // 回退到系统文件选择器。
        }
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(imageOnly ? "image/*" : "*/*");
            if (multiple) {
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            }
            fileChooserLauncher.launch(intent);
        } catch (ActivityNotFoundException | SecurityException e) {
            finishFileChooser(null, true);
        }
        return true;
    }

    private static boolean isImageOnly(WebChromeClient.FileChooserParams params) {
        if (params == null) {
            return false;
        }
        String[] types = params.getAcceptTypes();
        boolean any = false;
        if (types != null) {
            for (String raw : types) {
                if (raw == null) {
                    continue;
                }
                String type = raw.trim().toLowerCase(Locale.ROOT);
                if (type.isEmpty()) {
                    continue;
                }
                any = true;
                boolean image = type.startsWith("image/") || type.equals(".jpg")
                        || type.equals(".jpeg") || type.equals(".png") || type.equals(".webp")
                        || type.equals(".heic") || type.equals(".gif");
                if (!image) {
                    return false;
                }
            }
        }
        return any;
    }

    private boolean launchCamera() {
        try {
            File dir = new File(getCacheDir(), "camera");
            if (!dir.exists() && !dir.mkdirs()) {
                return false;
            }
            long cutoff = System.currentTimeMillis() - 60L * 60L * 1000L;
            File[] old = dir.listFiles();
            if (old != null) {
                for (File f : old) {
                    if (f.lastModified() < cutoff) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
            }
            File photo = File.createTempFile("capture_", ".jpg", dir);
            Uri uri = FileProvider.getUriForFile(
                    this, BuildConfig.APPLICATION_ID + ".fileprovider", photo);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, uri);
            intent.setClipData(ClipData.newRawUri("", uri));
            intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            pendingCameraFile = photo;
            pendingCameraUri = uri;
            cameraCaptureLauncher.launch(intent);
            return true;
        } catch (IOException | ActivityNotFoundException | SecurityException e) {
            discardPendingCamera();
            return false;
        }
    }

    private void discardPendingCamera() {
        if (pendingCameraFile != null) {
            //noinspection ResultOfMethodCallIgnored
            pendingCameraFile.delete();
        }
        pendingCameraFile = null;
        pendingCameraUri = null;
    }

    private void handleCameraCaptureResult(int resultCode, Intent data) {
        Uri[] results = null;
        if (resultCode == RESULT_OK && pendingCameraFile != null
                && pendingCameraFile.length() > 0 && pendingCameraUri != null) {
            results = new Uri[] {pendingCameraUri};
            // 保留临时文件供 WebView 异步读取，下次拍照时清理过期文件。
            pendingCameraFile = null;
            pendingCameraUri = null;
        } else {
            discardPendingCamera();
        }
        finishFileChooser(results, false);
    }

    private void handleFileChooserResult(int resultCode, Intent data) {
        Uri[] results = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                results = new Uri[clip.getItemCount()];
                for (int i = 0; i < results.length; i++) {
                    results[i] = clip.getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                results = new Uri[] {data.getData()};
            }
        }
        finishFileChooser(results, false);
    }

    private void finishFileChooser(Uri[] results, boolean discardCamera) {
        if (discardCamera) {
            discardPendingCamera();
        }
        ValueCallback<Uri[]> callback = pendingFilePathCallback;
        pendingFilePathCallback = null;
        if (callback != null) {
            callback.onReceiveValue(results);
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return;
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED) {
            return;
        }
        if (notificationPermissionRequested) {
            return;
        }
        notificationPermissionRequested = true;
        try {
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS);
        } catch (RuntimeException ignored) {
            // 权限弹窗不可用或被拒绝时，不中断训练计时。
        }
    }

    private void refreshWorkoutForegroundVisible() {
        PowerManager powerManager = getSystemService(PowerManager.class);
        boolean interactive = powerManager == null || powerManager.isInteractive();
        workoutForegroundVisible = activityResumed && workoutPageActive && interactive;
    }

    private void dispatchNativeAlertStateToWeb(boolean alerting) {
        runOnUiThread(() -> {
            if (webView != null && isAppPage()) {
                webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('ji:rest-alert-state',{detail:{active:"
                                + alerting
                                + "}}));",
                        null);
            }
        });
    }

    private void dispatchAppUpdateStateToWeb(String stateJson) {
        runOnUiThread(() -> {
            if (webView != null && isAppPage()) {
                webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('ji:app-update-state',{detail:"
                                + stateJson
                                + "}));",
                        null);
            }
        });
    }

    private void scheduleRestAlarm(
            long endAtEpochMs,
            String exerciseName,
            boolean soundEnabled,
            String preset,
            int volume,
            boolean vibrationEnabled,
            boolean restEndEnabled,
            boolean countdownEnabled,
            int targetSeconds,
            String alertMode,
            int alertDurationSeconds) {
        if ((!soundEnabled && !vibrationEnabled)
                || (!restEndEnabled && !countdownEnabled)
                || endAtEpochMs <= System.currentTimeMillis()) {
            cancelRestAlarm();
            return;
        }
        requestNotificationPermissionIfNeeded();
        RestAlertService.startCountdown(
                this,
                endAtEpochMs,
                exerciseName,
                soundEnabled,
                preset,
                volume,
                vibrationEnabled,
                restEndEnabled,
                countdownEnabled,
                targetSeconds,
                alertMode,
                alertDurationSeconds);
    }

    private void cancelRestAlarm() {
        foregroundAlertActive = false;
        RestAlertService.cancelAll(this);
        NotificationManager notificationManager = getSystemService(NotificationManager.class);
        if (notificationManager != null) {
            notificationManager.cancel(REST_NOTIFICATION_ID);
        }
    }

    private void dismissAnyActiveRestAlert() {
        foregroundAlertActive = false;
        RestAlertService.stop(this);
        NotificationManager notificationManager = getSystemService(NotificationManager.class);
        if (notificationManager != null) {
            notificationManager.cancel(REST_NOTIFICATION_ID);
        }
        if (webView != null) {
            webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('ji:dismiss-rest-alert'));", null);
        }
    }

    private static long[] parseVibrationCsv(String csv) {
        if (csv == null || csv.isEmpty()) {
            return new long[0];
        }
        String[] parts = csv.split(",");
        long[] result = new long[parts.length];
        for (int i = 0; i < parts.length; i++) {
            try {
                result[i] = Math.max(0L, Long.parseLong(parts[i].trim()));
            } catch (NumberFormatException ignored) {
                return new long[0];
            }
        }
        return result;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event != null
                && event.getAction() == KeyEvent.ACTION_DOWN
                && (RestAlertService.isAlerting() || foregroundAlertActive)) {
            int keyCode = event.getKeyCode();
            if (keyCode == KeyEvent.KEYCODE_VOLUME_UP
                    || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN
                    || keyCode == KeyEvent.KEYCODE_VOLUME_MUTE
                    || keyCode == KeyEvent.KEYCODE_HEADSETHOOK) {
                dismissAnyActiveRestAlert();
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    private boolean isAppPage() {
        return isAppUrl(webView == null ? null : webView.getUrl());
    }

    private static boolean isAppUrl(String current) {
        if (current == null) {
            return false;
        }
        Uri appUri = Uri.parse(BuildConfig.START_URL);
        Uri pageUri = Uri.parse(current);
        String appScheme = appUri.getScheme();
        String pageScheme = pageUri.getScheme();
        if (appScheme == null
                || pageScheme == null
                || !("http".equalsIgnoreCase(appScheme) || "https".equalsIgnoreCase(appScheme))
                || !appScheme.equalsIgnoreCase(pageScheme)) {
            return false;
        }
        String appHost = appUri.getHost();
        String pageHost = pageUri.getHost();
        if (appHost == null || pageHost == null || !appHost.equalsIgnoreCase(pageHost)) {
            return false;
        }
        int appPort = getEffectivePort(appUri);
        int pagePort = getEffectivePort(pageUri);
        return appPort != -1 && appPort == pagePort;
    }

    private static int getEffectivePort(Uri uri) {
        int port = uri.getPort();
        if (port != -1) {
            return port;
        }
        String scheme = uri.getScheme();
        if ("https".equalsIgnoreCase(scheme)) {
            return 443;
        }
        if ("http".equalsIgnoreCase(scheme)) {
            return 80;
        }
        return -1;
    }

    private String readSavedPageTheme() {
        SharedPreferences prefs = getSharedPreferences(SHELL_PREFS, MODE_PRIVATE);
        String saved = prefs.getString(KEY_LAST_PAGE_THEME, null);
        return ("light".equals(saved) || "dark".equals(saved)) ? saved : null;
    }

    private void savePageTheme(String theme) {
        SharedPreferences.Editor editor = getSharedPreferences(SHELL_PREFS, MODE_PRIVATE).edit();
        if (theme == null) {
            editor.remove(KEY_LAST_PAGE_THEME);
        } else {
            editor.putString(KEY_LAST_PAGE_THEME, theme);
        }
        editor.apply();
    }

    private boolean isSystemNightMode() {
        return (getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    private boolean isEffectiveDarkTheme() {
        if ("dark".equals(pageTheme)) {
            return true;
        }
        if ("light".equals(pageTheme)) {
            return false;
        }
        return isSystemNightMode();
    }

    private void applyPageAppearance(
            String theme, String baseHex, String topHex, String bottomHex) {
        boolean dark;
        if ("light".equals(theme) || "dark".equals(theme)) {
            pageTheme = theme;
            savePageTheme(theme);
            dark = "dark".equals(theme);
        } else {
            pageTheme = null;
            savePageTheme(null);
            dark = isSystemNightMode();
        }
        int fallback = getColor(dark ? R.color.pageBackgroundDark : R.color.pageBackgroundLight);
        int baseColor = parseOpaqueColor(baseHex, fallback);
        int topColor = parseOpaqueColor(topHex, baseColor);
        int bottomColor = parseOpaqueColor(bottomHex, baseColor);
        applyShellTheme(dark, baseColor, topColor, bottomColor);
    }

    private void applyShellTheme(boolean dark) {
        int background = getColor(dark ? R.color.pageBackgroundDark : R.color.pageBackgroundLight);
        applyShellTheme(dark, background, background, background);
    }

    private void applyShellTheme(boolean dark, int baseColor, int topColor, int bottomColor) {
        getWindow().setBackgroundDrawable(new ColorDrawable(baseColor));
        getWindow().getDecorView().setBackgroundColor(baseColor);
        root.setBackgroundColor(baseColor);
        webView.setBackgroundColor(baseColor);
        if (pullToRefresh != null) {
            pullToRefresh.applyTheme(dark);
        }
        styleErrorView(dark, baseColor);
        boolean lightStatusBar = ColorUtils.calculateLuminance(topColor) >= 0.5;
        boolean lightNavBar = ColorUtils.calculateLuminance(bottomColor) >= 0.5;
        setSystemBarIcons(lightStatusBar, lightNavBar);
        updateTaskDescription(topColor);
    }

    private static int parseOpaqueColor(String hex, int fallback) {
        if (hex == null || hex.length() != 7 || hex.charAt(0) != '#') {
            return fallback;
        }
        try {
            return Color.parseColor(hex) | 0xFF000000;
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }

    @SuppressWarnings("deprecation")
    private void updateTaskDescription(int background) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                setTaskDescription(new ActivityManager.TaskDescription.Builder()
                        .setLabel(getString(R.string.appName))
                        .setPrimaryColor(background)
                        .setBackgroundColor(background)
                        .build());
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                setTaskDescription(new ActivityManager.TaskDescription(
                        getString(R.string.appName), R.mipmap.ic_launcher, background));
            }
        } catch (RuntimeException ignored) {
            // 部分定制系统限制动态更新任务描述时忽略，不影响主界面。
        }
    }

    /**
     * http/https 一律留在应用内，避免退化成浏览器；仅白名单外部协议交给系统处理（如 mailto、tel、微信/支付宝唤起）。
     */
    private boolean openOutsideWebView(Uri uri) {
        if (uri == null) {
            return true;
        }
        String scheme = uri.getScheme();
        if (scheme == null || "http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
            return false;
        }
        String lower = scheme.toLowerCase(Locale.ROOT);
        if (!("mailto".equals(lower) || "tel".equals(lower)
                || "weixin".equals(lower) || "alipays".equals(lower))) {
            return true;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException | SecurityException ignored) {
            // 系统没有对应处理程序或权限受限时保持当前页面。
        }
        return true;
    }

    private View createErrorView() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setPadding(dp(32), dp(32), dp(32), dp(32));

        errorLogo = new ImageView(this);
        errorLogo.setContentDescription(getString(R.string.appName));
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(dp(56), dp(62));
        layout.addView(errorLogo, logoParams);

        errorTitle = new TextView(this);
        errorTitle.setText(R.string.loadErrorTitle);
        errorTitle.setTextSize(20);
        errorTitle.setTypeface(Typeface.DEFAULT_BOLD);
        errorTitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        titleParams.topMargin = dp(24);
        layout.addView(errorTitle, titleParams);

        errorHint = new TextView(this);
        errorHint.setText(R.string.loadErrorHint);
        errorHint.setTextSize(14);
        errorHint.setLineSpacing(0f, 1.35f);
        errorHint.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams hintParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hintParams.topMargin = dp(8);
        layout.addView(errorHint, hintParams);

        errorRetryButton = new Button(this);
        errorRetryButton.setText(R.string.retry);
        errorRetryButton.setAllCaps(false);
        errorRetryButton.setTextSize(15);
        errorRetryButton.setTypeface(Typeface.DEFAULT_BOLD);
        errorRetryButton.setMinHeight(dp(48));
        errorRetryButton.setMinimumHeight(dp(48));
        errorRetryButton.setMinWidth(dp(120));
        errorRetryButton.setMinimumWidth(dp(120));
        errorRetryButton.setPadding(dp(28), 0, dp(28), 0);
        errorRetryButton.setStateListAnimator(null);
        errorRetryButton.setOnClickListener(view -> {
            errorView.setVisibility(View.GONE);
            webView.reload();
        });
        LinearLayout.LayoutParams retryParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(48));
        retryParams.topMargin = dp(28);
        layout.addView(errorRetryButton, retryParams);
        return layout;
    }

    private void styleErrorView(boolean dark, int background) {
        if (errorView == null) {
            return;
        }
        errorView.setBackgroundColor(background);
        errorLogo.setImageResource(dark ? R.drawable.ic_brand_mark_dark : R.drawable.ic_brand_mark_light);
        errorTitle.setTextColor(getColor(dark ? R.color.inkDark : R.color.inkLight));
        errorHint.setTextColor(getColor(dark ? R.color.mutedDark : R.color.mutedLight));

        int buttonBg = getColor(dark ? R.color.inkDark : R.color.inkLight);
        int buttonFg = getColor(dark ? R.color.inkLight : R.color.surfaceLight);
        int rippleColor = getColor(R.color.brandPrimary);

        GradientDrawable pill = new GradientDrawable();
        pill.setShape(GradientDrawable.RECTANGLE);
        pill.setCornerRadius(dp(999));
        pill.setColor(buttonBg);

        errorRetryButton.setTextColor(buttonFg);
        errorRetryButton.setBackground(new RippleDrawable(
                ColorStateList.valueOf(rippleColor), pill, null));
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void setSystemBarIcons(boolean lightStatusBars, boolean lightNavigationBars) {
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(lightStatusBars);
        controller.setAppearanceLightNavigationBars(lightNavigationBars);
    }

    @Override
    protected void onResume() {
        super.onResume();
        activityResumed = true;
        refreshWorkoutForegroundVisible();
        if (pullToRefresh != null) {
            pullToRefresh.setReducedMotion(isReducedMotionEnabled());
        }
        if (RestAlertService.isAlerting()
                && getIntent() != null
                && getIntent().getBooleanExtra(EXTRA_DISMISS_ALERT, false)) {
            dismissAnyActiveRestAlert();
        }
        dispatchNativeAlertStateToWeb(RestAlertService.isAlerting());
    }

    @Override
    protected void onPause() {
        activityResumed = false;
        refreshWorkoutForegroundVisible();
        super.onPause();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (pageTheme == null) {
            applyShellTheme(isSystemNightMode());
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        RestAlertService.setAlertStateListener(null);
        mainHandler.removeCallbacks(splashTimeoutRunnable);
        mainHandler.removeCallbacks(autoUpdateCheckRunnable);
        if (appUpdateManager != null) {
            appUpdateManager.release();
            appUpdateManager = null;
        }
        finishFileChooser(null, true);
        if (pullToRefresh != null) {
            pullToRefresh.release();
            pullToRefresh = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
