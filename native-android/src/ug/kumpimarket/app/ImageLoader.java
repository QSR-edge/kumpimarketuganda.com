package ug.kumpimarket.app;

import android.content.Context;
import com.kumpimarketuganda.app.R;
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
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class ImageLoader {
    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(80);
    private static final ExecutorService POOL = Executors.newFixedThreadPool(3);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static void load(final String rawUrl, final ImageView target) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) {
            target.setTag(null);
            target.setImageResource(R.drawable.app_logo);
            return;
        }

        final String url = rawUrl.startsWith("/") ? ("https://www.kumpimarketuganda.com" + rawUrl) : rawUrl;
        target.setTag(url);

        Bitmap cached = CACHE.get(url);
        if (cached != null) {
            target.setImageBitmap(cached);
            return;
        }

        target.setImageResource(R.drawable.app_logo);

        POOL.execute(() -> {
            Bitmap bmp = null;
            try {
                if (url.startsWith("data:image") && url.contains("base64,")) {
                    bmp = decodeDataUriBitmap(url);
                } else if (url.startsWith("http")) {
                    bmp = fetchBitmapUrl(url);
                    if (bmp == null && url.contains("/api/uploads")) {
                        String altUrl = null;
                        if (url.startsWith("https://www.kumpimarketuganda.com")) {
                            altUrl = "https://ais-pre-5i77vcbtru72el2cnrmkn5-388305781853.europe-west1.run.app"
                                    + url.substring("https://www.kumpimarketuganda.com".length());
                        } else if (url.startsWith("https://ais-pre-5i77vcbtru72el2cnrmkn5-388305781853.europe-west1.run.app")) {
                            altUrl = "https://www.kumpimarketuganda.com"
                                    + url.substring("https://ais-pre-5i77vcbtru72el2cnrmkn5-388305781853.europe-west1.run.app".length());
                        }
                        if (altUrl != null) {
                            bmp = fetchBitmapUrl(altUrl);
                        }
                    }
                }
            } catch (Exception ignored) {
            }

            if (bmp != null) {
                CACHE.put(url, bmp);
                final Bitmap finalBmp = bmp;
                MAIN.post(() -> {
                    if (url.equals(target.getTag())) {
                        target.setImageBitmap(finalBmp);
                    }
                });
            }
        });
    }

    private static Bitmap fetchBitmapUrl(String targetUrl) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(targetUrl).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(12000);
            if (conn.getResponseCode() >= 200 && conn.getResponseCode() < 300) {
                try (InputStream is = conn.getInputStream();
                     ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = is.read(buf)) != -1) {
                        bos.write(buf, 0, n);
                    }
                    return decodeSampled(bos.toByteArray(), 600, 600);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (conn != null) {
                try {
                    conn.disconnect();
                } catch (Exception ignored) {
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
            return decodeSampled(bytes, 600, 600);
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
        int inSampleSize = 1;
        while ((opts.outWidth / inSampleSize) > reqW * 2 || (opts.outHeight / inSampleSize) > reqH * 2) {
            inSampleSize *= 2;
        }
        opts.inJustDecodeBounds = false;
        opts.inSampleSize = inSampleSize;
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
    }
}
