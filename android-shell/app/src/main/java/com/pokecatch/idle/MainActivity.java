package com.pokecatch.idle;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Zero-dependency offline Android shell for PokéCatch Idle (Xiaomi 14 400x890 portrait baseline).
 * Serves assets/web/ via https://appassets.pokecatch.local/ so localStorage persists across updates.
 */
public final class MainActivity extends Activity {

    private static final String VIRTUAL_HOST = "appassets.pokecatch.local";
    private static final String ENTRY_URL = "https://" + VIRTUAL_HOST + "/index.html";

    private WebView webView;
    private long lastBackPressMs = 0L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(Color.parseColor("#0B101B"));
        win.setNavigationBarColor(Color.parseColor("#0B101B"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0B101B"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new LocalAssetWebViewClient());

        setContentView(webView);
        webView.loadUrl(ENTRY_URL);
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
                String mime = guessMime(assetPath);
                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-cache");
                headers.put("Access-Control-Allow-Origin", "*");
                return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, is);
            } catch (Exception e) {
                return null;
            }
        }

        private String guessMime(String path) {
            String p = path.toLowerCase(Locale.US);
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
            if (p.endsWith(".svg")) return "image/svg+xml";
            if (p.endsWith(".json")) return "application/json";
            return "application/octet-stream";
        }
    }
}
