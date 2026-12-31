package com.pokecatch.idle;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import com.pokecatch.idle.updater.AppUpdateHelper;
import com.pokecatch.idle.updater.AppUpdater;

import org.json.JSONObject;

import java.io.File;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Zero-dependency offline Android shell for PokéCatch Idle (Xiaomi 14 400x890 portrait baseline):
 * - Serves assets/web/ via https://appassets.pokecatch.local/ so localStorage persists across updates
 * - Exposes window.PokeNativeUpdater JS bridge wired to AppUpdater
 */
public final class MainActivity extends Activity {

    private static final String VIRTUAL_HOST = "appassets.pokecatch.local";
    private static final String ENTRY_URL = "https://" + VIRTUAL_HOST + "/index.html";

    private WebView webView;
    private AppUpdater updater;
    private AppUpdateHelper.UpdateInfo latestInfo;
    private String latestVersionUrl = "";
    private File pendingInstallApk = null;
    private long lastBackPressMs = 0L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(Color.parseColor("#0B101B"));
        win.setNavigationBarColor(Color.parseColor("#0B101B"));

        updater = new AppUpdater(this);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0B101B"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setCacheMode(WebSettings.LOAD_NO_CACHE);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);

        webView.addJavascriptInterface(new NativeUpdaterBridge(), "PokeNativeUpdater");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new LocalAssetWebViewClient());

        setContentView(webView);
        webView.clearCache(true);
        webView.loadUrl(ENTRY_URL + "?v=" + updater.getCurrentVersionCode());
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pendingInstallApk != null && pendingInstallApk.exists()) {
            File apk = pendingInstallApk;
            pendingInstallApk = null;
            boolean launched = updater.launchInstallerOrRequestPermission(this, apk);
            if (!launched) {
                emitUpdateEvent("permission_needed", "请授予「安装未知应用」权限后再次点击安装");
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBackPressMs < 1800) {
            finish();
        } else {
            lastBackPressMs = now;
            Toast.makeText(this, "再按一次退出宝可梦远征（后台自动计算8小时离线收益）", Toast.LENGTH_SHORT).show();
        }
    }

    private void emitUpdateEvent(final String type, final Object payload) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (webView == null) return;
                try {
                    JSONObject obj = new JSONObject();
                    obj.put("type", type);
                    obj.put("payload", payload);
                    String js = "window.__pokeUpdateEvent && window.__pokeUpdateEvent(" + obj.toString() + ");";
                    webView.evaluateJavascript(js, null);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private final class NativeUpdaterBridge {
        @JavascriptInterface
        public String getAppInfo() {
            try {
                JSONObject o = new JSONObject();
                o.put("isNative", true);
                o.put("versionCode", updater.getCurrentVersionCode());
                o.put("versionName", updater.getCurrentVersionName());
                o.put("source", updater.getUpdateSource());
                o.put("defaultSource", AppUpdateHelper.DEFAULT_OWNER + "/" + AppUpdateHelper.DEFAULT_REPO);
                o.put("hasToken", !updater.getUpdateToken().isEmpty());
                return o.toString();
            } catch (Exception e) {
                return "{\"isNative\":true,\"versionCode\":1,\"versionName\":\"1.0.0\"}";
            }
        }

        @JavascriptInterface
        public void saveConfig(String source, String token) {
            updater.saveUpdateConfig(source, token);
        }

        @JavascriptInterface
        public void checkUpdate() {
            updater.checkUpdateAsync(new AppUpdater.CheckCallback() {
                @Override
                public void onComplete(AppUpdater.CheckResult res) {
                    try {
                        JSONObject p = new JSONObject();
                        p.put("success", res.success);
                        p.put("hasUpdate", res.hasUpdate);
                        p.put("currentVersionCode", res.currentVersionCode);
                        p.put("currentVersionName", res.currentVersionName);
                        p.put("sourceLabel", res.sourceLabel);
                        p.put("errorMessage", res.errorMessage);
                        if (res.info != null) {
                            latestInfo = res.info;
                            latestVersionUrl = res.activeVersionUrl;
                            JSONObject info = new JSONObject();
                            info.put("versionCode", res.info.versionCode);
                            info.put("versionName", res.info.versionName);
                            info.put("sizeBytes", res.info.sizeBytes);
                            info.put("sizeText", AppUpdateHelper.formatBytes(res.info.sizeBytes));
                            info.put("updatedAt", res.info.updatedAt);
                            info.put("changelog", res.info.changelog);
                            p.put("info", info);
                        }
                        emitUpdateEvent("check_result", p);
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void downloadAndInstall() {
            if (latestInfo == null) {
                emitUpdateEvent("download_error", "请先检查更新获取最新版本信息");
                return;
            }
            updater.downloadApkAsync(latestInfo, latestVersionUrl, new AppUpdater.DownloadCallback() {
                @Override
                public void onProgress(int percent, String statusText) {
                    try {
                        JSONObject p = new JSONObject();
                        p.put("percent", percent);
                        p.put("statusText", statusText);
                        emitUpdateEvent("download_progress", p);
                    } catch (Exception ignored) {
                    }
                }

                @Override
                public void onComplete(AppUpdater.DownloadResult res) {
                    if (!res.success || res.apkFile == null) {
                        emitUpdateEvent("download_error", res.errorMessage);
                        return;
                    }
                    emitUpdateEvent("download_complete", "校验通过，正在调起系统安装器...");
                    boolean launched = updater.launchInstallerOrRequestPermission(MainActivity.this, res.apkFile);
                    if (!launched) {
                        pendingInstallApk = res.apkFile;
                        emitUpdateEvent("permission_needed", "请先开启「允许安装未知应用」权限，返回后将自动继续安装");
                    }
                }
            });
        }
    }

    private final class LocalAssetWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || !VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                return super.shouldInterceptRequest(view, request);
            }
            String path = uri.getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) {
                path = "/index.html";
            }
            String assetPath = "web" + path;
            try {
                InputStream is = getAssets().open(assetPath);
                String mime = guessMime(path);
                String encoding = (mime.startsWith("image/") || mime.startsWith("font/") || mime.equals("application/octet-stream"))
                        ? null
                        : "UTF-8";
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store, no-cache, must-revalidate");
                headers.put("Access-Control-Allow-Origin", "*");
                return new WebResourceResponse(mime, encoding, 200, "OK", headers, is);
            } catch (Exception e) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
        }

        private String guessMime(String path) {
            String p = path.toLowerCase(Locale.US);
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
            if (p.endsWith(".svg")) return "image/svg+xml";
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
            if (p.endsWith(".webp")) return "image/webp";
            if (p.endsWith(".woff2")) return "font/woff2";
            return "application/octet-stream";
        }
    }
}
