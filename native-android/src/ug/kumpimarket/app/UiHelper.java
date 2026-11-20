package ug.kumpimarket.app;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public class UiHelper {
    public static final int EMERALD = Color.parseColor("#059669");
    public static final int EMERALD_DARK = Color.parseColor("#065F46");
    public static final int EMERALD_LIGHT = Color.parseColor("#ECFDF5");
    public static final int SLATE_900 = Color.parseColor("#0F172A");
    public static final int SLATE_600 = Color.parseColor("#475569");
    public static final int SLATE_300 = Color.parseColor("#CBD5E1");
    public static final int SLATE_200 = Color.parseColor("#E2E8F0");
    public static final int SLATE_100 = Color.parseColor("#F1F5F9");
    public static final int BG_PAGE = Color.parseColor("#F8FAFC");
    public static final int AMBER = Color.parseColor("#D97706");
    public static final int AMBER_BG = Color.parseColor("#FEF3C7");
    public static final int RED = Color.parseColor("#DC2626");
    public static final int RED_BG = Color.parseColor("#FEF2F2");
    public static final int BLUE = Color.parseColor("#2563EB");
    public static final int BLUE_BG = Color.parseColor("#EFF6FF");

    public static int dp(Context ctx, int v) {
        return Math.round(v * ctx.getResources().getDisplayMetrics().density);
    }

    public static GradientDrawable roundedBg(Context ctx, int color, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(color);
        gd.setCornerRadius(dp(ctx, radiusDp));
        return gd;
    }

    public static GradientDrawable outlinedBg(Context ctx, int fillColor, int strokeColor, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fillColor);
        gd.setStroke(dp(ctx, 1), strokeColor);
        gd.setCornerRadius(dp(ctx, radiusDp));
        return gd;
    }

    public static LinearLayout.LayoutParams marginBottom(Context ctx, int bottomDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(ctx, bottomDp);
        return lp;
    }

    public static TextView sectionHeader(Context ctx, String text) {
        TextView tv = new TextView(ctx);
        tv.setText(text);
        tv.setTextColor(SLATE_900);
        tv.setTextSize(16);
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
        et.setHintTextColor(Color.parseColor("#94A3B8"));
        et.setTextColor(SLATE_900);
        et.setTextSize(14);
        et.setBackground(outlinedBg(ctx, Color.WHITE, SLATE_300, 10));
        et.setPadding(dp(ctx, 12), dp(ctx, 10), dp(ctx, 12), dp(ctx, 10));
        return et;
    }

    public static Button primaryButton(Context ctx, String label) {
        Button b = new Button(ctx);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextSize(14);
        b.setBackground(roundedBg(ctx, EMERALD, 10));
        b.setPadding(dp(ctx, 14), dp(ctx, 10), dp(ctx, 14), dp(ctx, 10));
        b.setMinHeight(0);
        b.setMinimumHeight(0);
        return b;
    }

    public static Button secondaryButton(Context ctx, String label) {
        Button b = new Button(ctx);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(SLATE_900);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextSize(13);
        b.setBackground(outlinedBg(ctx, Color.WHITE, SLATE_300, 10));
        b.setPadding(dp(ctx, 12), dp(ctx, 8), dp(ctx, 12), dp(ctx, 8));
        b.setMinHeight(0);
        b.setMinimumHeight(0);
        return b;
    }

    public static Button smallPillButton(Context ctx, String label, int bgColor, int textColor) {
        Button b = new Button(ctx);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(textColor);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextSize(11);
        b.setBackground(roundedBg(ctx, bgColor, 8));
        b.setPadding(dp(ctx, 10), dp(ctx, 6), dp(ctx, 10), dp(ctx, 6));
        b.setMinHeight(0);
        b.setMinimumHeight(0);
        return b;
    }

    public static TextView badgeTv(Context ctx, String label, int bgColor, int textColor) {
        TextView tv = new TextView(ctx);
        tv.setText(label);
        tv.setTextSize(10);
        tv.setTypeface(null, Typeface.BOLD);
        tv.setTextColor(textColor);
        tv.setBackground(roundedBg(ctx, bgColor, 6));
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
        LinearLayout box = new LinearLayout(ctx);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(outlinedBg(ctx, RED_BG, RED, 12));
        box.setPadding(dp(ctx, 14), dp(ctx, 14), dp(ctx, 14), dp(ctx, 14));
        TextView tv = new TextView(ctx);
        tv.setText(msg);
        tv.setTextColor(RED);
        tv.setTextSize(13);
        box.addView(tv, marginBottom(ctx, 8));
        if (onRetry != null) {
            Button retry = secondaryButton(ctx, "Retry Connection");
            retry.setOnClickListener(v -> onRetry.run());
            box.addView(retry);
        }
        return box;
    }

    public static View emptyCard(Context ctx, String title, String sub, String btnLabel, Runnable onClick) {
        LinearLayout box = new LinearLayout(ctx);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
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
