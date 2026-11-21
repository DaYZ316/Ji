package app.ji.training;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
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
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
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

    private FrameLayout root;
    private WebView webView;
    private View errorView;
    private String pageTheme;
    private boolean notificationPermissionRequested;
    private final ActivityResultLauncher<String> notificationPermissionLauncher =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(), granted -> {});

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.appBackground));

        webView = new WebView(this);
        webView.setBackgroundColor(getColor(R.color.appBackground));
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        errorView = createErrorView();
        errorView.setVisibility(View.GONE);
        root.addView(errorView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout()
                    | WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        configureWebView();
        RestTimerReceiver.ensureNotificationChannel(this);
        updateSystemBarAppearance();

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
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // 系统滚动条由 WebView 自己绘制，网页 CSS 无法隐藏；页面使用自己的覆盖滚动条。
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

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
            public void onPageFinished(WebView view, String url) {
                webView.evaluateJavascript(THEME_SYNC_SCRIPT, null);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    errorView.setVisibility(View.VISIBLE);
                }
            }
        });
    }

    /**
     * 网页通过 data-theme 报告当前主题；壳层据此统一系统栏与边带颜色。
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

    private void applyPageTheme(String theme) {
        if (!"light".equals(theme) && !"dark".equals(theme)) {
            pageTheme = null;
            updateSystemBarAppearance();
            return;
        }
        pageTheme = theme;
        boolean dark = "dark".equals(theme);
        int background = getColor(dark ? R.color.pageBackgroundDark : R.color.pageBackgroundLight);
        root.setBackgroundColor(background);
        webView.setBackgroundColor(background);
        errorView.setBackgroundColor(background);
        setLightSystemBarIcons(!dark);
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
        layout.setBackgroundColor(getColor(R.color.appBackground));

        TextView title = new TextView(this);
        title.setText(R.string.loadErrorTitle);
        title.setTextSize(18);
        title.setGravity(Gravity.CENTER);
        layout.addView(title);

        TextView hint = new TextView(this);
        hint.setText(R.string.loadErrorHint);
        hint.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams hintParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hintParams.topMargin = dp(8);
        layout.addView(hint, hintParams);

        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setOnClickListener(view -> {
            errorView.setVisibility(View.GONE);
            webView.reload();
        });
        LinearLayout.LayoutParams retryParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        retryParams.topMargin = dp(24);
        layout.addView(retry, retryParams);
        return layout;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    /**
     * 网页报告主题前先跟随系统；网页主题优先，避免边带颜色与网页底色不一致。
     */
    private void updateSystemBarAppearance() {
        if (pageTheme != null) {
            return;
        }
        boolean night = (getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        setLightSystemBarIcons(!night);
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
        updateSystemBarAppearance();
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
