package app.ji.training;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.ActivityManager;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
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
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.AccelerateDecelerateInterpolator;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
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
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

/**
 * 单 Activity 的 WebView 壳：应用内加载已部署网页，不跳转外部浏览器。
 */
public class MainActivity extends ComponentActivity {

    private static final String THEME_BRIDGE = "JiShell";
    private static final String NATIVE_BRIDGE = "JiNative";
    private static final String SHELL_PREFS = "ji_shell_prefs";
    private static final String KEY_LAST_PAGE_THEME = "last_page_theme";
    private static final long SPLASH_MAX_HOLD_MS = 1800L;
    private static final long SPLASH_EXIT_DURATION_MS = 180L;
    private static final int REST_ALARM_REQUEST_CODE = 1001;
    private static final int REST_NOTIFICATION_ID = RestTimerReceiver.REST_NOTIFICATION_ID;
    // 网页主题可能与系统深色模式不同（站内可单独选择），壳层按网页实际主题取色。
    private static final String THEME_SYNC_SCRIPT =
            "(function(){"
                    + "var send=function(){"
                    + "try{window." + THEME_BRIDGE
                    + ".applyTheme(document.documentElement.dataset.theme||'');}catch(e){}"
                    + "};"
                    + "if(!window.__jiThemeObserver){"
                    + "window.__jiThemeObserver=new MutationObserver(send);"
                    + "window.__jiThemeObserver.observe(document.documentElement,"
                    + "{attributes:true,attributeFilter:['data-theme']});"
                    + "}"
                    + "send();"
                    + "})();";

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable splashTimeoutRunnable = this::markFirstContentReady;
    private volatile boolean firstContentReady;

    private FrameLayout root;
    private WebView webView;
    private View errorView;
    private ImageView errorLogo;
    private TextView errorTitle;
    private TextView errorHint;
    private Button errorRetryButton;
    private String pageTheme;
    private boolean notificationPermissionRequested;
    private final ActivityResultLauncher<String> notificationPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {});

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

        webView = new WebView(this);
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        errorView = createErrorView();
        errorView.setVisibility(View.GONE);
        root.addView(errorView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            // 包含状态栏、导航/手势栏、刘海/挖孔与曲面瀑布屏安全区及输入法，
            // 外围弧度/安全边带由 Window 与 root 以当前主题底色统一铺满。
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout()
                    | WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        configureWebView();
        RestTimerReceiver.ensureNotificationChannel(this);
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

        // 系统滚动条与过度滚动光晕由 WebView 自己绘制，网页 CSS 无法去除；页面使用自有样式。
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, true);

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        webView.addJavascriptInterface(new ThemeBridge(), THEME_BRIDGE);
        webView.addJavascriptInterface(new NativeBridge(), NATIVE_BRIDGE);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutsideWebView(request.getUrl());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                errorView.setVisibility(View.GONE);
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                markFirstContentReady();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                markFirstContentReady();
                webView.evaluateJavascript(THEME_SYNC_SCRIPT, null);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    markFirstContentReady();
                    errorView.setVisibility(View.VISIBLE);
                }
            }
        });
    }

    /**
     * 网页通过 data-theme 报告当前主题；壳层据此统一窗口、弧度边带与系统栏颜色。
     */
    private final class ThemeBridge {
        @JavascriptInterface
        public void applyTheme(String theme) {
            runOnUiThread(() -> {
                if (isAppPage()) {
                    applyPageTheme(theme);
                }
            });
        }
    }

    /**
     * 网页通过 JiNative 桥接原生组间休息闹钟与通知能力。
     */
    private final class NativeBridge {
        @JavascriptInterface
        public void scheduleRestTimer(long endAtEpochMs, String exerciseName) {
            runOnUiThread(() -> {
                if (!isAppPage()) {
                    return;
                }
                scheduleRestAlarm(endAtEpochMs, exerciseName);
            });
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

    private void scheduleRestAlarm(long endAtEpochMs, String exerciseName) {
        cancelPendingRestAlarm();
        if (endAtEpochMs <= System.currentTimeMillis()) {
            return;
        }
        requestNotificationPermissionIfNeeded();
        AlarmManager alarmManager = getSystemService(AlarmManager.class);
        if (alarmManager == null) {
            return;
        }
        PendingIntent pendingIntent =
                buildRestAlarmIntent(exerciseName, PendingIntent.FLAG_UPDATE_CURRENT);
        if (pendingIntent == null) {
            return;
        }
        boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || alarmManager.canScheduleExactAlarms();
        if (canExact) {
            try {
                alarmManager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP, endAtEpochMs, pendingIntent);
            } catch (SecurityException ignored) {
                alarmManager.setAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP, endAtEpochMs, pendingIntent);
            }
        } else {
            alarmManager.setAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP, endAtEpochMs, pendingIntent);
        }
    }

    private void cancelRestAlarm() {
        cancelPendingRestAlarm();
        NotificationManager notificationManager = getSystemService(NotificationManager.class);
        if (notificationManager != null) {
            notificationManager.cancel(REST_NOTIFICATION_ID);
        }
    }

    private void cancelPendingRestAlarm() {
        PendingIntent existing = buildRestAlarmIntent("", PendingIntent.FLAG_NO_CREATE);
        if (existing == null) {
            return;
        }
        AlarmManager alarmManager = getSystemService(AlarmManager.class);
        if (alarmManager != null) {
            alarmManager.cancel(existing);
        }
        existing.cancel();
    }

    private PendingIntent buildRestAlarmIntent(String exerciseName, int flags) {
        Intent intent = new Intent(this, RestTimerReceiver.class);
        intent.setAction(RestTimerReceiver.ACTION_REST_TIMER_EXPIRED);
        intent.putExtra(
                RestTimerReceiver.EXTRA_EXERCISE_NAME,
                exerciseName == null ? "" : exerciseName);
        return PendingIntent.getBroadcast(
                this,
                REST_ALARM_REQUEST_CODE,
                intent,
                flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private boolean isAppPage() {
        String current = webView == null ? null : webView.getUrl();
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

    private void applyPageTheme(String theme) {
        if (!"light".equals(theme) && !"dark".equals(theme)) {
            pageTheme = null;
            savePageTheme(null);
            applyShellTheme(isSystemNightMode());
            return;
        }
        pageTheme = theme;
        savePageTheme(theme);
        applyShellTheme("dark".equals(theme));
    }

    private void applyShellTheme(boolean dark) {
        int background = getColor(dark ? R.color.pageBackgroundDark : R.color.pageBackgroundLight);
        getWindow().setBackgroundDrawable(new ColorDrawable(background));
        getWindow().getDecorView().setBackgroundColor(background);
        root.setBackgroundColor(background);
        webView.setBackgroundColor(background);
        styleErrorView(dark, background);
        setLightSystemBarIcons(!dark);
        updateTaskDescription(background);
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
     * http/https 一律留在应用内，避免退化成浏览器；其他协议交给系统处理（如 mailto、tel）。
     */
    private boolean openOutsideWebView(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null || "http".equals(scheme) || "https".equals(scheme)) {
            return false;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // 系统没有对应处理程序时保持当前页面。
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

    private void setLightSystemBarIcons(boolean light) {
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(light);
        controller.setAppearanceLightNavigationBars(light);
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
        mainHandler.removeCallbacks(splashTimeoutRunnable);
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
