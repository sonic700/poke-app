package com.pokecatch.idle.updater;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Multi-mirror GitHub OTA update helper (GitHub Raw, jsDelivr CDN, GitHub Pages, or GitHub API + Token)
 * with SHA-256 verification.
 */
public final class AppUpdateHelper {

    public static final String DEFAULT_OWNER = "sonic700";
    public static final String DEFAULT_REPO = "poke-app";
    public static final String DEFAULT_BRANCH = "main";
    public static final String DEFAULT_VERSION_PATH = "app/version.json";
    public static final String DEFAULT_APK_PATH = "app/PokeCatchIdle-latest.apk";

    private AppUpdateHelper() {}

    public static final class UpdateInfo {
        public final int versionCode;
        public final String versionName;
        public final String apkFile;
        public final String apkUrl;
        public final String sha256;
        public final long sizeBytes;
        public final String updatedAt;
        public final String changelog;

        public UpdateInfo(int versionCode, String versionName, String apkFile, String apkUrl,
                          String sha256, long sizeBytes, String updatedAt, String changelog) {
            this.versionCode = versionCode;
            this.versionName = versionName != null ? versionName.trim() : "";
            this.apkFile = apkFile != null ? apkFile.trim() : "";
            this.apkUrl = apkUrl != null ? apkUrl.trim() : "";
            this.sha256 = sha256 != null ? sha256.trim().toLowerCase(Locale.US) : "";
            this.sizeBytes = Math.max(0L, sizeBytes);
            this.updatedAt = updatedAt != null ? updatedAt.trim() : "";
            this.changelog = changelog != null ? changelog.trim() : "";
        }

        public boolean isNewerThan(int currentVersionCode) {
            return versionCode > currentVersionCode;
        }
    }

    public static UpdateInfo parseVersionJson(String jsonText) {
        if (jsonText == null || jsonText.trim().isEmpty()) {
            throw new IllegalArgumentException("版本信息为空");
        }
        try {
            JSONObject o = new JSONObject(jsonText.trim());
            int vc = o.optInt("versionCode", 0);
            String vn = o.optString("versionName", "").trim();
            if (vc <= 0 || vn.isEmpty()) {
                throw new IllegalArgumentException("version.json 缺少有效 versionCode/versionName");
            }
            return new UpdateInfo(
                    vc,
                    vn,
                    o.optString("apkFile", DEFAULT_APK_PATH).trim(),
                    o.optString("apkUrl", "").trim(),
                    o.optString("sha256", "").trim(),
                    o.optLong("sizeBytes", 0L),
                    o.optString("updatedAt", "").trim(),
                    o.optString("changelog", "").trim()
            );
        } catch (JSONException e) {
            throw new IllegalArgumentException("version.json 解析失败：" + e.getMessage(), e);
        }
    }

    public static List<String> buildCandidateVersionUrls(String customSource, String token) {
        String trimmed = customSource == null ? "" : customSource.trim();
        boolean hasToken = token != null && !token.trim().isEmpty();

        if (trimmed.isEmpty()) {
            return buildGithubMirrors(DEFAULT_OWNER, DEFAULT_REPO, DEFAULT_BRANCH, DEFAULT_VERSION_PATH, hasToken);
        }

        if (trimmed.startsWith("https://github.com/") || trimmed.startsWith("http://github.com/")) {
            String rest = trimmed.replaceFirst("^https?://github\\.com/", "");
            int q = rest.indexOf('?');
            if (q >= 0) rest = rest.substring(0, q);
            if (rest.endsWith(".git")) rest = rest.substring(0, rest.length() - 4);
            while (rest.endsWith("/")) rest = rest.substring(0, rest.length() - 1);
            String[] parts = rest.split("/");
            if (parts.length >= 2) {
                String branch = DEFAULT_BRANCH;
                if (parts.length >= 4 && ("tree".equals(parts[2]) || "blob".equals(parts[2]))) {
                    branch = parts[3];
                }
                return buildGithubMirrors(parts[0], parts[1], branch, DEFAULT_VERSION_PATH, hasToken);
            }
        }

        if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
            List<String> direct = new ArrayList<>();
            if (trimmed.endsWith(".json")) {
                direct.add(trimmed);
            } else if (trimmed.endsWith("/")) {
                direct.add(trimmed + DEFAULT_VERSION_PATH);
            } else {
                direct.add(trimmed + "/" + DEFAULT_VERSION_PATH);
            }
            return direct;
        }

