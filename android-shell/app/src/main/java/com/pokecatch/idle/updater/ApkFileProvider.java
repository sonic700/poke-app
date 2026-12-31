package com.pokecatch.idle.updater;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.List;
import java.util.Locale;

/**
 * Minimal zero-dependency read-only ContentProvider exposing cache/updates/*.apk
 * to Android's package installer via content:// URI.
 */
public final class ApkFileProvider extends ContentProvider {

    public static final String AUTHORITY = "com.pokecatch.idle.apkprovider";
    public static final String UPDATES_SUBDIR = "updates";
    public static final String APK_MIME = "application/vnd.android.package-archive";

    public static File getUpdatesDir(Context context) {
        File dir = new File(context.getApplicationContext().getCacheDir(), UPDATES_SUBDIR);
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return dir;
    }

    public static Uri getUriForApk(Context context, File apkFile) {
        return new Uri.Builder()
                .scheme("content")
                .authority(AUTHORITY)
                .appendPath(UPDATES_SUBDIR)
                .appendPath(apkFile.getName())
                .build();
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public String getType(Uri uri) {
        return APK_MIME;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        File file = resolveSafeFile(uri);
        if (file == null || !file.exists()) return null;
        String[] cols = (projection != null && projection.length > 0)
                ? projection
                : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor cursor = new MatrixCursor(cols, 1);
        Object[] row = new Object[cols.length];
        for (int i = 0; i < cols.length; i++) {
            if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) {
                row[i] = file.getName();
            } else if (OpenableColumns.SIZE.equals(cols[i])) {
                row[i] = file.length();
            } else {
                row[i] = null;
            }
        }
        cursor.addRow(row);
        return cursor;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File file = resolveSafeFile(uri);
        if (file == null || !file.exists() || !file.isFile()) {
            throw new FileNotFoundException("APK not found: " + uri);
        }
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    private File resolveSafeFile(Uri uri) {
        if (uri == null || getContext() == null) return null;
        List<String> segs = uri.getPathSegments();
        if (segs == null || segs.size() != 2) return null;
        if (!UPDATES_SUBDIR.equals(segs.get(0))) return null;
        String name = segs.get(1);
        if (name == null || name.isEmpty()
                || name.contains("..") || name.contains("/") || name.contains("\\")
                || !name.toLowerCase(Locale.US).endsWith(".apk")) {
            return null;
        }
        return new File(getUpdatesDir(getContext()), name);
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException("Read-only provider");
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException("Read-only provider");
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException("Read-only provider");
    }
}
