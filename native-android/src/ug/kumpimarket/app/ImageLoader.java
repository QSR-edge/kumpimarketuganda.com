package ug.kumpimarket.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.LruCache;
import android.widget.ImageView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class ImageLoader {
    public static final int STANDARD_WIDTH = 1080;
    public static final int STANDARD_HEIGHT = 810;

    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(80);
    private static final ExecutorService POOL = Executors.newFixedThreadPool(4);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static class StandardizeResult {
        public String dataUri = null;
        public String error = "";
        public int width = 0;
        public int height = 0;
        public int bytesCount = 0;
    }

    public static String resolveImageUrl(String rawUrl) {
        return resolveImageUrl(null, rawUrl);
    }

    private static boolean isPrivateUploadKeyOrQuery(String pathOrUrl) {
        if (pathOrUrl == null) return false;
        String low = pathOrUrl.toLowerCase(Locale.US);
        return low.startsWith("kyc/")
                || low.startsWith("avatars/")
                || low.contains("key=kyc")
                || low.contains("key=avatars")
                || low.contains("key=kyc%2f")
                || low.contains("key=avatars%2f");
    }

    public static String resolveImageUrl(Context ctx, String rawUrl) {
        String webBase = FirebaseRestClient.getPrimaryWebBase(ctx);
        String accountBase = FirebaseRestClient.getAccountWorkerBase(ctx);
        String clean = Models.nonEmpty(rawUrl, "");
        if (clean.isEmpty()) return "";
        if (clean.startsWith("data:image/")) return clean;
        if (clean.startsWith("//")) return "https:" + clean;
        if (clean.startsWith("http://kumpimarketaccountworker.saviorquest3.workers.dev")) {
            return accountBase + clean.substring("http://kumpimarketaccountworker.saviorquest3.workers.dev".length());
        }
        if (clean.startsWith("https://kumpimarketaccountworker.saviorquest3.workers.dev")) {
            return accountBase + clean.substring("https://kumpimarketaccountworker.saviorquest3.workers.dev".length());
        }
        if (clean.startsWith("http://kumpimarketuganda.com")) {
            String rest = clean.substring("http://kumpimarketuganda.com".length());
            return (isPrivateUploadKeyOrQuery(rest) ? accountBase : webBase) + rest;
        }
        if (clean.startsWith("https://kumpimarketuganda.com")) {
            String rest = clean.substring("https://kumpimarketuganda.com".length());
            return (isPrivateUploadKeyOrQuery(rest) ? accountBase : webBase) + rest;
        }
        if (clean.startsWith("http://www.kumpimarketuganda.com")) {
            String rest = clean.substring("http://www.kumpimarketuganda.com".length());
            return (isPrivateUploadKeyOrQuery(rest) ? accountBase : webBase) + rest;
        }
        if (clean.startsWith("https://www.kumpimarketuganda.com")) {
            String rest = clean.substring("https://www.kumpimarketuganda.com".length());
            return (isPrivateUploadKeyOrQuery(rest) ? accountBase : webBase) + rest;
        }
        if (clean.startsWith("http://")) {
            return "https://" + clean.substring("http://".length());
        }
        if (clean.startsWith("https://")) {
            return clean;
        }
        if (clean.startsWith("./")) {
            clean = clean.substring(1);
        }
        if (clean.startsWith("/")) {
            return (isPrivateUploadKeyOrQuery(clean) ? accountBase : webBase) + clean;
        }
        if (clean.startsWith("api/uploads")) {
            String path = "/" + clean;
            return (isPrivateUploadKeyOrQuery(path) ? accountBase : webBase) + path;
        }
        // Raw R2 object key such as "listings/2026-11/ad_xxxx.jpg", "kyc/<uid>/...", or "avatars/<uid>/..."
        String targetBase = isPrivateUploadKeyOrQuery(clean) ? accountBase : webBase;
        try {
            return targetBase + "/api/uploads?key=" + URLEncoder.encode(clean, "UTF-8");
        } catch (Exception e) {
            return targetBase + "/api/uploads?key=" + clean;
        }
    }

    private static void setNeutralPlaceholder(ImageView target) {
        if (target == null) return;
        target.setScaleType(ImageView.ScaleType.CENTER);
        target.setImageBitmap(UiHelper.drawVectorIcon(target.getContext(), "image", UiHelper.SLATE_300, 32));
    }

    private static void setLoadedBitmap(ImageView target, Bitmap bmp) {
        if (target == null || bmp == null) return;
        target.setScaleType(ImageView.ScaleType.CENTER_CROP);
        target.setImageBitmap(bmp);
    }

    public static void load(final String rawUrl, final ImageView target) {
        loadInternal(target != null ? target.getContext() : null, rawUrl, target, null);
    }

    public static void loadProtected(final Context ctx, final String rawUrl, final ImageView target, final String bearerToken) {
        loadInternal(ctx, rawUrl, target, bearerToken);
    }

    public static void clearCache() {
        CACHE.evictAll();
    }

    private static boolean requiresAccountBearerToken(Context ctx, String resolvedUrl) {
        if (resolvedUrl == null || resolvedUrl.isEmpty()) return false;
        String low = resolvedUrl.toLowerCase(Locale.US);
        String acctBase = FirebaseRestClient.getAccountWorkerBase(ctx).toLowerCase(Locale.US);
        return low.startsWith(acctBase)
                || low.contains("kumpimarketaccountworker.saviorquest3.workers.dev")
                || isPrivateUploadKeyOrQuery(low);
    }

    private static void loadInternal(final Context ctx, final String rawUrl, final ImageView target, final String bearerToken) {
        if (target == null) return;
        final String url = resolveImageUrl(ctx, rawUrl);
        if (url.isEmpty()) {
            target.setTag(null);
            setNeutralPlaceholder(target);
            return;
        }

        final boolean needsAuth = (bearerToken != null && !bearerToken.isEmpty()) || requiresAccountBearerToken(ctx, url);
        final String uidScope = needsAuth ? Models.nonEmpty(FirebaseRestClient.getSavedUid(ctx), "auth") : "pub";
        final String cacheKey = needsAuth ? ("auth:" + uidScope + ":" + url) : url;
        target.setTag(cacheKey);

        Bitmap cached = CACHE.get(cacheKey);
        if (cached != null && !cached.isRecycled()) {
            setLoadedBitmap(target, cached);
            return;
        }

        setNeutralPlaceholder(target);

        POOL.execute(() -> {
            Bitmap bmp = null;
            try {
                if (url.startsWith("data:image") && url.contains("base64,")) {
                    bmp = decodeDataUriBitmap(url);
                } else if (url.startsWith("http")) {
                    String tokenToUse = bearerToken;
                    if (needsAuth) {
                        String fresh = FirebaseRestClient.ensureFreshIdToken(ctx);
                        if (fresh != null && !fresh.trim().isEmpty()) {
                            tokenToUse = fresh;
                        }
                    }
                    bmp = fetchBitmapUrl(url, tokenToUse);
                }
            } catch (Exception ignored) {
            }

            if (bmp != null) {
                CACHE.put(cacheKey, bmp);
                final Bitmap finalBmp = bmp;
                MAIN.post(() -> {
                    if (cacheKey.equals(target.getTag())) {
                        setLoadedBitmap(target, finalBmp);
                    }
                });
            }
        });
    }

    private static Bitmap fetchBitmapUrl(String targetUrl, String bearerToken) {
        String currentUrl = targetUrl;
        for (int redirectCount = 0; redirectCount < 5; redirectCount++) {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(14000);
                conn.setRequestProperty("Accept", "image/webp,image/png,image/jpeg,image/*;q=0.8");
                conn.setRequestProperty("User-Agent", "KumpiMarketApp/Android");
                if (bearerToken != null && !bearerToken.trim().isEmpty()) {
                    conn.setRequestProperty("Authorization", "Bearer " + bearerToken.trim());
                }

                int code = conn.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String location = conn.getHeaderField("Location");
                    conn.disconnect();
                    if (location == null || location.trim().isEmpty()) return null;
                    currentUrl = new URL(new URL(currentUrl), location.trim()).toString();
                    continue;
                }

                if (code >= 200 && code < 300) {
                    String ctype = conn.getContentType();
                    String lowerType = ctype == null ? "" : ctype.toLowerCase(Locale.US);
                    if (lowerType.startsWith("text/") || lowerType.contains("json") || lowerType.contains("xml")) {
                        return null;
                    }
                    try (InputStream is = conn.getInputStream();
                         ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            bos.write(buf, 0, n);
                        }
                        byte[] bytes = bos.toByteArray();
                        if (bytes.length < 16) return null;
                        int probeLen = Math.min(bytes.length, 32);
                        String head = new String(bytes, 0, probeLen).trim().toLowerCase(Locale.US);
                        if (head.startsWith("<") || head.startsWith("{") || head.startsWith("[")) {
                            return null;
                        }
                        return decodeSampled(bytes, 900, 900);
                    }
                }
                return null;
            } catch (Exception ignored) {
                return null;
            } finally {
                if (conn != null) {
                    try {
                        conn.disconnect();
                    } catch (Exception ignored) {
                    }
                }
            }
        }
        return null;
    }

    public static Bitmap decodeDataUriBitmap(String dataUri) {
        try {
            if (dataUri == null || !dataUri.contains("base64,")) return null;
            String b64 = dataUri.substring(dataUri.indexOf("base64,") + 7);
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            return decodeSampled(bytes, 900, 900);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Scans image bytes for suspicious HTML/SVG/script content, verifies genuine bitmap pixels,
     * center-crops to standard 4:3, and outputs an exact 1080x810 JPEG Data URI.
     */
    public static StandardizeResult scanAndStandardizeUri(Context ctx, Uri uri) {
        StandardizeResult res = new StandardizeResult();
        if (ctx == null || uri == null) {
            res.error = "No image file selected.";
            return res;
        }
        try {
            byte[] rawBytes;
            try (InputStream is = ctx.getContentResolver().openInputStream(uri);
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                if (is == null) {
                    res.error = "Could not open selected file.";
                    return res;
                }
                byte[] buf = new byte[8192];
                int n;
                int total = 0;
                while ((n = is.read(buf)) != -1) {
                    total += n;
                    if (total > 12 * 1024 * 1024) {
                        res.error = "Image file is larger than 12 MB.";
                        return res;
                    }
                    bos.write(buf, 0, n);
                }
                rawBytes = bos.toByteArray();
            }
            if (rawBytes.length < 32) {
                res.error = "Selected file is empty or corrupted.";
                return res;
            }

            // Scan header/trailing bytes for disguised HTML/SVG/script content
            int headLen = Math.min(rawBytes.length, 512);
            String headText = new String(rawBytes, 0, headLen).toLowerCase(Locale.US);
            if (headText.contains("<script") || headText.contains("<svg") || headText.contains("<html") || headText.contains("<?php")) {
                res.error = "Security scan blocked invalid script/SVG content.";
                return res;
            }

            if (!hasSupportedImageSignature(rawBytes)) {
                res.error = "Unsupported file format. Please choose a real JPEG, PNG, or WebP photo.";
                return res;
            }

            Bitmap sampled = decodeSampled(rawBytes, STANDARD_WIDTH, STANDARD_HEIGHT);
            if (sampled == null || sampled.getWidth() < 40 || sampled.getHeight() < 40) {
                res.error = "Image could not be decoded or is too small.";
                return res;
            }

            // Center-crop to 4:3 (1080x810) and draw onto a clean white-backed JPEG canvas
            int srcW = sampled.getWidth();
            int srcH = sampled.getHeight();
            float targetRatio = (float) STANDARD_WIDTH / (float) STANDARD_HEIGHT; // 1.3333
            float srcRatio = (float) srcW / (float) srcH;

            int cropX = 0;
            int cropY = 0;
            int cropW = srcW;
            int cropH = srcH;
            if (srcRatio > targetRatio) {
                cropW = Math.max(1, Math.round(srcH * targetRatio));
                cropX = Math.max(0, (srcW - cropW) / 2);
            } else if (srcRatio < targetRatio) {
                cropH = Math.max(1, Math.round(srcW / targetRatio));
                cropY = Math.max(0, (srcH - cropH) / 2);
            }

            Bitmap standardBmp = Bitmap.createBitmap(STANDARD_WIDTH, STANDARD_HEIGHT, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(standardBmp);
            canvas.drawColor(Color.WHITE);
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
            Rect srcRect = new Rect(cropX, cropY, cropX + cropW, cropY + cropH);
            Rect dstRect = new Rect(0, 0, STANDARD_WIDTH, STANDARD_HEIGHT);
            canvas.drawBitmap(sampled, srcRect, dstRect, paint);
            sampled.recycle();

            int quality = 88;
            byte[] jpegBytes;
            do {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                standardBmp.compress(Bitmap.CompressFormat.JPEG, quality, out);
                jpegBytes = out.toByteArray();
                quality -= 8;
            } while (jpegBytes.length > 380000 && quality >= 56);

            standardBmp.recycle();

            res.width = STANDARD_WIDTH;
            res.height = STANDARD_HEIGHT;
            res.bytesCount = jpegBytes.length;
            res.dataUri = "data:image/jpeg;base64," + Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
            return res;
        } catch (Throwable e) {
            res.error = "Unable to process image: " + (e.getMessage() != null ? e.getMessage() : "unknown error");
            return res;
        }
    }

    private static boolean hasSupportedImageSignature(byte[] b) {
        if (b == null || b.length < 12) return false;
        // JPEG: FF D8 FF
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return true;
        // PNG: 89 50 4E 47
        if ((b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return true;
        // RIFF....WEBP
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return true;
        // GIF87a / GIF89a
        if (b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') return true;
        // HEIC/AVIF ftyp box
        if (b[4] == 'f' && b[5] == 't' && b[6] == 'y' && b[7] == 'p') return true;
        return false;
    }

    public static String compressGalleryUriToDataUri(Context ctx, Uri uri) {
        StandardizeResult res = scanAndStandardizeUri(ctx, uri);
        return res.dataUri;
    }

    private static Bitmap decodeSampled(byte[] bytes, int reqW, int reqH) {
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
        if (opts.outWidth <= 0 || opts.outHeight <= 0) return null;
        int inSampleSize = 1;
        while ((opts.outWidth / inSampleSize) > reqW * 2 || (opts.outHeight / inSampleSize) > reqH * 2) {
            inSampleSize *= 2;
        }
        opts.inJustDecodeBounds = false;
        opts.inSampleSize = inSampleSize;
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
    }
}