        // Shorthand: owner/repo
        String clean = trimmed;
        while (clean.startsWith("/")) clean = clean.substring(1);
        while (clean.endsWith("/")) clean = clean.substring(0, clean.length() - 1);
        String[] segs = clean.split("/");
        if (segs.length >= 2) {
            return buildGithubMirrors(segs[0], segs[1], DEFAULT_BRANCH, DEFAULT_VERSION_PATH, hasToken);
        }

        return buildGithubMirrors(DEFAULT_OWNER, DEFAULT_REPO, DEFAULT_BRANCH, DEFAULT_VERSION_PATH, hasToken);
    }

    public static List<String> buildCandidateApkUrls(String activeVersionUrl, UpdateInfo info,
                                                     String customSource, String token) {
        List<String> out = new ArrayList<>();
        if (info != null && info.apkUrl != null
                && (info.apkUrl.startsWith("https://") || info.apkUrl.startsWith("http://"))) {
            out.add(info.apkUrl);
        }
        String relFile = (info != null && !info.apkFile.isEmpty()) ? info.apkFile : DEFAULT_APK_PATH;
        // Prefer jsDelivr CDN mirrors FIRST for versioned APK downloads (unique filename = never stale!)
        List<String> allMirrors = new ArrayList<>();
        if (activeVersionUrl != null && !activeVersionUrl.isEmpty()) {
            String primary = resolveRepoRelativeUrl(activeVersionUrl, relFile);
            if (!primary.isEmpty()) allMirrors.add(primary);
        }
        for (String vUrl : buildCandidateVersionUrls(customSource, token)) {
            String u = resolveRepoRelativeUrl(vUrl, relFile);
            if (!u.isEmpty() && !allMirrors.contains(u)) allMirrors.add(u);
        }
        for (String u : allMirrors) {
            if (u.contains("jsdelivr.net") && !out.contains(u)) out.add(u);
        }
        String[] ghSpec = extractGithubSpec(customSource);
        if (ghSpec != null && !(relFile.startsWith("https://") || relFile.startsWith("http://"))) {
            String cleanRel = relFile;
            while (cleanRel.startsWith("/")) cleanRel = cleanRel.substring(1);
            String webRawUrl = "https://github.com/" + ghSpec[0] + "/" + ghSpec[1]
                    + "/raw/" + ghSpec[2] + "/" + cleanRel;
            if (!out.contains(webRawUrl)) out.add(webRawUrl);
        }
        for (String u : allMirrors) {
            if (!out.contains(u)) out.add(u);
        }
        return out;
    }

    private static String[] extractGithubSpec(String customSource) {
        String trimmed = customSource == null ? "" : customSource.trim();
        if (trimmed.isEmpty()) {
            return new String[]{DEFAULT_OWNER, DEFAULT_REPO, DEFAULT_BRANCH};
        }
        if (trimmed.startsWith("https://github.com/") || trimmed.startsWith("http://github.com/")) {
            String rest = trimmed.replaceFirst("^https?://github\\.com/", "");
            int q = rest.indexOf('?');
            if (q >= 0) rest = rest.substring(0, q);
            if (rest.endsWith(".git")) rest = rest.substring(0, rest.length() - 4);
            while (rest.endsWith("/")) rest = rest.substring(0, rest.length() - 1);
            String[] parts = rest.split("/");
            if (parts.length >= 2) {
                String branch = DEFAULT_BRANCH;
                if (parts.length >= 4 && ("tree".equals(parts[2]) || "blob".equals(parts[2]))) {
                    branch = parts[3];
                }
                return new String[]{parts[0], parts[1], branch};
            }
        }
        if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
            return null;
        }
        String clean = trimmed;
        while (clean.startsWith("/")) clean = clean.substring(1);
        while (clean.endsWith("/")) clean = clean.substring(0, clean.length() - 1);
        String[] segs = clean.split("/");
        if (segs.length >= 2) {
            return new String[]{segs[0], segs[1], DEFAULT_BRANCH};
        }
        return new String[]{DEFAULT_OWNER, DEFAULT_REPO, DEFAULT_BRANCH};
    }

    private static List<String> buildGithubMirrors(String owner, String repo, String branch,
                                                   String relPath, boolean hasToken) {
        List<String> urls = new ArrayList<>();
        String apiUrl = "https://api.github.com/repos/" + owner + "/" + repo
                + "/contents/" + relPath + "?ref=" + branch;
        String rawUrl = "https://raw.githubusercontent.com/" + owner + "/" + repo
                + "/" + branch + "/" + relPath;
        String cdnUrl = "https://cdn.jsdelivr.net/gh/" + owner + "/" + repo
                + "@" + branch + "/" + relPath;
        String fastlyCdnUrl = "https://fastly.jsdelivr.net/gh/" + owner + "/" + repo
                + "@" + branch + "/" + relPath;
        String pagesUrl = "https://" + owner.toLowerCase(Locale.US) + ".github.io/" + repo
                + "/" + relPath;

        if (hasToken) {
            urls.add(apiUrl);
            urls.add(rawUrl);
        } else {
            // Query GitHub API & Raw first for version.json so updates appear immediately without CDN @main lag
            urls.add(apiUrl);
            urls.add(rawUrl);
            urls.add(fastlyCdnUrl);
            urls.add(cdnUrl);
            urls.add(pagesUrl);
        }
        return urls;
    }

    public static String resolveRepoRelativeUrl(String versionUrl, String relPath) {
        if (relPath == null || relPath.trim().isEmpty()) return "";
        String cleanRel = relPath.trim();
        if (cleanRel.startsWith("https://") || cleanRel.startsWith("http://")) return cleanRel;
        while (cleanRel.startsWith("/")) cleanRel = cleanRel.substring(1);

        String base = versionUrl == null ? "" : versionUrl.trim();
        int hashIdx = base.indexOf('#');
        if (hashIdx >= 0) base = base.substring(0, hashIdx);
        String query = "";
        int qIdx = base.indexOf('?');
        if (qIdx >= 0) {
            String rawQuery = base.substring(qIdx);
            base = base.substring(0, qIdx);
            if (isGithubApiUrl(base)) {
                for (String param : rawQuery.substring(1).split("&")) {
                    if (param.startsWith("ref=") && param.length() > 4) {
                        query = "?" + param;
                        break;
                    }
                }
            }
        }
        if (base.endsWith("/" + DEFAULT_VERSION_PATH)) {
            String root = base.substring(0, base.length() - DEFAULT_VERSION_PATH.length());
            return root + cleanRel + query;
        }
        int slash = base.lastIndexOf('/');
        String dir = slash >= 0 ? base.substring(0, slash + 1) : "";
        return dir + cleanRel + query;
    }

    public static boolean isGithubApiUrl(String url) {
        return url != null && url.startsWith("https://api.github.com/");
    }

    public static boolean isGithubAuthHost(String url) {
        return url != null && (url.startsWith("https://api.github.com/")
                || url.startsWith("https://raw.githubusercontent.com/"));
    }

    public static String classifyMirrorLabel(String url) {
        if (url == null || url.isEmpty()) return "未知源";
        if (url.startsWith("https://api.github.com/")) return "GitHub API";
        if (url.startsWith("https://raw.githubusercontent.com/")) return "GitHub Raw";
        if (url.startsWith("https://github.com/") && url.contains("/raw/")) return "GitHub Web Raw";
        if (url.startsWith("https://cdn.jsdelivr.net/")) return "jsDelivr CDN";
        if (url.startsWith("https://fastly.jsdelivr.net/")) return "jsDelivr Fastly";
        if (url.contains(".github.io/")) return "GitHub Pages";
        String stripped = url.replaceFirst("^https?://", "");
        int slash = stripped.indexOf('/');
        return slash > 0 ? stripped.substring(0, slash) : stripped;
    }

    public static String sha256File(File file) throws IOException {
        try (InputStream is = new FileInputStream(file)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) != -1) {
                md.update(buf, 0, n);
            }
            byte[] dig = md.digest();
            StringBuilder sb = new StringBuilder(dig.length * 2);
            for (byte b : dig) {
                sb.append(String.format(Locale.US, "%02x", b & 0xFF));
            }
            return sb.toString();
        } catch (IOException e) {
            throw e;
        } catch (Exception e) {
            throw new IOException("SHA-256 unavailable: " + e.getMessage(), e);
        }
    }

    public static boolean verifyFileSha256(File file, String expectedHex) throws IOException {
        if (expectedHex == null || expectedHex.trim().isEmpty()) return true;
        return expectedHex.trim().equalsIgnoreCase(sha256File(file));
    }

    public static String formatBytes(long bytes) {
        if (bytes <= 0) return "";
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format(Locale.US, "%.1f KB", bytes / 1024.0);
        return String.format(Locale.US, "%.2f MB", bytes / (1024.0 * 1024.0));
    }
}
