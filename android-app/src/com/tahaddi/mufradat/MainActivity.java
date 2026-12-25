package com.tahaddi.mufradat;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Outline;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Full-screen WebView host activity with an instant native Splash Screen,
 * embedded LAN + UDP discovery server, Android 15+ WindowInsets safe-area support,
 * and dynamic immersive landscape switching for 3D arena games.
 */
public class MainActivity extends Activity {
    private WebView webView;
    private FrameLayout root;
    private View splashOverlay;
    private long launchTimeMs;
    private boolean splashDismissed = false;
    private boolean isImmersiveLandscape = false;
    private long lastBackPressMs = 0;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private class NativeBridge {
        @JavascriptInterface
        public void setFullscreenLandscape(final boolean enabled) {
            mainHandler.post(() -> applyFullscreenLandscape(enabled));
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        launchTimeMs = System.currentTimeMillis();

        final int bgDark = Color.parseColor("#071B18");

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            getWindow().setStatusBarColor(bgDark);
            getWindow().setNavigationBarColor(bgDark);
        }

        // Start embedded LAN HTTP + WebSocket + UDP Discovery server immediately
        int port = LanServerHolder.DEFAULT_PORT;
        try {
            LanHttpWsServer srv = LanServerHolder.ensureStarted(this);
            port = srv.getPort();
        } catch (Exception e) {
            Toast.makeText(this, "تعذر تشغيل السيرفر المحلي: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }

        // Promote to Foreground Service so Hotspot hosting stays active in background
        try {
            Intent svc = new Intent(this, LanServerService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(svc);
            } else {
                startService(svc);
            }
        } catch (Exception ignored) {}

        // Root container with safe-area WindowInsets padding (fixes Android 15 edge-to-edge overlap)
        root = new FrameLayout(this);
        root.setBackgroundColor(bgDark);
        root.setFitsSystemWindows(false);

        webView = new WebView(this);
        webView.setBackgroundColor(bgDark);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setHapticFeedbackEnabled(true);
        webView.setOnLongClickListener(v -> true);
        webView.setLongClickable(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);

        webView.addJavascriptInterface(new NativeBridge(), "AndroidApp");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                scheduleDismissSplash();
            }
        });
        webView.setWebChromeClient(new WebChromeClient());

        root.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Instant Native Splash Screen overlay (zero blank flash on launch!)
        splashOverlay = buildNativeSplashView();
        root.addView(splashOverlay, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Safety fallback to dismiss splash even if WebView callback is delayed
        mainHandler.postDelayed(this::dismissSplashNow, 2600);

        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (isImmersiveLandscape) {
                v.setPadding(0, 0, 0, 0);
                return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? WindowInsets.CONSUMED
                    : insets.consumeSystemWindowInsets();
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            } else {
                v.setPadding(
                    insets.getSystemWindowInsetLeft(),
                    insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(),
                    insets.getSystemWindowInsetBottom()
                );
                return insets.consumeSystemWindowInsets();
            }
        });

        setContentView(root);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController wic = getWindow().getInsetsController();
            if (wic != null) {
                wic.setSystemBarsAppearance(
                    0,
                    WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                );
            }
        }

        root.requestApplyInsets();
        webView.loadUrl("http://127.0.0.1:" + port + "/?native=1");
    }

    @SuppressWarnings("deprecation")
    private void applyFullscreenLandscape(boolean enabled) {
        if (isImmersiveLandscape == enabled) return;
        isImmersiveLandscape = enabled;

        if (enabled) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            if (root != null) root.setPadding(0, 0, 0, 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                WindowInsetsController wic = getWindow().getInsetsController();
                if (wic != null) {
                    wic.hide(WindowInsets.Type.systemBars());
                    wic.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                }
            } else {
                getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                );
            }
        } else {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                WindowInsetsController wic = getWindow().getInsetsController();
                if (wic != null) {
                    wic.show(WindowInsets.Type.systemBars());
                }
            } else {
                getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
            }
            if (root != null) root.requestApplyInsets();
        }
    }

    private View buildNativeSplashView() {
        FrameLayout container = new FrameLayout(this);
        container.setBackgroundColor(Color.parseColor("#071B18"));

        // Bespoke emerald-gold artwork background
        ImageView bgImg = new ImageView(this);
        bgImg.setImageResource(R.drawable.splash_bg);
        bgImg.setScaleType(ImageView.ScaleType.CENTER_CROP);
        bgImg.setAlpha(0.75f);
        container.addView(bgImg, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Soft dark emerald vignette for crisp icon & title contrast
        View scrim = new View(this);
        scrim.setBackgroundColor(Color.parseColor("#66061916"));
        container.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER);

        int iconSize = dp(104);
        int cornerRadius = dp(24);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.ic_launcher);
        logo.setScaleType(ImageView.ScaleType.CENTER_CROP);
        logo.setElevation(dp(12));
        logo.setClipToOutline(true);
        logo.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), cornerRadius);
            }
        });
        LinearLayout.LayoutParams logoLp = new LinearLayout.LayoutParams(iconSize, iconSize);
        logoLp.bottomMargin = dp(18);
        col.addView(logo, logoLp);

        TextView title = new TextView(this);
        title.setText(R.string.app_name);
        title.setTextColor(Color.parseColor("#FCF9F2"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 28);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        title.setShadowLayer(12f, 0f, 3f, Color.parseColor("#AA000000"));
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        titleLp.bottomMargin = dp(22);
        col.addView(title, titleLp);

        ProgressBar spinner = new ProgressBar(this, null, android.R.attr.progressBarStyleSmall);
        spinner.setIndeterminate(true);
        spinner.setIndeterminateTintList(ColorStateList.valueOf(Color.parseColor("#DFB044")));
        col.addView(spinner, new LinearLayout.LayoutParams(dp(28), dp(28)));

        FrameLayout.LayoutParams colLp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        );
        container.addView(col, colLp);
        return container;
    }

    private void scheduleDismissSplash() {
        long elapsed = System.currentTimeMillis() - launchTimeMs;
        long remaining = Math.max(0L, 1150L - elapsed);
        mainHandler.postDelayed(this::dismissSplashNow, remaining);
    }

    private void dismissSplashNow() {
        if (splashDismissed || splashOverlay == null) return;
        splashDismissed = true;
        splashOverlay.animate()
            .alpha(0f)
            .setDuration(380)
            .withEndAction(() -> {
                if (root != null && splashOverlay != null) {
                    root.removeView(splashOverlay);
                    splashOverlay = null;
                }
            })
            .start();
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()
        ));
    }

    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - lastBackPressMs < 2000) {
            super.onBackPressed();
        } else {
            lastBackPressMs = now;
            Toast.makeText(this, "اضغط مرة أخرى للخروج من تحدي المفردات", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        if (isFinishing()) {
            try { stopService(new Intent(this, LanServerService.class)); } catch (Exception ignored) {}
            LanServerHolder.stop();
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
