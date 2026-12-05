package ug.kumpimarket.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.Spinner;
import android.widget.TextView;

public class UiHelper {
    public static final int ORANGE = Color.parseColor("#EA580C");
    public static final int ORANGE_DARK = Color.parseColor("#C2410C");
    public static final int EMERALD = Color.parseColor("#059669");
    public static final int EMERALD_DARK = Color.parseColor("#047857");
    public static final int EMERALD_DEEP = Color.parseColor("#022C22");
    public static final int EMERALD_HERO = Color.parseColor("#064E3B");
    public static final int EMERALD_LIGHT = Color.parseColor("#ECFDF5");
    public static final int SLATE_950 = Color.parseColor("#020617");
    public static final int SLATE_900 = Color.parseColor("#0F172A");
    public static final int SLATE_700 = Color.parseColor("#334155");
    public static final int SLATE_600 = Color.parseColor("#475569");
    public static final int SLATE_500 = Color.parseColor("#64748B");
    public static final int SLATE_300 = Color.parseColor("#CBD5E1");
    public static final int SLATE_200 = Color.parseColor("#E2E8F0");
    public static final int SLATE_100 = Color.parseColor("#F1F5F9");
    public static final int SLATE_50 = Color.parseColor("#F8FAFC");
    public static final int BG_PAGE = Color.parseColor("#F8FAFC");
    public static final int AMBER = Color.parseColor("#D97706");
    public static final int AMBER_BRIGHT = Color.parseColor("#F59E0B");
    public static final int AMBER_GOLD = Color.parseColor("#FBBF24");
    public static final int AMBER_BG = Color.parseColor("#FEF3C7");
    public static final int RED = Color.parseColor("#DC2626");
    public static final int RED_BG = Color.parseColor("#FEF2F2");
    public static final int BLUE = Color.parseColor("#2563EB");
    public static final int BLUE_BG = Color.parseColor("#EFF6FF");
    public static final int SKY_700 = Color.parseColor("#0369A1");
    public static final int TEAL_700 = Color.parseColor("#0F766E");
    public static final int TEAL_LIGHT = Color.parseColor("#F0FDFA");

    public static class PackageVisual {
        public final String iconKind;
        public final int badgeBg;
        public final int badgeFg;
        public final int borderColor;
        public final int btnBg;
        public final int btnFg;

        public PackageVisual(String iconKind, int badgeBg, int badgeFg, int borderColor, int btnBg, int btnFg) {
            this.iconKind = iconKind;
            this.badgeBg = badgeBg;
            this.badgeFg = badgeFg;
            this.borderColor = borderColor;
            this.btnBg = btnBg;
            this.btnFg = btnFg;
        }
    }

    public static PackageVisual getPackageVisual(String pkgId) {
        String id = pkgId == null ? "standard" : pkgId.trim().toLowerCase(java.util.Locale.US);
        if ("featured".equals(id)) {
            return new PackageVisual("star", AMBER_GOLD, SLATE_950, AMBER_GOLD, AMBER_BRIGHT, SLATE_950);
        } else if ("agent".equals(id)) {
            return new PackageVisual("award", SKY_700, Color.WHITE, SLATE_300, SKY_700, Color.WHITE);
        } else if ("business_pro".equals(id) || "business".equals(id)) {
            return new PackageVisual("briefcase", EMERALD_DARK, Color.WHITE, EMERALD, EMERALD_DARK, Color.WHITE);
        } else if ("business_golden".equals(id)) {
            return new PackageVisual("award", AMBER_BRIGHT, SLATE_950, AMBER_BRIGHT, AMBER_BRIGHT, SLATE_950);
        } else if ("diamond".equals(id)) {
            return new PackageVisual("gem", EMERALD_DEEP, Color.parseColor("#FCD34D"), EMERALD_HERO, EMERALD_HERO, Color.WHITE);
        } else if ("renew".equals(id)) {
            return new PackageVisual("refresh", TEAL_700, Color.WHITE, SLATE_300, TEAL_700, Color.WHITE);
        }
        return new PackageVisual("layers", Color.parseColor("#1E293B"), Color.WHITE, SLATE_300, SLATE_900, Color.WHITE);
    }

    public static int dp(Context ctx, int v) {
        return Math.round(v * ctx.getResources().getDisplayMetrics().density);
    }

    public static int dp1px(Context ctx) {
        return Math.max(1, Math.round(ctx.getResources().getDisplayMetrics().density));
    }

