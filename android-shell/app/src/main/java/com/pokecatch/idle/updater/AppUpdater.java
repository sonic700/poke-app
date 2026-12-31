package com.pokecatch.idle.updater;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import com.pokecatch.idle.updater.AppUpdateHelper.UpdateInfo;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * In-app OTA APK updater:
 * multi-mirror failover -> SHA-256 verification -> Android 8+ FileProvider in-place install.
 */
public final class AppUpdater {

    private static final String PREFS_NAME = "poke_catch_updater_prefs";
    private static final String KEY_SOURCE = "update_source";
    private static final String KEY_TOKEN = "update_token";

    private static final int CONNECT_TIMEOUT_MS = 5500;
    private static final int READ_TIMEOUT_MS = 18000;
    private static final int MAX_REDIRECTS = 4;
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    public interface CheckCallback {
        void onComplete(CheckResult result);
    }

    public interface DownloadCallback {
        void onProgress(int percent, String statusText);
        void onComplete(DownloadResult result);
    }

    public static final class CheckResult {
        public final boolean success;
        public final boolean hasUpdate;
        public final int currentVersionCode;
        public final String currentVersionName;
        public final UpdateInfo info;
        public final String activeVersionUrl;
        public final String sourceLabel;
        public final String errorMessage;

        public CheckResult(boolean success, boolean hasUpdate, int currentVersionCode,
                           String currentVersionName, UpdateInfo info, String activeVersionUrl,
                           String sourceLabel, String errorMessage) {
            this.success = success;
            this.hasUpdate = hasUpdate;
            this.currentVersionCode = currentVersionCode;
            this.currentVersionName = currentVersionName != null ? currentVersionName : "";
            this.info = info;
            this.activeVersionUrl = activeVersionUrl != null ? activeVersionUrl : "";
            this.sourceLabel = sourceLabel != null ? sourceLabel : "";
            this.errorMessage = errorMessage != null ? errorMessage : "";
        }
    }

    public static final class DownloadResult {
        public final boolean success;
        public final File apkFile;
        public final String sourceLabel;
        public final String errorMessage;

        public DownloadResult(boolean success, File apkFile, String sourceLabel, String errorMessage) {
            this.success = success;
            this.apkFile = apkFile;
            this.sourceLabel = sourceLabel != null ? sourceLabel : "";
            this.errorMessage = errorMessage != null ? errorMessage : "";
        }
    }

    private final Context appContext;
    private final SharedPreferences prefs;
    private final Handler mainHandler;

    public AppUpdater(Context context) {
        this.appContext = context.getApplicationContext();
        this.prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        this.mainHandler = new Handler(Looper.getMainLooper());
    }

    public String getUpdateSource() {
        return prefs.getString(KEY_SOURCE, "");
    }

    public String getUpdateToken() {
        return prefs.getString(KEY_TOKEN, "");
    }

    public void saveUpdateConfig(String source, String token) {
        prefs.edit()
                .putString(KEY_SOURCE, source != null ? source.trim() : "")
                .putString(KEY_TOKEN, token != null ? token.trim() : "")
                .apply();
    }

    public int getCurrentVersionCode() {
        try {
            PackageInfo pi = appContext.getPackageManager().getPackageInfo(appContext.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return (int) pi.getLongVersionCode();
            }
            //noinspection deprecation
            return pi.versionCode;
        } catch (Exception e) {
            return 1;
        }
    }

    public String getCurrentVersionName() {
        try {
            PackageInfo pi = appContext.getPackageManager().getPackageInfo(appContext.getPackageName(), 0);
            return pi.versionName != null ? pi.versionName : "1.0.0";
        } catch (Exception e) {
            return "1.0.0";
        }
    }

