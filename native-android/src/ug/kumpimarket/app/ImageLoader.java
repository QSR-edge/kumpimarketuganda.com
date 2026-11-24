package ug.kumpimarket.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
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
    private static final String PRIMARY_WEB_BASE = "https://www.kumpimarketuganda.com";
    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(80);
    private static final ExecutorService POOL = Executors.newFixedThreadPool(4);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static String resolveImageUrl(String rawUrl) {
        String clean = Models.nonEmpty(rawUrl, "");
        if (clean.isEmpty()) return "";
        if (clean.startsWith("data:image/")) return clean;
        if (clean.startsWith("//")) return "https:" + clean;
        if (clean.startsWith("http://kumpimarketuganda.com")) {
            return PRIMARY_WEB_BASE + clean.substring("http://kumpimarketuganda.com".length());
        }
        if (clean.startsWith("https://kumpimarketuganda.com")) {
            return PRIMARY_WEB_BASE + clean.substring("https://kumpimarketuganda.com".length());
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
            return PRIMARY_WEB_BASE + clean;
        }
        if (clean.startsWith("api/uploads")) {
            return PRIMARY_WEB_BASE + "/" + clean;
        }
        // Raw R2 object key such as "listings/2026-11/ad_xxxx.jpg"
        try {
            return PRIMARY_WEB_BASE + "/api/uploads?key=" + URLEncoder.encode(clean, "UTF-8");
        } catch (Exception e) {
            return PRIMARY_WEB_BASE + "/api/uploads?key=" + clean;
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
        if (target == null) return;
        final String url = resolveImageUrl(rawUrl);
        if (url.isEmpty()) {
            target.setTag(null);
            setNeutralPlaceholder(target);
            return;
        }

        target.setTag(url);

        Bitmap cached = CACHE.get(url);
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
                    bmp = fetchBitmapUrl(url);
                }
            } catch (Exception ignored) {
            }

            if (bmp != null) {
                CACHE.put(url, bmp);
                final Bitmap finalBmp = bmp;
                MAIN.post(() -> {
                    if (url.equals(target.getTag())) {
                        setLoadedBitmap(target, finalBmp);
                    }
                });
            }
        });
    }

    private static Bitmap fetchBitmapUrl(String targetUrl) {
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
                        // Guard against HTML/JSON payloads returned with generic content-type
                        int probeLen = Math.min(bytes.length, 32);
                        String head = new String(bytes, 0, probeLen).trim().toLowerCase(Locale.US);
                        if (head.startsWith("<") || head.startsWith("{") || head.startsWith("[")) {
                            return null;
                        }
                        return decodeSampled(bytes, 700, 700);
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
            return decodeSampled(bytes, 700, 700);
        } catch (Exception e) {
            return null;
        }
    }

    public static String compressGalleryUriToDataUri(Context ctx, Uri uri) {
        try {
            byte[] rawBytes;
            try (InputStream is = ctx.getContentResolver().openInputStream(uri);
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                if (is == null) return null;
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) != -1) {
                    bos.write(buf, 0, n);
                }
                rawBytes = bos.toByteArray();
            }
            if (rawBytes.length == 0) return null;

            Bitmap sampled = decodeSampled(rawBytes, 800, 800);
            if (sampled == null) return null;

            int w = sampled.getWidth();
            int h = sampled.getHeight();
            int maxDim = 760;
            Bitmap scaled = sampled;
            if (w > maxDim || h > maxDim) {
                float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
                int nw = Math.max(1, Math.round(w * ratio));
                int nh = Math.max(1, Math.round(h * ratio));
                scaled = Bitmap.createScaledBitmap(sampled, nw, nh, true);
                if (scaled != sampled) sampled.recycle();
            }

            int quality = 74;
            byte[] jpegBytes;
            do {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                scaled.compress(Bitmap.CompressFormat.JPEG, quality, out);
                jpegBytes = out.toByteArray();
                quality -= 14;
            } while (jpegBytes.length > 155000 && quality >= 36);

            scaled.recycle();
            return "data:image/jpeg;base64," + Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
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