    public static View hairlineDivider(Context ctx, int color) {
        View v = new View(ctx);
        v.setBackgroundColor(color);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp1px(ctx)));
        return v;
    }

    public static GradientDrawable roundedBg(Context ctx, int color, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(color);
        gd.setCornerRadius(dp(ctx, radiusDp));
        return gd;
    }

    public static GradientDrawable outlinedBg(Context ctx, int fillColor, int strokeColor, int radiusDp) {
        return outlinedBg(ctx, fillColor, strokeColor, radiusDp, 1);
    }

    public static GradientDrawable outlinedBg(Context ctx, int fillColor, int strokeColor, int radiusDp, int strokeDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fillColor);
        gd.setStroke(Math.max(1, dp(ctx, strokeDp)), strokeColor);
        gd.setCornerRadius(dp(ctx, radiusDp));
        return gd;
    }

    public static GradientDrawable circleBg(Context ctx, int fillColor, int strokeColor, int strokeDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setShape(GradientDrawable.OVAL);
        gd.setColor(fillColor);
        if (strokeDp > 0) {
            gd.setStroke(dp(ctx, strokeDp), strokeColor);
        }
        return gd;
    }

    public static GradientDrawable heroGradientBg() {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(EMERALD_DEEP);
        return gd;
    }

    public static GradientDrawable bannerDarkBg(Context ctx) {
        GradientDrawable gd = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{Color.parseColor("#0F172A"), Color.parseColor("#1E293B"), Color.parseColor("#451A03")}
        );
        gd.setCornerRadius(dp(ctx, 12));
        gd.setStroke(Math.max(1, dp(ctx, 1)), Color.parseColor("#F59E0B"));
        return gd;
    }

    public static GradientDrawable bannerPromoBg(Context ctx) {
        GradientDrawable gd = new GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.parseColor("#D97706"), Color.parseColor("#EA580C"), Color.parseColor("#B45309")}
        );
        gd.setCornerRadius(dp(ctx, 12));
        gd.setStroke(Math.max(1, dp(ctx, 1)), Color.parseColor("#FBBF24"));
        return gd;
    }

    public static LinearLayout.LayoutParams marginBottom(Context ctx, int bottomDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(ctx, bottomDp);
        return lp;
    }

    public static LinearLayout.LayoutParams fullWidthParams() {
        return new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    public static void styleSpinner(Context ctx, Spinner sp) {
        sp.setBackground(outlinedBg(ctx, Color.WHITE, SLATE_300, 8));
        sp.setMinimumHeight(dp(ctx, 42));
        sp.setPadding(dp(ctx, 8), dp(ctx, 2), dp(ctx, 8), dp(ctx, 2));
    }

    private static final android.util.LruCache<String, Bitmap> ICON_CACHE = new android.util.LruCache<>(250);

    /**
     * Crisp Canvas-drawn vector icons matching Lucide stroke weight so icons look
     * identical across all Android 6-15 OEM skins without emoji font differences.
     * Cached in high-speed LruCache to ensure instant 60fps rendering without GC allocations.
     */
    public static Bitmap drawVectorIcon(Context ctx, String kind, int color, int sizeDp) {
        int px = Math.max(24, dp(ctx, sizeDp));
        String cacheKey = (kind != null ? kind : "") + "_" + color + "_" + px;
        Bitmap cached = ICON_CACHE.get(cacheKey);
        if (cached != null && !cached.isRecycled()) {
            return cached;
        }

        Bitmap bmp = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(color);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(Math.max(2f, px * 0.088f));
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);

        float u = px / 24f;
        if ("home".equals(kind)) {
            Path path = new Path();
            path.moveTo(3 * u, 10 * u);
            path.lineTo(12 * u, 3 * u);
            path.lineTo(21 * u, 10 * u);
            path.lineTo(21 * u, 20 * u);
            path.lineTo(15 * u, 20 * u);
            path.lineTo(15 * u, 14 * u);
            path.lineTo(9 * u, 14 * u);
            path.lineTo(9 * u, 20 * u);
            path.lineTo(3 * u, 20 * u);
            path.close();
            c.drawPath(path, p);
        } else if ("browse".equals(kind)) {
            c.drawCircle(12 * u, 12 * u, 9 * u, p);
            Path needle = new Path();
            needle.moveTo(15.5f * u, 8.5f * u);
            needle.lineTo(13.5f * u, 13.5f * u);
            needle.lineTo(8.5f * u, 15.5f * u);
            needle.lineTo(10.5f * u, 10.5f * u);
            needle.close();
            c.drawPath(needle, p);
        } else if ("plus".equals(kind)) {
            c.drawCircle(12 * u, 12 * u, 9 * u, p);
            c.drawLine(12 * u, 8 * u, 12 * u, 16 * u, p);
            c.drawLine(8 * u, 12 * u, 16 * u, 12 * u, p);
        } else if ("wanted".equals(kind)) {
            Path bell = new Path();
            bell.moveTo(6 * u, 15 * u);
            bell.lineTo(6 * u, 10 * u);
            bell.arcTo(new RectF(6 * u, 4 * u, 18 * u, 16 * u), 180, 180, false);
            bell.lineTo(18 * u, 15 * u);
            bell.lineTo(20 * u, 17 * u);
            bell.lineTo(4 * u, 17 * u);
            bell.close();
            c.drawPath(bell, p);
            c.drawArc(new RectF(10 * u, 18 * u, 14 * u, 21 * u), 0, 180, false, p);
        } else if ("dashboard".equals(kind)) {
            float r = 2f * u;
            c.drawRoundRect(new RectF(3.5f * u, 3.5f * u, 10.5f * u, 10.5f * u), r, r, p);
            c.drawRoundRect(new RectF(13.5f * u, 3.5f * u, 20.5f * u, 10.5f * u), r, r, p);
            c.drawRoundRect(new RectF(3.5f * u, 13.5f * u, 10.5f * u, 20.5f * u), r, r, p);
            c.drawRoundRect(new RectF(13.5f * u, 13.5f * u, 20.5f * u, 20.5f * u), r, r, p);
        } else if ("search".equals(kind)) {
            c.drawCircle(10.5f * u, 10.5f * u, 6.5f * u, p);
            c.drawLine(15.5f * u, 15.5f * u, 20 * u, 20 * u, p);
        } else if ("tag".equals(kind)) {
            Path tag = new Path();
            tag.moveTo(12 * u, 3 * u);
            tag.lineTo(4 * u, 3 * u);
            tag.lineTo(4 * u, 11 * u);
            tag.lineTo(13 * u, 20 * u);
            tag.lineTo(21 * u, 12 * u);
            tag.close();
            c.drawPath(tag, p);
            c.drawCircle(8 * u, 7 * u, 1.2f * u, p);
        } else if ("pin".equals(kind)) {
            Path pin = new Path();
            pin.moveTo(12 * u, 21 * u);
            pin.quadTo(5 * u, 14 * u, 5 * u, 9.5f * u);
            pin.arcTo(new RectF(5 * u, 3 * u, 19 * u, 16 * u), 180, 180, false);
            pin.quadTo(19 * u, 14 * u, 12 * u, 21 * u);
            c.drawPath(pin, p);
            c.drawCircle(12 * u, 9.5f * u, 2.3f * u, p);
        } else if ("menu".equals(kind)) {
            c.drawLine(4 * u, 6.5f * u, 20 * u, 6.5f * u, p);
            c.drawLine(4 * u, 12 * u, 20 * u, 12 * u, p);
            c.drawLine(4 * u, 17.5f * u, 20 * u, 17.5f * u, p);
        } else if ("login".equals(kind)) {
            Path door = new Path();
            door.moveTo(15 * u, 4 * u);
            door.lineTo(19 * u, 4 * u);
            door.lineTo(19 * u, 20 * u);
            door.lineTo(15 * u, 20 * u);
            c.drawPath(door, p);
            c.drawLine(4 * u, 12 * u, 14 * u, 12 * u, p);
            c.drawLine(10.5f * u, 8.5f * u, 14 * u, 12 * u, p);
            c.drawLine(10.5f * u, 15.5f * u, 14 * u, 12 * u, p);
        } else if ("profile".equals(kind)) {
            c.drawCircle(12 * u, 8 * u, 4 * u, p);
            Path shoulders = new Path();
            shoulders.moveTo(4.5f * u, 20.5f * u);
            shoulders.arcTo(new RectF(4.5f * u, 14.5f * u, 19.5f * u, 26.5f * u), 180, 180, false);
            c.drawPath(shoulders, p);
        } else if ("trash".equals(kind)) {
            c.drawLine(4 * u, 6.5f * u, 20 * u, 6.5f * u, p);
            c.drawLine(9 * u, 6.5f * u, 9 * u, 4 * u, p);
            c.drawLine(9 * u, 4 * u, 15 * u, 4 * u, p);
            c.drawLine(15 * u, 4 * u, 15 * u, 6.5f * u, p);
            Path bin = new Path();
            bin.moveTo(6 * u, 6.5f * u);
            bin.lineTo(7 * u, 20 * u);
            bin.lineTo(17 * u, 20 * u);
            bin.lineTo(18 * u, 6.5f * u);
            c.drawPath(bin, p);
            c.drawLine(10 * u, 10.5f * u, 10 * u, 16.5f * u, p);
            c.drawLine(14 * u, 10.5f * u, 14 * u, 16.5f * u, p);
        } else if ("share".equals(kind)) {
            c.drawCircle(18 * u, 5.5f * u, 2.5f * u, p);
            c.drawCircle(6 * u, 12 * u, 2.5f * u, p);
            c.drawCircle(18 * u, 18.5f * u, 2.5f * u, p);
            c.drawLine(8.2f * u, 10.7f * u, 15.8f * u, 6.8f * u, p);
            c.drawLine(8.2f * u, 13.3f * u, 15.8f * u, 17.2f * u, p);
        } else if ("heart".equals(kind) || "heart_filled".equals(kind)) {
            Path hp = new Path();
            hp.moveTo(12 * u, 20.5f * u);
            hp.cubicTo(4 * u, 14.5f * u, 2.5f * u, 9.5f * u, 5.5f * u, 6.2f * u);
            hp.cubicTo(7.8f * u, 3.8f * u, 11 * u, 5.2f * u, 12 * u, 7.6f * u);
            hp.cubicTo(13 * u, 5.2f * u, 16.2f * u, 3.8f * u, 18.5f * u, 6.2f * u);
            hp.cubicTo(21.5f * u, 9.5f * u, 20 * u, 14.5f * u, 12 * u, 20.5f * u);
            hp.close();
            if ("heart_filled".equals(kind)) {
                Paint fp = new Paint(p);
                fp.setStyle(Paint.Style.FILL_AND_STROKE);
                c.drawPath(hp, fp);
            } else {
                c.drawPath(hp, p);
            }
        } else if ("verified".equals(kind)) {
            c.drawCircle(12 * u, 12 * u, 9 * u, p);
            Path chk = new Path();
            chk.moveTo(8.5f * u, 12.2f * u);
            chk.lineTo(11 * u, 14.7f * u);
            chk.lineTo(15.8f * u, 9.5f * u);
            c.drawPath(chk, p);
        } else if ("whatsapp".equals(kind)) {
            Path bubble = new Path();
            bubble.addArc(new RectF(3.5f * u, 3.5f * u, 20.5f * u, 20.5f * u), 135, 315);
            bubble.lineTo(4 * u, 20 * u);
            bubble.close();
            c.drawPath(bubble, p);
            Path hs = new Path();
            hs.moveTo(9 * u, 8.5f * u);
            hs.quadTo(9 * u, 15 * u, 15.5f * u, 15 * u);
            c.drawPath(hs, p);
        } else if ("phone".equals(kind)) {
            Path ph = new Path();
            ph.moveTo(6.2f * u, 4.5f * u);
            ph.lineTo(9.2f * u, 4.5f * u);
            ph.lineTo(10.5f * u, 8.2f * u);
            ph.lineTo(8.4f * u, 9.8f * u);
            ph.quadTo(10.2f * u, 13.8f * u, 14.2f * u, 15.6f * u);
            ph.lineTo(15.8f * u, 13.5f * u);
            ph.lineTo(19.5f * u, 14.8f * u);
            ph.lineTo(19.5f * u, 17.8f * u);
            ph.quadTo(19 * u, 20 * u, 16.5f * u, 19.6f * u);
            ph.quadTo(7 * u, 17.8f * u, 4.4f * u, 7.5f * u);
            ph.quadTo(4 * u, 5 * u, 6.2f * u, 4.5f * u);
            c.drawPath(ph, p);
        } else if ("crosshair".equals(kind)) {
            c.drawCircle(12 * u, 12 * u, 7 * u, p);
            c.drawLine(12 * u, 2.5f * u, 12 * u, 6 * u, p);
            c.drawLine(12 * u, 18 * u, 12 * u, 21.5f * u, p);
            c.drawLine(2.5f * u, 12 * u, 6 * u, 12 * u, p);
            c.drawLine(18 * u, 12 * u, 21.5f * u, 12 * u, p);
            c.drawCircle(12 * u, 12 * u, 2.2f * u, p);
        } else if ("clock".equals(kind)) {
            c.drawCircle(12 * u, 12 * u, 9 * u, p);
            c.drawLine(12 * u, 7 * u, 12 * u, 12.2f * u, p);
            c.drawLine(12 * u, 12.2f * u, 15.5f * u, 14.2f * u, p);
        } else if ("image".equals(kind)) {
            c.drawRoundRect(new RectF(3.5f * u, 4.5f * u, 20.5f * u, 19.5f * u), 2.5f * u, 2.5f * u, p);
            c.drawCircle(8.5f * u, 9.5f * u, 1.5f * u, p);
            Path mtn = new Path();
            mtn.moveTo(4.5f * u, 17.5f * u);
            mtn.lineTo(9.5f * u, 12.5f * u);
            mtn.lineTo(13 * u, 16 * u);
            mtn.lineTo(16 * u, 13 * u);
            mtn.lineTo(19.5f * u, 17.5f * u);
            c.drawPath(mtn, p);
        } else if ("star".equals(kind)) {
            Path star = new Path();
            star.moveTo(12 * u, 3 * u);
            star.lineTo(14.8f * u, 8.8f * u);
            star.lineTo(21 * u, 9.7f * u);
            star.lineTo(16.5f * u, 14.1f * u);
            star.lineTo(17.6f * u, 20.3f * u);
            star.lineTo(12 * u, 17.3f * u);
            star.lineTo(6.4f * u, 20.3f * u);
            star.lineTo(7.5f * u, 14.1f * u);
            star.lineTo(3 * u, 9.7f * u);
            star.lineTo(9.2f * u, 8.8f * u);
            star.close();
            c.drawPath(star, p);
        } else if ("zap".equals(kind)) {
            Path zap = new Path();
            zap.moveTo(13 * u, 2.5f * u);
            zap.lineTo(4.5f * u, 13.5f * u);
            zap.lineTo(12 * u, 13.5f * u);
            zap.lineTo(11 * u, 21.5f * u);
            zap.lineTo(19.5f * u, 10.5f * u);
            zap.lineTo(12 * u, 10.5f * u);
            zap.close();
            c.drawPath(zap, p);
        } else if ("briefcase".equals(kind)) {
            c.drawRoundRect(new RectF(3 * u, 7 * u, 21 * u, 19.5f * u), 2 * u, 2 * u, p);
            Path handle = new Path();
            handle.moveTo(9 * u, 7 * u);
            handle.lineTo(9 * u, 4.5f * u);
            handle.lineTo(15 * u, 4.5f * u);
            handle.lineTo(15 * u, 7 * u);
            c.drawPath(handle, p);
        } else if ("award".equals(kind)) {
            c.drawCircle(12 * u, 9 * u, 5.5f * u, p);
            Path rib = new Path();
            rib.moveTo(8.5f * u, 13.8f * u);
            rib.lineTo(7 * u, 21 * u);
            rib.lineTo(12 * u, 18.5f * u);
            rib.lineTo(17 * u, 21 * u);
            rib.lineTo(15.5f * u, 13.8f * u);
            c.drawPath(rib, p);
        } else if ("gem".equals(kind)) {
            Path gem = new Path();
            gem.moveTo(6.5f * u, 4 * u);
            gem.lineTo(17.5f * u, 4 * u);
            gem.lineTo(21 * u, 9.5f * u);
            gem.lineTo(12 * u, 20.5f * u);
            gem.lineTo(3 * u, 9.5f * u);
            gem.close();
            c.drawPath(gem, p);
            c.drawLine(3 * u, 9.5f * u, 21 * u, 9.5f * u, p);
        } else if ("layers".equals(kind)) {
            Path l1 = new Path();
            l1.moveTo(12 * u, 3 * u);
            l1.lineTo(21 * u, 7.5f * u);
            l1.lineTo(12 * u, 12 * u);
            l1.lineTo(3 * u, 7.5f * u);
            l1.close();
            c.drawPath(l1, p);
            Path l2 = new Path();
            l2.moveTo(3 * u, 12 * u);
            l2.lineTo(12 * u, 16.5f * u);
            l2.lineTo(21 * u, 12 * u);
            c.drawPath(l2, p);
            Path l3 = new Path();
            l3.moveTo(3 * u, 16.5f * u);
            l3.lineTo(12 * u, 21 * u);
            l3.lineTo(21 * u, 16.5f * u);
            c.drawPath(l3, p);
        } else if ("refresh".equals(kind)) {
            c.drawArc(new RectF(4 * u, 4 * u, 20 * u, 20 * u), -60, 290, false, p);
            Path arr = new Path();
            arr.moveTo(18 * u, 4 * u);
            arr.lineTo(19.5f * u, 8.5f * u);
            arr.lineTo(15 * u, 8.5f * u);
            c.drawPath(arr, p);
        } else if ("check".equals(kind)) {
            Path chk = new Path();
            chk.moveTo(5 * u, 12.5f * u);
            chk.lineTo(10 * u, 17.5f * u);
            chk.lineTo(19 * u, 7 * u);
            c.drawPath(chk, p);
        } else if ("shield".equals(kind)) {
            Path sh = new Path();
            sh.moveTo(12 * u, 3 * u);
            sh.lineTo(19 * u, 6 * u);
            sh.lineTo(19 * u, 11.5f * u);
            sh.quadTo(19 * u, 17 * u, 12 * u, 21 * u);
            sh.quadTo(5 * u, 17 * u, 5 * u, 11.5f * u);
            sh.lineTo(5 * u, 6 * u);
            sh.close();
            c.drawPath(sh, p);
            Path chk = new Path();
            chk.moveTo(9 * u, 12 * u);
            chk.lineTo(11.2f * u, 14.2f * u);
            chk.lineTo(15.5f * u, 9.8f * u);
            c.drawPath(chk, p);
        } else if ("chevron_left".equals(kind)) {
            Path ch = new Path();
            ch.moveTo(15 * u, 6 * u);
            ch.lineTo(9 * u, 12 * u);
            ch.lineTo(15 * u, 18 * u);
            c.drawPath(ch, p);
        } else if ("chevron_right".equals(kind)) {
            Path ch = new Path();
            ch.moveTo(9 * u, 6 * u);
            ch.lineTo(15 * u, 12 * u);
            ch.lineTo(9 * u, 18 * u);
            c.drawPath(ch, p);
        } else if ("flame".equals(kind)) {
            Paint fp = new Paint(Paint.ANTI_ALIAS_FLAG);
            fp.setStyle(Paint.Style.FILL);
            fp.setColor(color);
            Path fl = new Path();
            fl.moveTo(12.2f * u, 2.5f * u);
            fl.cubicTo(12.8f * u, 6.2f * u, 17.5f * u, 8.2f * u, 17.5f * u, 13.5f * u);
            fl.cubicTo(17.5f * u, 17.5f * u, 15.0f * u, 20.5f * u, 12.0f * u, 20.5f * u);
            fl.cubicTo(8.5f * u, 20.5f * u, 6.5f * u, 17.4f * u, 6.5f * u, 13.8f * u);
            fl.cubicTo(6.5f * u, 11.2f * u, 8.0f * u, 9.2f * u, 9.2f * u, 8.0f * u);
            fl.cubicTo(9.0f * u, 9.8f * u, 10.2f * u, 10.8f * u, 11.0f * u, 10.5f * u);
            fl.cubicTo(11.0f * u, 7.2f * u, 11.4f * u, 4.4f * u, 12.2f * u, 2.5f * u);
            fl.close();
            c.drawPath(fl, fp);
        } else if ("facebook".equals(kind)) {
            Paint fp = new Paint(Paint.ANTI_ALIAS_FLAG);
            fp.setStyle(Paint.Style.FILL);
            fp.setColor(color);
            Path f = new Path();
            f.moveTo(15.5f * u, 3.5f * u);
            f.lineTo(13.2f * u, 3.5f * u);
            f.quadTo(10.0f * u, 3.5f * u, 10.0f * u, 7.2f * u);
            f.lineTo(10.0f * u, 9.8f * u);
            f.lineTo(7.5f * u, 9.8f * u);
            f.lineTo(7.5f * u, 13.0f * u);
            f.lineTo(10.0f * u, 13.0f * u);
            f.lineTo(10.0f * u, 21.0f * u);
            f.lineTo(13.3f * u, 21.0f * u);
            f.lineTo(13.3f * u, 13.0f * u);
            f.lineTo(15.8f * u, 13.0f * u);
            f.lineTo(16.2f * u, 9.8f * u);
            f.lineTo(13.3f * u, 9.8f * u);
            f.lineTo(13.3f * u, 7.5f * u);
            f.quadTo(13.3f * u, 6.4f * u, 14.5f * u, 6.4f * u);
            f.lineTo(16.2f * u, 6.4f * u);
            f.lineTo(16.2f * u, 3.5f * u);
            f.close();
            c.drawPath(f, fp);
        } else if ("x_social".equals(kind)) {
            c.drawLine(4.5f * u, 4.0f * u, 19.5f * u, 20.0f * u, p);
            c.drawLine(19.5f * u, 4.0f * u, 4.5f * u, 20.0f * u, p);
        } else if ("copy".equals(kind)) {
            c.drawRoundRect(new RectF(9.0f * u, 9.0f * u, 20.0f * u, 20.0f * u), 2f * u, 2f * u, p);
            Path back = new Path();
            back.moveTo(5.0f * u, 15.0f * u);
            back.lineTo(4.0f * u, 15.0f * u);
            back.lineTo(4.0f * u, 5.0f * u);
            back.lineTo(15.0f * u, 5.0f * u);
            back.lineTo(15.0f * u, 6.0f * u);
            c.drawPath(back, p);
        } else if ("sliders".equals(kind)) {
            c.drawLine(4.0f * u, 7.0f * u, 20.0f * u, 7.0f * u, p);
            c.drawLine(4.0f * u, 12.0f * u, 20.0f * u, 12.0f * u, p);
            c.drawLine(4.0f * u, 17.0f * u, 20.0f * u, 17.0f * u, p);
            c.drawCircle(8.5f * u, 7.0f * u, 1.8f * u, p);
            c.drawCircle(15.5f * u, 12.0f * u, 1.8f * u, p);
            c.drawCircle(10.0f * u, 17.0f * u, 1.8f * u, p);
        }
        ICON_CACHE.put(cacheKey, bmp);
        return bmp;
    }

    public static Bitmap drawGoogleBadge(Context ctx, int sizeDp) {
        int px = Math.max(24, dp(ctx, sizeDp));
        String cacheKey = "google_badge_" + px;
        Bitmap cached = ICON_CACHE.get(cacheKey);
        if (cached != null && !cached.isRecycled()) {
            return cached;
        }

        Bitmap bmp = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        float sw = px * 0.19f;
        p.setStrokeWidth(sw);
        p.setStrokeCap(Paint.Cap.BUTT);
        float pad = sw * 0.72f;
        RectF oval = new RectF(pad, pad, px - pad, px - pad);

        // Red top arc
        p.setColor(Color.parseColor("#EA4335"));
        c.drawArc(oval, 200, 115, false, p);
        // Yellow left arc
        p.setColor(Color.parseColor("#FBBC05"));
        c.drawArc(oval, 130, 75, false, p);
        // Green bottom arc
        p.setColor(Color.parseColor("#34A853"));
        c.drawArc(oval, 25, 110, false, p);
        // Blue right arc + crossbar
        p.setColor(Color.parseColor("#4285F4"));
        c.drawArc(oval, -12, 42, false, p);

        Paint bar = new Paint(Paint.ANTI_ALIAS_FLAG);
        bar.setColor(Color.parseColor("#4285F4"));
        bar.setStyle(Paint.Style.STROKE);
        bar.setStrokeWidth(sw * 0.92f);
        bar.setStrokeCap(Paint.Cap.BUTT);
        c.drawLine(px * 0.50f, px * 0.50f, px - pad + sw * 0.25f, px * 0.50f, bar);
        ICON_CACHE.put(cacheKey, bmp);
        return bmp;
    }

    public static TextView sectionHeader(Context ctx, String text) {
        TextView tv = new TextView(ctx);
        tv.setText(text);
        tv.setTextColor(SLATE_900);
        tv.setTextSize(15);
        tv.setTypeface(null, Typeface.BOLD);
        return tv;
    }

    public static TextView labelText(Context ctx, String text) {
        TextView tv = new TextView(ctx);
        tv.setText(text);
        tv.setTextColor(SLATE_600);
        tv.setTextSize(12);
        tv.setTypeface(null, Typeface.BOLD);
        return tv;
    }

    public static EditText makeInput(Context ctx, String hint) {
        EditText et = new EditText(ctx);
        et.setHint(hint);
        et.setHintTextColor(SLATE_500);
        et.setTextColor(SLATE_900);
        et.setTextSize(14f);
        et.setMinHeight(dp(ctx, 42));
        et.setBackground(outlinedBg(ctx, Color.WHITE, SLATE_300, 8));
        et.setPadding(dp(ctx, 12), dp(ctx, 9), dp(ctx, 12), dp(ctx, 9));
        return et;
    }

    public static Button primaryButton(Context ctx, String label) {
        Button b = new Button(ctx);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextSize(13.5f);
        b.setSingleLine(true);
        b.setBackground(roundedBg(ctx, EMERALD, 8));
        b.setPadding(dp(ctx, 14), dp(ctx, 9), dp(ctx, 14), dp(ctx, 9));
        b.setMinHeight(dp(ctx, 42));
        b.setMinimumHeight(dp(ctx, 42));
        return b;
    }

    public static Button secondaryButton(Context ctx, String label) {
        Button b = new Button(ctx);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(SLATE_900);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextSize(13f);
        b.setSingleLine(true);
        b.setBackground(outlinedBg(ctx, Color.WHITE, SLATE_300, 8));
        b.setPadding(dp(ctx, 12), dp(ctx, 8), dp(ctx, 12), dp(ctx, 8));
        b.setMinHeight(dp(ctx, 40));
        b.setMinimumHeight(dp(ctx, 40));
        return b;
    }

    public static Button smallPillButton(Context ctx, String label, int bgColor, int textColor) {
        Button b = new Button(ctx);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(textColor);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextSize(11.5f);
        b.setSingleLine(true);
        b.setBackground(roundedBg(ctx, bgColor, 6));
        b.setPadding(dp(ctx, 10), dp(ctx, 6), dp(ctx, 10), dp(ctx, 6));
        b.setMinHeight(dp(ctx, 34));
        b.setMinimumHeight(dp(ctx, 34));
        return b;
    }

    public static TextView badgeTv(Context ctx, String label, int bgColor, int textColor) {
        return badgeBoxTv(ctx, label, bgColor, textColor);
    }

    public static TextView badgeBoxTv(Context ctx, String label, int bgColor, int textColor) {
        TextView tv = new TextView(ctx);
        tv.setText(label);
        tv.setTextSize(10f);
        tv.setTypeface(null, Typeface.BOLD);
        tv.setTextColor(textColor);
        tv.setSingleLine(true);
        tv.setBackground(roundedBg(ctx, bgColor, 4));
        tv.setPadding(dp(ctx, 6), dp(ctx, 2), dp(ctx, 6), dp(ctx, 2));
        return tv;
    }

    public static void showFeedback(Context ctx, TextView tv, String msg, boolean isError) {
        tv.setVisibility(View.VISIBLE);
        tv.setText(msg);
        tv.setTextColor(isError ? RED : EMERALD_DARK);
        tv.setBackground(roundedBg(ctx, isError ? RED_BG : EMERALD_LIGHT, 10));
    }

    public static View loadingSpinner(Context ctx, String text) {
        LinearLayout box = new LinearLayout(ctx);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setLayoutParams(fullWidthParams());
        box.setPadding(dp(ctx, 20), dp(ctx, 26), dp(ctx, 20), dp(ctx, 26));
        ProgressBar pb = new ProgressBar(ctx);
        box.addView(pb);
        TextView tv = new TextView(ctx);
        tv.setText(text);
        tv.setTextColor(SLATE_600);
        tv.setTextSize(13);
        tv.setPadding(0, dp(ctx, 8), 0, 0);
        box.addView(tv);
        return box;
    }

    public static View errorBox(Context ctx, String msg, Runnable onRetry) {
        return errorBox(ctx, msg, onRetry, null);
    }

    public static View errorBox(Context ctx, String msg, Runnable onRetry, Runnable onServerSettings) {
        LinearLayout box = new LinearLayout(ctx);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setLayoutParams(fullWidthParams());
        box.setBackground(outlinedBg(ctx, RED_BG, RED, 12));
        box.setPadding(dp(ctx, 14), dp(ctx, 14), dp(ctx, 14), dp(ctx, 14));
        TextView tv = new TextView(ctx);
        tv.setText(msg);
        tv.setTextColor(RED);
        tv.setTextSize(13);
        box.addView(tv, marginBottom(ctx, 8));
        if (onRetry != null || onServerSettings != null) {
            LinearLayout row = new LinearLayout(ctx);
            row.setOrientation(LinearLayout.HORIZONTAL);
            if (onRetry != null) {
                Button retry = secondaryButton(ctx, "Retry Connection");
                retry.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                retry.setOnClickListener(v -> onRetry.run());
                row.addView(retry);
            }
            if (onServerSettings != null) {
                if (onRetry != null) {
                    View sp = new View(ctx);
                    sp.setLayoutParams(new LinearLayout.LayoutParams(dp(ctx, 8), 1));
                    row.addView(sp);
                }
                Button srv = secondaryButton(ctx, "Refresh App");
                srv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                srv.setOnClickListener(v -> onServerSettings.run());
                row.addView(srv);
            }
            box.addView(row, fullWidthParams());
        }
        return box;
    }

    public static View emptyCard(Context ctx, String title, String sub, String btnLabel, Runnable onClick) {
        LinearLayout box = new LinearLayout(ctx);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setLayoutParams(fullWidthParams());
        box.setBackground(outlinedBg(ctx, Color.WHITE, SLATE_200, 14));
        box.setPadding(dp(ctx, 18), dp(ctx, 22), dp(ctx, 18), dp(ctx, 22));

        TextView tTv = new TextView(ctx);
        tTv.setText(title);
        tTv.setTextColor(SLATE_900);
        tTv.setTextSize(15);
        tTv.setTypeface(null, Typeface.BOLD);
        tTv.setGravity(Gravity.CENTER);
        box.addView(tTv);

        TextView sTv = new TextView(ctx);
        sTv.setText(sub);
        sTv.setTextColor(SLATE_600);
        sTv.setTextSize(13);
        sTv.setGravity(Gravity.CENTER);
        sTv.setPadding(0, dp(ctx, 4), 0, dp(ctx, 12));
        box.addView(sTv);

        if (btnLabel != null && onClick != null) {
            Button btn = primaryButton(ctx, btnLabel);
            btn.setOnClickListener(v -> onClick.run());
            box.addView(btn);
        }
        return box;
    }
}