    public void checkUpdateAsync(final CheckCallback callback) {
        final String source = getUpdateSource();
        final String token = getUpdateToken();
        final int curCode = getCurrentVersionCode();
        final String curName = getCurrentVersionName();

        EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                final CheckResult res = checkBlocking(source, token, curCode, curName);
                if (callback != null) {
                    mainHandler.post(new Runnable() {
                        @Override public void run() { callback.onComplete(res); }
                    });
                }
            }
        });
    }

    private CheckResult checkBlocking(String customSource, String token, int curCode, String curName) {
        List<String> urls = AppUpdateHelper.buildCandidateVersionUrls(customSource, token);
        StringBuilder errs = new StringBuilder();
        CheckResult bestResult = null;
        long epochSec = System.currentTimeMillis() / 1000L;
        for (String url : urls) {
            String label = AppUpdateHelper.classifyMirrorLabel(url);
            String requestUrl = url;
            if (!AppUpdateHelper.isGithubApiUrl(url)) {
                requestUrl = url + (url.indexOf('?') >= 0 ? "&ts=" : "?ts=") + epochSec;
            }
            try {
                String body = httpGetText(requestUrl, token);
                UpdateInfo info = AppUpdateHelper.parseVersionJson(body);
                boolean hasUpdate = info.isNewerThan(curCode);
                CheckResult res = new CheckResult(true, hasUpdate, curCode, curName, info, url, label, "");
                if (hasUpdate) {
                    return res;
                }
                if (bestResult == null || bestResult.info == null || info.versionCode > bestResult.info.versionCode) {
                    bestResult = res;
                }
            } catch (Exception e) {
                if (errs.length() > 0) errs.append('\n');
                errs.append("• ").append(label).append("：").append(e.getMessage());
            }
        }
        if (bestResult != null) {
            return bestResult;
        }
        return new CheckResult(false, false, curCode, curName, null, "", "",
                "无法连接更新源：\n" + errs.toString());
    }

    public void downloadApkAsync(final UpdateInfo info, final String activeVersionUrl,
                                 final DownloadCallback callback) {
        final String source = getUpdateSource();
        final String token = getUpdateToken();
        EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                final DownloadResult res = downloadBlocking(info, activeVersionUrl, source, token, callback);
                if (callback != null) {
                    mainHandler.post(new Runnable() {
                        @Override public void run() { callback.onComplete(res); }
                    });
                }
            }
        });
    }

    private DownloadResult downloadBlocking(UpdateInfo info, String activeVersionUrl,
                                            String customSource, String token,
                                            DownloadCallback callback) {
        File dir = ApkFileProvider.getUpdatesDir(appContext);
        File[] oldFiles = dir.listFiles();
        if (oldFiles != null) {
            for (File f : oldFiles) {
                if (f.isFile() && f.getName().endsWith(".apk")) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
        }
        File target = new File(dir, "pokecatch_update_v" + info.versionCode + ".apk");
        File tmp = new File(dir, "pokecatch_update_v" + info.versionCode + ".tmp");

        List<String> urls = AppUpdateHelper.buildCandidateApkUrls(activeVersionUrl, info, customSource, token);
        StringBuilder errs = new StringBuilder();

        for (int i = 0; i < urls.size(); i++) {
            String url = urls.get(i);
            String label = AppUpdateHelper.classifyMirrorLabel(url);
            postProgress(callback, 0, "正在从 " + label + " 下载 v" + info.versionName + "...");
            try {
                downloadToFile(url, token, tmp, info.sizeBytes, label, callback);
                postProgress(callback, 100, "正在校验安装包 SHA-256...");
                if (!AppUpdateHelper.verifyFileSha256(tmp, info.sha256)) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                    throw new IOException("SHA-256 校验不匹配（可能 CDN 缓存未刷新）");
                }
                if (target.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    target.delete();
                }
                if (!tmp.renameTo(target)) {
                    throw new IOException("重命名临时安装包失败");
                }
                return new DownloadResult(true, target, label, "");
            } catch (Exception e) {
                if (tmp.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                }
                if (errs.length() > 0) errs.append('\n');
                errs.append("• ").append(label).append("：").append(e.getMessage());
            }
        }
        return new DownloadResult(false, null, "", "所有更新源下载失败：\n" + errs.toString());
    }

    public boolean launchInstallerOrRequestPermission(Activity activity, File apkFile) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !activity.getPackageManager().canRequestPackageInstalls()) {
            Intent perm = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + activity.getPackageName()));
            activity.startActivity(perm);
            return false;
        }
        Uri contentUri = ApkFileProvider.getUriForApk(activity, apkFile);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(contentUri, ApkFileProvider.APK_MIME);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        activity.startActivity(intent);
        return true;
    }

    private String httpGetText(String urlStr, String token) throws IOException {
        HttpURLConnection conn = openWithRedirects(urlStr, token, false);
        try {
            try (InputStream is = conn.getInputStream()) {
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) != -1) {
                    bos.write(buf, 0, n);
                }
                return new String(bos.toByteArray(), StandardCharsets.UTF_8);
            }
        } finally {
            conn.disconnect();
        }
    }

    private void downloadToFile(String urlStr, String token, File outFile, long expectedBytes,
                                String label, DownloadCallback callback) throws IOException {
        HttpURLConnection conn = openWithRedirects(urlStr, token, true);
        try {
            long total = conn.getContentLengthLong();
            if (total <= 0) total = expectedBytes;
            try (InputStream is = conn.getInputStream();
                 FileOutputStream fos = new FileOutputStream(outFile, false)) {
                byte[] buf = new byte[16384];
                long done = 0;
                int lastPct = -1;
                int n;
                while ((n = is.read(buf)) != -1) {
                    fos.write(buf, 0, n);
                    done += n;
                    int pct = total > 0 ? (int) Math.min(99, (done * 100L) / total) : 0;
                    if (pct != lastPct) {
                        lastPct = pct;
                        String sizeStr = AppUpdateHelper.formatBytes(done)
                                + (total > 0 ? " / " + AppUpdateHelper.formatBytes(total) : "");
                        postProgress(callback, pct, label + " 下载中 " + pct + "% (" + sizeStr + ")");
                    }
                }
                fos.flush();
            }
        } finally {
            conn.disconnect();
        }
    }

    private HttpURLConnection openWithRedirects(String urlStr, String token, boolean binary) throws IOException {
        String current = urlStr;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            URL url = new URL(current);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setUseCaches(false);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("User-Agent", "PokeCatchIdle/" + getCurrentVersionName());
            conn.setRequestProperty("Cache-Control", "no-cache");
            conn.setRequestProperty("Pragma", "no-cache");

            if (token != null && !token.trim().isEmpty() && AppUpdateHelper.isGithubAuthHost(current)) {
                conn.setRequestProperty("Authorization", "Bearer " + token.trim());
            }
            if (AppUpdateHelper.isGithubApiUrl(current)) {
                conn.setRequestProperty("Accept", "application/vnd.github.raw+json");
                conn.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
            } else if (!binary) {
                conn.setRequestProperty("Accept", "application/json, text/plain, */*");
            }

            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.trim().isEmpty()) throw new IOException("重定向缺少 Location");
                current = new URL(url, loc).toString();
                continue;
            }
            if (code >= 200 && code < 300) {
                return conn;
            }
            String msg = conn.getResponseMessage();
            conn.disconnect();
            throw new IOException("HTTP " + code + (msg != null && !msg.isEmpty() ? " " + msg : ""));
        }
        throw new IOException("重定向次数过多");
    }

    private void postProgress(final DownloadCallback cb, final int pct, final String msg) {
        if (cb == null) return;
        mainHandler.post(new Runnable() {
            @Override public void run() { cb.onProgress(pct, msg); }
        });
    }
}
