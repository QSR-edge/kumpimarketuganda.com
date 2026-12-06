package ug.kumpimarket.app;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

public class MarketplaceDialogs {
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static void showListingDetail(final MainActivity act, final Models.Advertisement ad) {
        // Increment views count non-blockingly
        ad.viewsCount += 1;
        FirebaseRestClient.incrementListingMetric(ad.id, "viewsCount", ad.viewsCount);

        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout body = new LinearLayout(act);
        body.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        body.setPadding(p, p, p, p);

        // Multi-photo gallery (crisp 4:3 FIT_CENTER parity with ListingDetailModal.tsx)
        HorizontalScrollView galleryHsv = new HorizontalScrollView(act);
        galleryHsv.setHorizontalScrollBarEnabled(false);
        LinearLayout galleryRow = new LinearLayout(act);
        galleryRow.setOrientation(LinearLayout.HORIZONTAL);
        List<String> imgs = (ad.images == null || ad.images.isEmpty())
                ? java.util.Collections.singletonList("")
                : ad.images;
        int screenW = act.getResources().getDisplayMetrics().widthPixels;
        int singleW = Math.min(UiHelper.dp(act, 300), Math.max(UiHelper.dp(act, 210), (int) (screenW * 0.72f)));
        int multiW = Math.min(UiHelper.dp(act, 232), Math.max(UiHelper.dp(act, 176), (int) (screenW * 0.56f)));
        for (int i = 0; i < imgs.size(); i++) {
            int w = imgs.size() == 1 ? singleW : multiW;
            int h = Math.round(w * 0.75f);
            ImageView iv = new ImageView(act);
            iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
            iv.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_50, UiHelper.SLATE_200, 8));
            iv.setPadding(UiHelper.dp(act, 2), UiHelper.dp(act, 2), UiHelper.dp(act, 2), UiHelper.dp(act, 2));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w, h);
            lp.rightMargin = UiHelper.dp(act, 8);
            iv.setLayoutParams(lp);
            ImageLoader.loadContain(imgs.get(i), iv);
            galleryRow.addView(iv);
        }
        galleryHsv.addView(galleryRow);
        body.addView(galleryHsv, UiHelper.marginBottom(act, 10));

        // Price + Badges row (crisp rectangular badges)
        LinearLayout badgeRow = new LinearLayout(act);
        badgeRow.setOrientation(LinearLayout.HORIZONTAL);
        if (Models.isLiveBoostedBanner(ad)) {
            badgeRow.addView(UiHelper.badgeBoxTv(act, "BOOSTED BANNER", UiHelper.AMBER_BRIGHT, UiHelper.SLATE_950));
            View spb = new View(act);
            spb.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 6), 1));
            badgeRow.addView(spb);
        }
        if (ad.isPromoted) {
            UiHelper.PackageVisual pv = UiHelper.getPackageVisual(ad.packageId);
            String pkgBadge = Models.nonEmpty(ad.packageId, "featured").replace('_', ' ').toUpperCase(Locale.US);
            badgeRow.addView(UiHelper.badgeBoxTv(act, pkgBadge, pv.badgeBg, pv.badgeFg));
            View sp = new View(act);
            sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 6), 1));
            badgeRow.addView(sp);
        }
        badgeRow.addView(UiHelper.badgeBoxTv(act, Models.formatConditionLabel(ad.condition), UiHelper.SLATE_100, UiHelper.SLATE_900));
        View sp2 = new View(act);
        sp2.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 6), 1));
        badgeRow.addView(sp2);
        badgeRow.addView(UiHelper.badgeBoxTv(act, Models.formatPriceTypeLabel(ad.priceType), UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK));
        body.addView(badgeRow, UiHelper.marginBottom(act, 8));

        String titleStr = Models.nonEmpty(ad.title, "Marketplace Listing");
        String distStr = Models.nonEmpty(ad.district, "Uganda");
        String catStr = Models.nonEmpty(ad.categoryName, "Marketplace");
        String sellerStr = Models.nonEmpty(ad.sellerName, "Verified Seller");
        String descStr = Models.nonEmpty(ad.description, "Contact the seller directly for more details.");

        TextView priceTv = new TextView(act);
        priceTv.setText(Models.formatUgx(ad.price));
        priceTv.setTextColor(UiHelper.SLATE_950);
        priceTv.setTextSize(20);
        priceTv.setTypeface(null, Typeface.BOLD);
        body.addView(priceTv, UiHelper.marginBottom(act, 3));

        TextView titleTv = new TextView(act);
        titleTv.setText(titleStr);
        titleTv.setTextColor(UiHelper.SLATE_900);
        titleTv.setTextSize(16);
        titleTv.setTypeface(null, Typeface.BOLD);
        body.addView(titleTv, UiHelper.marginBottom(act, 6));

        TextView metaTv = new TextView(act);
        String cleanSub = Models.nonEmpty(ad.subcategory, "");
        String subCat = !cleanSub.isEmpty() ? (" · " + cleanSub) : "";
        metaTv.setText(distStr + "  ·  " + catStr + subCat
                + "\nSeller: " + sellerStr + (ad.sellerVerified ? " (Verified)" : ""));
        metaTv.setTextColor(UiHelper.SLATE_600);
        metaTv.setTextSize(12.5f);
        body.addView(metaTv, UiHelper.marginBottom(act, 8));

        TextView metricsTv = new TextView(act);
        metricsTv.setText("Views: " + ad.viewsCount + " · Calls: " + ad.phoneClicksCount
                + " · WhatsApp: " + ad.whatsappClicksCount + " · Saves: " + ad.favoritesCount);
        metricsTv.setTextColor(UiHelper.SLATE_700);
        metricsTv.setTextSize(11f);
        metricsTv.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_50, UiHelper.SLATE_200, 6));
        metricsTv.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 6), UiHelper.dp(act, 10), UiHelper.dp(act, 6));
        body.addView(metricsTv, UiHelper.marginBottom(act, 10));

        TextView descTv = new TextView(act);
        descTv.setText(descStr);
        descTv.setTextColor(UiHelper.SLATE_700);
        descTv.setTextSize(13.5f);
        body.addView(descTv, UiHelper.marginBottom(act, 12));

        // Direct contact buttons row
        LinearLayout actions = new LinearLayout(act);
        actions.setOrientation(LinearLayout.HORIZONTAL);

        Button callBtn = UiHelper.primaryButton(act, "Call Seller");
        callBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        callBtn.setOnClickListener(v -> {
            ad.phoneClicksCount += 1;
            FirebaseRestClient.incrementListingMetric(ad.id, "phoneClicksCount", ad.phoneClicksCount);
            act.dialPhone(Models.nonEmpty(ad.sellerPhone, ""));
        });
        actions.addView(callBtn);

        View sp3 = new View(act);
        sp3.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));
        actions.addView(sp3);

        Button waBtn = UiHelper.secondaryButton(act, "WhatsApp");
        waBtn.setTextColor(UiHelper.EMERALD_DARK);
        waBtn.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_LIGHT, UiHelper.EMERALD, 8));
        waBtn.setMinHeight(UiHelper.dp(act, 42));
        waBtn.setMinimumHeight(UiHelper.dp(act, 42));
        waBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        waBtn.setOnClickListener(v -> {
            ad.whatsappClicksCount += 1;
            FirebaseRestClient.incrementListingMetric(ad.id, "whatsappClicksCount", ad.whatsappClicksCount);
            String waNum = !Models.nonEmpty(ad.sellerWhatsapp, "").isEmpty()
                    ? Models.nonEmpty(ad.sellerWhatsapp, "")
                    : Models.nonEmpty(ad.sellerPhone, "");
            act.openWhatsApp(waNum, "Hello " + sellerStr + ", I saw your listing \"" + titleStr + "\" on Kumpi Market Uganda.");
        });
        actions.addView(waBtn);
        body.addView(actions, UiHelper.marginBottom(act, 8));

        // Second & third rows: In-App Chat + Save | Share + Report (2 balanced columns per row)
        LinearLayout extraRow1 = new LinearLayout(act);
        extraRow1.setOrientation(LinearLayout.HORIZONTAL);

        Button chatBtn = UiHelper.secondaryButton(act, "Chat In-App");
        chatBtn.setTextColor(UiHelper.BLUE);
        chatBtn.setBackground(UiHelper.outlinedBg(act, UiHelper.BLUE_BG, UiHelper.BLUE, 8));
        chatBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        View sp4 = new View(act);
        sp4.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));

        boolean isFav = act.favoriteIds.contains(ad.id);
        Button favBtn = UiHelper.secondaryButton(act, isFav ? "Saved" : "Save Ad");
        favBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        extraRow1.addView(chatBtn);
        extraRow1.addView(sp4);
        extraRow1.addView(favBtn);
        body.addView(extraRow1, UiHelper.marginBottom(act, 8));

        LinearLayout extraRow2 = new LinearLayout(act);
        extraRow2.setOrientation(LinearLayout.HORIZONTAL);

        Button shareBtn = UiHelper.secondaryButton(act, "Share");
        shareBtn.setTextColor(UiHelper.EMERALD_DARK);
        shareBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        View sp5 = new View(act);
        sp5.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));

        Button reportBtn = UiHelper.secondaryButton(act, "Report");
        reportBtn.setTextColor(UiHelper.RED);
        reportBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        extraRow2.addView(shareBtn);
        extraRow2.addView(sp5);
        extraRow2.addView(reportBtn);
        body.addView(extraRow2, UiHelper.marginBottom(act, 10));

        // Social Share Bar matching website ListingDetailModal
        TextView shareHdr = new TextView(act);
        shareHdr.setText("SHARE THIS LISTING");
        shareHdr.setTextColor(UiHelper.SLATE_600);
        shareHdr.setTextSize(10.5f);
        shareHdr.setTypeface(null, Typeface.BOLD);
        body.addView(shareHdr, UiHelper.marginBottom(act, 6));

        LinearLayout socShareRow1 = new LinearLayout(act);
        socShareRow1.setOrientation(LinearLayout.HORIZONTAL);
        Button waShareBtn = UiHelper.secondaryButton(act, "WhatsApp Share");
        waShareBtn.setTextColor(Color.WHITE);
        waShareBtn.setBackground(UiHelper.roundedBg(act, Color.parseColor("#16A34A"), 8));
        waShareBtn.setMinimumHeight(UiHelper.dp(act, 40));
        waShareBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        waShareBtn.setOnClickListener(v -> act.shareListingWhatsApp(ad));

        View spSoc1 = new View(act);
        spSoc1.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));

        Button fbShareBtn = UiHelper.secondaryButton(act, "Facebook");
        fbShareBtn.setTextColor(Color.WHITE);
        fbShareBtn.setBackground(UiHelper.roundedBg(act, Color.parseColor("#1877F2"), 8));
        fbShareBtn.setMinimumHeight(UiHelper.dp(act, 40));
        fbShareBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        fbShareBtn.setOnClickListener(v -> act.shareListingFacebook(ad));

        socShareRow1.addView(waShareBtn);
        socShareRow1.addView(spSoc1);
        socShareRow1.addView(fbShareBtn);
        body.addView(socShareRow1, UiHelper.marginBottom(act, 6));

        LinearLayout socShareRow2 = new LinearLayout(act);
        socShareRow2.setOrientation(LinearLayout.HORIZONTAL);
        Button xShareBtn = UiHelper.secondaryButton(act, "Share on X");
        xShareBtn.setTextColor(Color.WHITE);
        xShareBtn.setBackground(UiHelper.roundedBg(act, UiHelper.SLATE_900, 8));
        xShareBtn.setMinimumHeight(UiHelper.dp(act, 40));
        xShareBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        xShareBtn.setOnClickListener(v -> act.shareListingX(ad));

        View spSoc2 = new View(act);
        spSoc2.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));

        Button copyLinkBtn = UiHelper.secondaryButton(act, "Copy Link");
        copyLinkBtn.setTextColor(UiHelper.SLATE_900);
        copyLinkBtn.setMinimumHeight(UiHelper.dp(act, 40));
        copyLinkBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        copyLinkBtn.setOnClickListener(v -> act.copyListingLink(ad));

        socShareRow2.addView(xShareBtn);
        socShareRow2.addView(spSoc2);
        socShareRow2.addView(copyLinkBtn);
        body.addView(socShareRow2, UiHelper.marginBottom(act, 10));

        // Compact Safety First Notice
        TextView safetyTv = new TextView(act);
        safetyTv.setText("Safety First: Inspect items in person in a safe public place before paying. Never pay in advance for unverified deliveries.");
        safetyTv.setTextColor(Color.parseColor("#92400E"));
        safetyTv.setTextSize(11.5f);
        safetyTv.setBackground(UiHelper.outlinedBg(act, UiHelper.AMBER_BG, UiHelper.AMBER_BRIGHT, 8));
        safetyTv.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
        body.addView(safetyTv, UiHelper.marginBottom(act, 10));

        boolean canDelete = act.canDeleteListing(ad);
        Button boostBtn = null;
        if (canDelete && "active".equals(ad.status) && !Models.isExpiredAd(ad)) {
            String boostTxt = Models.isLiveBoostedBanner(ad) ? "Extend Homepage Banner Boost" : "Boost to Homepage Banner";
            boostBtn = UiHelper.secondaryButton(act, boostTxt);
            boostBtn.setTextColor(UiHelper.SLATE_950);
            boostBtn.setBackground(UiHelper.roundedBg(act, UiHelper.AMBER_GOLD, 8));
            boostBtn.setMinimumHeight(UiHelper.dp(act, 42));
            body.addView(boostBtn, UiHelper.marginBottom(act, 8));
        }

        Button deleteBtn = null;
        if (canDelete) {
            deleteBtn = UiHelper.secondaryButton(act, act.currentUser != null && act.currentUser.isAdmin() ? "Admin: Delete Listing" : "Delete My Listing");
            deleteBtn.setTextColor(Color.WHITE);
            deleteBtn.setBackground(UiHelper.roundedBg(act, UiHelper.RED, 8));
            body.addView(deleteBtn, UiHelper.fullWidthParams());
        }

        sv.addView(body, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Close", null)
                .create();

        chatBtn.setOnClickListener(v -> {
            if (act.currentUser == null) {
                dlg.dismiss();
                Toast.makeText(act, "Sign in on Dashboard to chat in-app with sellers.", Toast.LENGTH_LONG).show();
                act.openAuthFromPrompt(false);
                return;
            }
            if (act.currentUser.needsOnboarding()) {
                dlg.dismiss();
                Toast.makeText(act, "Complete your quick profile registration first.", Toast.LENGTH_LONG).show();
                act.switchTab(4);
                return;
            }
            if (act.currentUser.isSuspended()) {
                Toast.makeText(act, "Messaging is disabled while your account is suspended.", Toast.LENGTH_LONG).show();
                return;
            }
            if (!act.currentUser.canMessage) {
                Toast.makeText(act, "Messaging permission is disabled for your account.", Toast.LENGTH_LONG).show();
                return;
            }
            Models.Conversation conv = FirebaseRestClient.findOrCreateLocalConversation(
                    act.userConversations, ad, act.currentUser);
            if (!act.userConversations.contains(conv)) {
                act.userConversations.add(0, conv);
            }
            dlg.dismiss();
            showConversationDialog(act, conv);
        });

        favBtn.setOnClickListener(v -> {
            boolean added = act.toggleFavorite(ad);
            favBtn.setText(added ? "Saved" : "Save Ad");
        });

        shareBtn.setOnClickListener(v -> act.shareListing(ad));

        reportBtn.setOnClickListener(v -> showReportDialog(act, ad));

        if (boostBtn != null) {
            boostBtn.setOnClickListener(v -> {
                dlg.dismiss();
                showBoostListingDialog(act, ad);
            });
        }

        if (deleteBtn != null) {
            deleteBtn.setOnClickListener(v -> {
                dlg.dismiss();
                act.confirmDeleteAd(ad);
            });
        }

        dlg.show();
    }

    public static void showReportDialog(final MainActivity act, final Models.Advertisement ad) {
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, "Report Suspicious Ad");
        box.addView(head, UiHelper.marginBottom(act, 8));

        final String[] reasons = new String[]{"fraud", "prohibited", "misleading_price", "spam_duplicate", "other"};
        final String[] reasonLabels = new String[]{
                "Suspected Fraud / Scam",
                "Prohibited or Illegal Item",
                "Fake or Misleading Price",
                "Spam / Duplicate Listing",
                "Other Issue"
        };
        Spinner reasonSp = new Spinner(act);
        reasonSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, reasonLabels));
        UiHelper.styleSpinner(act, reasonSp);
        box.addView(reasonSp, UiHelper.marginBottom(act, 10));

        EditText detailsEt = UiHelper.makeInput(act, "Explain what is wrong with this ad *");
        detailsEt.setMinLines(3);
        box.addView(detailsEt, UiHelper.marginBottom(act, 10));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        box.addView(fb, UiHelper.marginBottom(act, 8));

        Button submitBtn = UiHelper.primaryButton(act, "Submit Report");
        submitBtn.setBackground(UiHelper.roundedBg(act, UiHelper.RED, 10));
        box.addView(submitBtn);

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(box)
                .setNegativeButton("Cancel", null)
                .create();

        submitBtn.setOnClickListener(v -> {
            String details = detailsEt.getText().toString().trim();
            if (details.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Please describe the reason for reporting.", true);
                return;
            }
            String reason = reasons[Math.max(0, reasonSp.getSelectedItemPosition())];
            submitBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Submitting report...", false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.createReport(ad, act.currentUser, reason, details);
                    MAIN.post(() -> {
                        dlg.dismiss();
                        Toast.makeText(act, "Thank you. Report submitted for admin review.", Toast.LENGTH_LONG).show();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        submitBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
                    });
                }
            }).start();
        });
        dlg.show();
    }

    private static boolean mergeServerConversationMessages(
            Models.Conversation conv,
            Models.Conversation serverConv
    ) {
        if (conv == null || serverConv == null || serverConv.messages == null) return false;
        int beforeCount = conv.messages.size();
        Map<String, Models.ChatMessage> map = new LinkedHashMap<>();
        for (Models.ChatMessage m : conv.messages) {
            if (m != null && !Models.nonEmpty(m.id, "").isEmpty()) {
                map.put(m.id, m);
            }
        }
        boolean addedNew = false;
        for (Models.ChatMessage m : serverConv.messages) {
            if (m != null && !Models.nonEmpty(m.id, "").isEmpty()) {
                if (!map.containsKey(m.id)) {
                    addedNew = true;
                }
                map.put(m.id, m);
            }
        }
        if (!addedNew && map.size() == beforeCount) {
            return false;
        }
        List<Models.ChatMessage> merged = new ArrayList<>(map.values());
        java.util.Collections.sort(merged, (a, b) ->
                Long.compare(Models.parseIsoMillis(a.timestamp), Models.parseIsoMillis(b.timestamp)));
        conv.messages.clear();
        conv.messages.addAll(merged);
        if (!Models.nonEmpty(serverConv.updatedAt, "").isEmpty()) {
            conv.updatedAt = serverConv.updatedAt;
        }
        return true;
    }

    private static String formatShortChatTime(String iso) {
        if (iso == null || iso.trim().isEmpty()) return "";
        int tIdx = iso.indexOf('T');
        if (tIdx >= 0 && iso.length() >= tIdx + 6) {
            return iso.substring(tIdx + 1, tIdx + 6);
        }
        return "";
    }

    public static void showConversationDialog(final MainActivity act, final Models.Conversation conv) {
        LinearLayout root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 14);
        root.setPadding(p, p, p, p);

        LinearLayout hdrRow = new LinearLayout(act);
        hdrRow.setOrientation(LinearLayout.HORIZONTAL);
        hdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView head = UiHelper.sectionHeader(act, Models.nonEmpty(conv.listingTitle, "Listing Inquiry"));
        head.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        hdrRow.addView(head);
        hdrRow.addView(UiHelper.badgeTv(act, "LIVE", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK));
        root.addView(hdrRow);

        boolean isBuyer = act.currentUser != null && act.currentUser.id.equals(conv.buyerId);
        String otherParty = isBuyer
                ? ("Seller: " + Models.nonEmpty(conv.sellerName, "Seller"))
                : ("Buyer: " + Models.nonEmpty(conv.buyerName, "Buyer"));
        TextView sub = new TextView(act);
        sub.setText(Models.formatUgx(conv.listingPrice) + " • " + otherParty);
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12);
        root.addView(sub, UiHelper.marginBottom(act, 10));

        ScrollView msgScroll = new ScrollView(act);
        LinearLayout.LayoutParams scLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(act, 270));
        scLp.bottomMargin = UiHelper.dp(act, 10);
        msgScroll.setLayoutParams(scLp);
        msgScroll.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_200, 10));

        LinearLayout msgList = new LinearLayout(act);
        msgList.setOrientation(LinearLayout.VERTICAL);
        msgList.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10));
        msgScroll.addView(msgList);
        root.addView(msgScroll);

        final Runnable renderMessages = () -> {
            msgList.removeAllViews();
            if (conv.messages.isEmpty()) {
                TextView empty = new TextView(act);
                empty.setText("No messages yet. Say hello to start chatting!");
                empty.setTextColor(UiHelper.SLATE_600);
                empty.setTextSize(12);
                msgList.addView(empty);
            } else {
                for (Models.ChatMessage m : conv.messages) {
                    boolean isMe = act.currentUser != null && act.currentUser.id.equals(m.senderId);
                    LinearLayout bubble = new LinearLayout(act);
                    bubble.setOrientation(LinearLayout.VERTICAL);
                    bubble.setBackground(UiHelper.roundedBg(act, isMe ? UiHelper.EMERALD : Color.WHITE, 10));
                    bubble.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));

                    String timeLabel = formatShortChatTime(m.timestamp);
                    TextView who = new TextView(act);
                    who.setText(Models.nonEmpty(m.senderName, "User") + (timeLabel.isEmpty() ? "" : (" • " + timeLabel)));
                    who.setTextColor(isMe ? Color.parseColor("#D1FAE5") : UiHelper.SLATE_600);
                    who.setTextSize(10);
                    who.setTypeface(null, Typeface.BOLD);
                    bubble.addView(who);

                    TextView txt = new TextView(act);
                    txt.setText(Models.nonEmpty(m.text, ""));
                    txt.setTextColor(isMe ? Color.WHITE : UiHelper.SLATE_900);
                    txt.setTextSize(13.5f);
                    bubble.addView(txt);

                    LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    bLp.gravity = isMe ? Gravity.END : Gravity.START;
                    bLp.bottomMargin = UiHelper.dp(act, 6);
                    msgList.addView(bubble, bLp);
                }
            }
            msgScroll.post(() -> msgScroll.fullScroll(View.FOCUS_DOWN));
        };
        renderMessages.run();

        LinearLayout inputRow = new LinearLayout(act);
        inputRow.setOrientation(LinearLayout.HORIZONTAL);
        inputRow.setGravity(Gravity.CENTER_VERTICAL);
        EditText msgInput = UiHelper.makeInput(act, "Type message...");
        msgInput.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        Button sendBtn = UiHelper.primaryButton(act, "Send");
        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sLp.leftMargin = UiHelper.dp(act, 8);
        sendBtn.setLayoutParams(sLp);
        inputRow.addView(msgInput);
        inputRow.addView(sendBtn);
        root.addView(inputRow);

        final boolean[] dialogOpen = new boolean[]{true};
        final boolean[] hasUpdatesOnClose = new boolean[]{false};

        sendBtn.setOnClickListener(v -> {
            if (act.currentUser == null) return;
            if (act.currentUser.needsOnboarding()) {
                Toast.makeText(act, "Complete your one-time registration first.", Toast.LENGTH_SHORT).show();
                return;
            }
            if (act.currentUser.isSuspended() || !act.currentUser.canMessage) {
                Toast.makeText(act, "Messaging is currently disabled for your account.", Toast.LENGTH_SHORT).show();
                return;
            }
            String txt = msgInput.getText().toString().trim();
            if (txt.isEmpty()) return;

            // Instant 0ms optimistic local send & UI clear
            Models.ChatMessage msg = new Models.ChatMessage();
            msg.id = "msg-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 5);
            msg.senderId = Models.nonEmpty(act.currentUser.id, "");
            msg.senderName = Models.nonEmpty(act.currentUser.displayLabel(), "User");
            msg.text = txt;
            msg.timestamp = Models.formatIsoNow();

            conv.messages.add(msg);
            conv.updatedAt = msg.timestamp;
            act.userConversations.remove(conv);
            act.userConversations.add(0, conv);
            hasUpdatesOnClose[0] = true;

            msgInput.setText("");
            renderMessages.run();

            new Thread(() -> {
                try {
                    Models.Conversation serverConv = FirebaseRestClient.sendMessageFast(conv, act.currentUser, msg);
                    MAIN.post(() -> {
                        if (!dialogOpen[0]) return;
                        if (mergeServerConversationMessages(conv, serverConv)) {
                            renderMessages.run();
                        }
                    });
                } catch (Exception e) {
                    MAIN.post(() -> Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_SHORT).show());
                }
            }).start();
        });

        final Runnable[] pollHolder = new Runnable[1];
        pollHolder[0] = () -> {
            if (!dialogOpen[0] || act.currentUser == null) return;
            final String uid = act.currentUser.id;
            new Thread(() -> {
                Models.Conversation remote = FirebaseRestClient.fetchSingleConversation(conv.id, uid);
                MAIN.post(() -> {
                    if (!dialogOpen[0]) return;
                    if (remote != null && mergeServerConversationMessages(conv, remote)) {
                        hasUpdatesOnClose[0] = true;
                        renderMessages.run();
                    }
                    if (dialogOpen[0]) {
                        MAIN.postDelayed(pollHolder[0], 2000L);
                    }
                });
            }).start();
        };
        MAIN.postDelayed(pollHolder[0], 1200L);

        AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(root)
                .setNegativeButton("Close", null)
                .create();
        dlg.setOnDismissListener(d -> {
            dialogOpen[0] = false;
            MAIN.removeCallbacks(pollHolder[0]);
            if (hasUpdatesOnClose[0] && act.activeTab == 4 && act.dashboardSubTab != 3) {
                act.renderCurrentTab();
            }
        });
        dlg.show();
    }

    public static void showEditListingDialog(final MainActivity act, final Models.Advertisement ad) {
        if (act.currentUser != null && act.currentUser.isSuspended()) {
            Toast.makeText(act, "Your account is suspended and cannot edit listings.", Toast.LENGTH_LONG).show();
            return;
        }
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Edit Listing"), UiHelper.marginBottom(act, 10));

        EditText titleEt = UiHelper.makeInput(act, "Title *");
        titleEt.setText(ad.title);
        box.addView(titleEt, UiHelper.marginBottom(act, 10));

        EditText priceEt = UiHelper.makeInput(act, "Price (UGX) *");
        priceEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        priceEt.setText(String.valueOf(ad.price));
        box.addView(priceEt, UiHelper.marginBottom(act, 10));

        final String[] statuses = new String[]{"active", "paused", "sold"};
        Spinner statusSp = new Spinner(act);
        statusSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Active (Visible)", "Paused (Hidden)", "Sold"}));
        UiHelper.styleSpinner(act, statusSp);
        int sIdx = "paused".equals(ad.status) ? 1 : ("sold".equals(ad.status) ? 2 : 0);
        statusSp.setSelection(sIdx);
        box.addView(statusSp, UiHelper.marginBottom(act, 10));

        EditText descEt = UiHelper.makeInput(act, "Description *");
        descEt.setMinLines(3);
        descEt.setText(ad.description);
        box.addView(descEt, UiHelper.marginBottom(act, 12));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        box.addView(fb, UiHelper.marginBottom(act, 10));

        Button saveBtn = UiHelper.primaryButton(act, "Save Changes");
        box.addView(saveBtn, UiHelper.fullWidthParams());
        sv.addView(box, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Cancel", null)
                .create();

        saveBtn.setOnClickListener(v -> {
            String newTitle = titleEt.getText().toString().trim();
            long newPrice = act.parseLongSafe(priceEt.getText().toString());
            String newDesc = descEt.getText().toString().trim();
            String newStatus = statuses[Math.max(0, statusSp.getSelectedItemPosition())];
            if (newTitle.isEmpty() || newPrice <= 0 || newDesc.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Title, valid Price, and Description are required.", true);
                return;
            }
            saveBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Saving listing updates...", false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.updateListingFields(ad, newTitle, newPrice, newStatus, newDesc);
                    MAIN.post(() -> {
                        dlg.dismiss();
                        act.renderCurrentTab();
                        Toast.makeText(act, "Listing updated.", Toast.LENGTH_SHORT).show();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        saveBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
                    });
                }
            }).start();
        });
        dlg.show();
    }

    public static void showRenewalDialog(final MainActivity act, final Models.Advertisement ad) {
        if (act.currentUser != null && act.currentUser.isSuspended()) {
            Toast.makeText(act, "Your account is suspended and cannot renew listings.", Toast.LENGTH_LONG).show();
            return;
        }
        if (!Models.isExpiredAd(ad)) {
            int rem = Models.computeDaysRemaining(ad.expiresAt);
            new AlertDialog.Builder(act)
                    .setTitle("Ad Already Active")
                    .setMessage("This ad still has " + rem + " days remaining. Renewal becomes available once its 30-day cycle expires.")
                    .setPositiveButton("OK", null)
                    .show();
            return;
        }

        final long fee = Models.resolvePackageRenewalFee(act.settings, ad.packageId);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, "Renew Expired Ad: " + ad.title);
        box.addView(head, UiHelper.marginBottom(act, 6));

        TextView info = new TextView(act);
        info.setText(fee == 0
                ? "Free Renewal Promo is active! Tap below to reactivate your ad for 30 days."
                : ("Re-subscribe for another " + act.settings.standardDurationDays + " days for " + Models.formatUgx(fee) + " via Mobile Money."));
        info.setTextColor(UiHelper.SLATE_600);
        info.setTextSize(13);
        box.addView(info, UiHelper.marginBottom(act, 10));

        EditText momoEt = UiHelper.makeInput(act, "MTN MoMo or Airtel Money Number *");
        momoEt.setInputType(InputType.TYPE_CLASS_PHONE);
        if (ad.sellerPhone != null) momoEt.setText(ad.sellerPhone);
        if (fee == 0) momoEt.setVisibility(View.GONE);
        box.addView(momoEt, UiHelper.marginBottom(act, 10));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        box.addView(fb, UiHelper.marginBottom(act, 8));

        Button payBtn = UiHelper.primaryButton(act, fee == 0 ? "Renew Ad Free" : ("Pay " + Models.formatUgx(fee) + " & Renew"));
        box.addView(payBtn);

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(box)
                .setNegativeButton("Cancel", null)
                .create();

        payBtn.setOnClickListener(v -> {
            final String mPhone = momoEt.getText().toString().trim();
            if (fee > 0 && mPhone.replaceAll("\\D", "").length() < 9) {
                UiHelper.showFeedback(act, fb, "Enter a valid MTN or Airtel number.", true);
                return;
            }
            payBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, fee == 0 ? "Renewing ad..." : "Sending PIN prompt...", false);

            new Thread(() -> {
                try {
                    String liveToken = FirebaseRestClient.ensureFreshIdToken(act);
                    if (liveToken == null || liveToken.trim().isEmpty()) {
                        throw new FirebaseRestClient.AuthRequiredException("Authentication required. Please sign in with Google before renewing your advertisement.");
                    }
                    if (fee == 0) {
                        FirebaseRestClient.renewExpiredListing(ad, 0L, act.settings.standardDurationDays, mPhone, true, null, null, null);
                        MAIN.post(() -> {
                            dlg.dismiss();
                            act.renderCurrentTab();
                        });
                        return;
                    }
                    String email = act.currentUser != null ? act.currentUser.email : "seller@kumpimarketuganda.com";
                    String name = act.currentUser != null ? act.currentUser.name : ad.sellerName;
                    JjumaPayClient.CreateResult cr = JjumaPayClient.createSession(
                            fee, "renew", "renewal", name, mPhone, email, "Renew Ad: " + ad.title, liveToken
                    );
                    if (!cr.success) throw new Exception(cr.error);

                    JjumaPayClient.QuoteResult qt = JjumaPayClient.getQuote(cr.transactionId, fee);
                    long tot = qt.totalToPay > 0 ? qt.totalToPay : fee;
                    JjumaPayClient.PayResult pr = JjumaPayClient.initiateMobileMoneyPrompt(
                            cr.transactionId, name, mPhone, email, fee, tot, liveToken
                    );
                    if (!pr.success) throw new Exception(pr.error);

                    String finalRef = Models.nonEmpty(pr.referenceCode, cr.reference);
                    boolean verified = pr.verified;
                    if (!verified) {
                        MAIN.post(() -> UiHelper.showFeedback(act, fb, "Approve Mobile Money PIN on your phone...", false));
                        for (int i = 0; i < 12; i++) {
                            Thread.sleep(3500L);
                            JjumaPayClient.StatusResult st = JjumaPayClient.checkPaymentStatus(cr.transactionId, finalRef, pr.clientRequestId);
                            if (!Models.nonEmpty(st.referenceCode, "").isEmpty()) {
                                finalRef = st.referenceCode;
                            }
                            if (st.verified) {
                                verified = true;
                                break;
                            }
                            if ("failed".equals(st.status) || "cancelled".equals(st.status) || "rejected".equals(st.status)) {
                                throw new Exception("Payment " + st.status);
                            }
                        }
                    }
                    if (!verified) throw new Exception("Payment not yet confirmed. Please try again.");
                    FirebaseRestClient.renewExpiredListing(
                            ad, fee, act.settings.standardDurationDays, mPhone, false,
                            cr.transactionId, finalRef, pr.clientRequestId
                    );
                    MAIN.post(() -> {
                        dlg.dismiss();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        payBtn.setEnabled(true);
                        String msg = FirebaseRestClient.formatNetworkError(e, null);
                        UiHelper.showFeedback(act, fb, msg, true);
                        if (act.isAuthError(e)) {
                            dlg.dismiss();
                            act.showAuthExpiredDialog(msg);
                        }
                    });
                }
            }).start();
        });

        dlg.show();
    }

    public static void showBoostListingDialog(final MainActivity act, final Models.Advertisement ad) {
        if (ad == null) return;
        if (act.currentUser != null && act.currentUser.isSuspended()) {
            Toast.makeText(act, "Your account is suspended and cannot boost listings.", Toast.LENGTH_LONG).show();
            return;
        }
        if (Models.isExpiredAd(ad) || !"active".equals(ad.status)) {
            new AlertDialog.Builder(act)
                    .setTitle("Listing Must Be Active")
                    .setMessage("Only active listings can be boosted to the Homepage Banner. Renew or activate this listing first.")
                    .setPositiveButton("OK", null)
                    .show();
            return;
        }

        final boolean isAdmin = act.currentUser != null && act.currentUser.isAdmin();
        final int boostDays = Math.max(1, act.settings != null ? act.settings.boostBannerDurationDays : 14);
        final int rotSecs = Math.max(3, act.settings != null ? act.settings.boostBannerRotationSeconds : 5);
        final long resolvedFee = isAdmin ? 0L : Models.resolveBoostPrice(act.settings, ad.packageId);
        final boolean isAlreadyLive = Models.isLiveBoostedBanner(ad);

        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, (isAlreadyLive ? "Extend Homepage Banner: " : "Boost to Homepage Banner: ") + ad.title);
        box.addView(head, UiHelper.marginBottom(act, 6));

        TextView info = new TextView(act);
        if (isAdmin) {
            info.setText("Admin Override: Grant or extend +" + boostDays + " days on the Homepage Rotating Banner at UGX 0.");
        } else if (resolvedFee == 0L) {
            info.setText("Free Boost Promo is active! Place this listing on Uganda's Homepage Rotating Banner (rotates every " + rotSecs + "s) for " + boostDays + " days at UGX 0.");
        } else {
            info.setText("Feature this listing in the Homepage Rotating Banner (every " + rotSecs + "s) for +" + boostDays + " days for " + Models.formatUgx(resolvedFee) + " via Mobile Money.");
        }
        info.setTextColor(UiHelper.SLATE_700);
        info.setTextSize(13f);
        box.addView(info, UiHelper.marginBottom(act, 10));

        if (isAlreadyLive) {
            int remBoostDays = Models.computeDaysRemaining(ad.boostExpiresAt);
            TextView liveBadge = new TextView(act);
            liveBadge.setText("Currently live on banner (" + remBoostDays + "d left • " + ad.bannerViewCount + " views • " + ad.bannerClickCount + " clicks). Extending adds +" + boostDays + " more days.");
            liveBadge.setTextColor(Color.parseColor("#92400E"));
            liveBadge.setTextSize(11.5f);
            liveBadge.setTypeface(null, Typeface.BOLD);
            liveBadge.setBackground(UiHelper.outlinedBg(act, UiHelper.AMBER_BG, UiHelper.AMBER_BRIGHT, 6));
            liveBadge.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 6), UiHelper.dp(act, 10), UiHelper.dp(act, 6));
            box.addView(liveBadge, UiHelper.marginBottom(act, 10));
        }

        EditText momoEt = UiHelper.makeInput(act, "MTN MoMo or Airtel Money Number *");
        momoEt.setInputType(InputType.TYPE_CLASS_PHONE);
        if (ad.sellerPhone != null) momoEt.setText(ad.sellerPhone);
        if (resolvedFee == 0L) momoEt.setVisibility(View.GONE);
        box.addView(momoEt, UiHelper.marginBottom(act, 10));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        box.addView(fb, UiHelper.marginBottom(act, 8));

        Button payBtn = UiHelper.primaryButton(act,
                resolvedFee == 0L
                        ? (isAlreadyLive ? ("Extend +" + boostDays + "d Free") : "Activate Homepage Banner Free")
                        : ("Pay " + Models.formatUgx(resolvedFee) + " & Boost"));
        payBtn.setBackground(UiHelper.roundedBg(act, UiHelper.AMBER_BRIGHT, 8));
        payBtn.setTextColor(UiHelper.SLATE_950);
        box.addView(payBtn);

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(box)
                .setNegativeButton("Cancel", null)
                .create();

        payBtn.setOnClickListener(v -> {
            final String mPhone = momoEt.getText().toString().trim();
            if (resolvedFee > 0L && mPhone.replaceAll("\\D", "").length() < 9) {
                UiHelper.showFeedback(act, fb, "Enter a valid MTN or Airtel number.", true);
                return;
            }
            payBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, resolvedFee == 0L ? "Activating Homepage Banner..." : "Sending PIN prompt...", false);

            new Thread(() -> {
                try {
                    String liveToken = FirebaseRestClient.ensureFreshIdToken(act);
                    if (liveToken == null || liveToken.trim().isEmpty()) {
                        throw new FirebaseRestClient.AuthRequiredException("Authentication required. Please sign in with Google before boosting your listing.");
                    }
                    if (resolvedFee == 0L) {
                        FirebaseRestClient.boostListing(ad, boostDays, 0L, null, null, null);
                        MAIN.post(() -> {
                            dlg.dismiss();
                            Toast.makeText(act, "Listing is now live on the Homepage Banner!", Toast.LENGTH_SHORT).show();
                            act.renderCurrentTab();
                        });
                        return;
                    }
                    String email = act.currentUser != null ? act.currentUser.email : "seller@kumpimarketuganda.com";
                    String name = act.currentUser != null ? act.currentUser.name : ad.sellerName;
                    JjumaPayClient.CreateResult cr = JjumaPayClient.createSession(
                            resolvedFee, "boost", "boost", name, mPhone, email, "Homepage Banner Boost: " + ad.title, liveToken
                    );
                    if (!cr.success || cr.transactionId.isEmpty()) throw new Exception(cr.error);

                    JjumaPayClient.QuoteResult qt = JjumaPayClient.getQuote(cr.transactionId, resolvedFee);
                    long tot = qt.totalToPay > 0L ? qt.totalToPay : resolvedFee;
                    JjumaPayClient.PayResult pr = JjumaPayClient.initiateMobileMoneyPrompt(
                            cr.transactionId, name, mPhone, email, resolvedFee, tot, liveToken
                    );
                    if (!pr.success) throw new Exception(pr.error);

                    String finalRef = Models.nonEmpty(pr.referenceCode, cr.reference);
                    boolean verified = pr.verified;
                    if (!verified) {
                        MAIN.post(() -> UiHelper.showFeedback(act, fb, "Approve Mobile Money PIN on your phone...", false));
                        for (int i = 0; i < 12; i++) {
                            Thread.sleep(3500L);
                            JjumaPayClient.StatusResult st = JjumaPayClient.checkPaymentStatus(cr.transactionId, finalRef, pr.clientRequestId);
                            if (!Models.nonEmpty(st.referenceCode, "").isEmpty()) {
                                finalRef = st.referenceCode;
                            }
                            if (st.verified) {
                                verified = true;
                                break;
                            }
                            if ("failed".equals(st.status) || "cancelled".equals(st.status) || "rejected".equals(st.status)) {
                                throw new Exception("Payment " + st.status);
                            }
                        }
                    }
                    if (!verified) throw new Exception("Payment not yet confirmed. Please approve PIN and try again.");
                    FirebaseRestClient.boostListing(
                            ad, boostDays, resolvedFee,
                            cr.transactionId, finalRef, pr.clientRequestId
                    );
                    MAIN.post(() -> {
                        dlg.dismiss();
                        Toast.makeText(act, "Homepage Banner Boost activated for " + boostDays + " days!", Toast.LENGTH_SHORT).show();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        payBtn.setEnabled(true);
                        String msg = FirebaseRestClient.formatNetworkError(e, null);
                        UiHelper.showFeedback(act, fb, msg, true);
                        if (act.isAuthError(e)) {
                            dlg.dismiss();
                            act.showAuthExpiredDialog(msg);
                        }
                    });
                }
            }).start();
        });

        dlg.show();
    }

    public static void showPostWantedDialog(final MainActivity act) {
        if (act.currentUser == null) {
            Toast.makeText(act, "Please sign in first to post a Buyer Wanted Request.", Toast.LENGTH_LONG).show();
            act.openAuthFromPrompt(false);
            return;
        }
        if (act.currentUser.needsOnboarding()) {
            Toast.makeText(act, "Complete your quick profile registration first.", Toast.LENGTH_LONG).show();
            act.switchTab(4);
            return;
        }
        if (act.currentUser.isSuspended()) {
            Toast.makeText(act, "Your account is suspended and cannot post Wanted Requests.", Toast.LENGTH_LONG).show();
            return;
        }
        if (!act.currentUser.canPostWanted) {
            Toast.makeText(act, "Posting Wanted Requests is disabled for your account.", Toast.LENGTH_LONG).show();
            return;
        }
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Post Buyer Wanted Request"), UiHelper.marginBottom(act, 4));
        TextView hint = new TextView(act);
        hint.setText("Tell verified Uganda sellers what you want to buy and your budget.");
        hint.setTextColor(UiHelper.SLATE_600);
        hint.setTextSize(12.5f);
        box.addView(hint, UiHelper.marginBottom(act, 12));

        EditText titleEt = UiHelper.makeInput(act, "What are you looking for? *");
        EditText budgetEt = UiHelper.makeInput(act, "Estimated Budget in UGX (Optional)");
        budgetEt.setInputType(InputType.TYPE_CLASS_NUMBER);

        List<Models.CategoryOption> catOpts = new ArrayList<>();
        for (Models.CategoryOption c : act.categories) {
            if (!"all".equals(c.id)) catOpts.add(c);
        }
        Spinner catSp = new Spinner(act);
        catSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, catOpts));
        UiHelper.styleSpinner(act, catSp);

        Spinner distSp = new Spinner(act);
        distSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, Models.UGANDA_DISTRICTS));
        UiHelper.styleSpinner(act, distSp);
        if (act.currentUser != null) {
            for (int i = 0; i < Models.UGANDA_DISTRICTS.length; i++) {
                if (Models.UGANDA_DISTRICTS[i].equalsIgnoreCase(act.currentUser.district)) {
                    distSp.setSelection(i);
                    break;
                }
            }
        }

        EditText phoneEt = UiHelper.makeInput(act, "Your Contact / WhatsApp Phone *");
        phoneEt.setInputType(InputType.TYPE_CLASS_PHONE);
        if (act.currentUser != null && !act.currentUser.phone.isEmpty()) {
            phoneEt.setText(act.currentUser.phone);
        }

        EditText descEt = UiHelper.makeInput(act, "Specs, condition, or delivery details *");
        descEt.setMinLines(3);
        descEt.setGravity(Gravity.TOP | Gravity.START);

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        Button postBtn = UiHelper.primaryButton(act, "Publish Wanted Request");

        box.addView(titleEt, UiHelper.marginBottom(act, 10));
        box.addView(budgetEt, UiHelper.marginBottom(act, 10));
        box.addView(catSp, UiHelper.marginBottom(act, 10));
        box.addView(distSp, UiHelper.marginBottom(act, 10));
        box.addView(phoneEt, UiHelper.marginBottom(act, 10));
        box.addView(descEt, UiHelper.marginBottom(act, 12));
        box.addView(fb, UiHelper.marginBottom(act, 10));
        box.addView(postBtn, UiHelper.fullWidthParams());
        sv.addView(box, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Cancel", null)
                .create();

        postBtn.setOnClickListener(v -> {
            String t = titleEt.getText().toString().trim();
            String ph = phoneEt.getText().toString().trim();
            String d = descEt.getText().toString().trim();
            long budget = act.parseLongSafe(budgetEt.getText().toString());
            Models.CategoryOption cat = (Models.CategoryOption) catSp.getSelectedItem();
            String dist = (String) distSp.getSelectedItem();
            if (t.isEmpty() || ph.isEmpty() || d.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Please fill in Title, Phone, and Description.", true);
                return;
            }
            postBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Publishing buyer request...", false);
            new Thread(() -> {
                try {
                    Models.WantedRequest created = FirebaseRestClient.createWantedRequest(
                            act.currentUser, t, d, cat, dist, ph, budget);
                    MAIN.post(() -> {
                        act.wantedRequests.add(0, created);
                        dlg.dismiss();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        postBtn.setEnabled(true);
                        String msg = FirebaseRestClient.formatNetworkError(e, null);
                        UiHelper.showFeedback(act, fb, msg, true);
                        if (act.isAuthError(e)) {
                            act.showAuthExpiredDialog(msg);
                        }
                    });
                }
            }).start();
        });
        dlg.show();
    }

    public static void showForgotPasswordDialog(final MainActivity act, String prefillEmail) {
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Reset Your Password"), UiHelper.marginBottom(act, 6));
        EditText emailEt = UiHelper.makeInput(act, "Registered Gmail Address (@gmail.com only)");
        emailEt.setInputType(InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        if (prefillEmail != null) emailEt.setText(prefillEmail);
        box.addView(emailEt, UiHelper.marginBottom(act, 10));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        box.addView(fb, UiHelper.marginBottom(act, 10));

        Button sendBtn = UiHelper.primaryButton(act, "Send Reset Email");
        box.addView(sendBtn, UiHelper.fullWidthParams());

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(box)
                .setNegativeButton("Close", null)
                .create();

        sendBtn.setOnClickListener(v -> {
            String em = emailEt.getText().toString().trim();
            if (!FirebaseRestClient.isAllowedGmailEmail(em)) {
                UiHelper.showFeedback(act, fb, FirebaseRestClient.GMAIL_ONLY_ERROR, true);
                return;
            }
            sendBtn.setEnabled(false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.sendPasswordReset(em);
                    MAIN.post(() -> {
                        UiHelper.showFeedback(act, fb, "Password reset link sent to " + em + ". Check your inbox or spam.", false);
                        sendBtn.setEnabled(true);
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        sendBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, e.getMessage(), true);
                    });
                }
            }).start();
        });
        dlg.show();
    }

    public static void showHowItWorksDialog(final MainActivity act) {
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        TextView ey = UiHelper.labelText(act, "ABOUT KUMPI MARKET UGANDA");
        ey.setTextColor(UiHelper.EMERALD);
        ey.setTextSize(10);
        box.addView(ey);

        TextView head = UiHelper.sectionHeader(act, "How Kumpi Market Works");
        head.setTextSize(17);
        box.addView(head, UiHelper.marginBottom(act, 4));

        TextView intro = new TextView(act);
        intro.setText("We connect Ugandan sellers, farmers, entrepreneurs, and service providers directly with serious buyers. Buyers pay zero checkout fees, and sellers keep 100% of their sale.");
        intro.setTextColor(UiHelper.SLATE_600);
        intro.setTextSize(12.5f);
        box.addView(intro, UiHelper.marginBottom(act, 10));

        String[][] steps = new String[][]{
                {"1", "Sellers Advertise", "Post your item with photos and price. Pay via MTN MoMo or Airtel Money."},
                {"2", "Buyers Discover", "Buyers search by keyword, district, category, or condition."},
                {"3", "Direct Contact", "Connect directly via Phone call or WhatsApp. Inspect in person."}
        };
        for (String[] s : steps) {
            LinearLayout card = new LinearLayout(act);
            card.setOrientation(LinearLayout.HORIZONTAL);
            card.setGravity(Gravity.CENTER_VERTICAL);
            card.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_200, 10));
            card.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10));

            TextView badge = new TextView(act);
            badge.setText(s[0]);
            badge.setTextColor(Color.WHITE);
            badge.setTextSize(12);
            badge.setTypeface(null, Typeface.BOLD);
            badge.setGravity(Gravity.CENTER);
            badge.setBackground(UiHelper.roundedBg(act, "2".equals(s[0]) ? UiHelper.SLATE_900 : UiHelper.EMERALD, 6));
            LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 24), UiHelper.dp(act, 24));
            bLp.rightMargin = UiHelper.dp(act, 10);
            badge.setLayoutParams(bLp);
            card.addView(badge);

            LinearLayout txtCol = new LinearLayout(act);
            txtCol.setOrientation(LinearLayout.VERTICAL);
            txtCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            TextView st = new TextView(act);
            st.setText(s[1]);
            st.setTextColor(UiHelper.SLATE_900);
            st.setTextSize(13);
            st.setTypeface(null, Typeface.BOLD);
            txtCol.addView(st);
            TextView sd = new TextView(act);
            sd.setText(s[2]);
            sd.setTextColor(UiHelper.SLATE_600);
            sd.setTextSize(11.5f);
            txtCol.addView(sd);
            card.addView(txtCol);
            box.addView(card, UiHelper.marginBottom(act, 8));
        }

        long stdFee = act.settings.freePostingEnabled ? 0L : act.settings.standardListingFeeUgx;
        LinearLayout feeNote = new LinearLayout(act);
        feeNote.setOrientation(LinearLayout.VERTICAL);
        feeNote.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_LIGHT, Color.parseColor("#A7F3D0"), 10));
        feeNote.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
        TextView fnTitle = new TextView(act);
        fnTitle.setText("WHY DO WE CHARGE A LISTING FEE?");
        fnTitle.setTextColor(UiHelper.EMERALD_DEEP);
        fnTitle.setTextSize(10.5f);
        fnTitle.setTypeface(null, Typeface.BOLD);
        feeNote.addView(fnTitle);
        TextView fnBody = new TextView(act);
        fnBody.setText("The small fee (from " + Models.formatUgx(stdFee) + ") guarantees that only genuine, serious sellers advertise, protecting buyers from spam and fraud.");
        fnBody.setTextColor(UiHelper.EMERALD_DARK);
        fnBody.setTextSize(11.5f);
        feeNote.addView(fnBody);
        box.addView(feeNote, UiHelper.marginBottom(act, 10));

        LinearLayout supRow = new LinearLayout(act);
        supRow.setOrientation(LinearLayout.HORIZONTAL);
        supRow.setGravity(Gravity.CENTER_VERTICAL);
        supRow.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_200, 10));
        supRow.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
        TextView supLbl = new TextView(act);
        supLbl.setText("Official Support:\nsupport@kumpimarketuganda.com");
        supLbl.setTextColor(UiHelper.SLATE_900);
        supLbl.setTextSize(11.5f);
        supLbl.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        supRow.addView(supLbl);
        Button supBtn = UiHelper.smallPillButton(act, "Contact Support", UiHelper.EMERALD, Color.WHITE);
        supRow.addView(supBtn);
        box.addView(supRow, UiHelper.marginBottom(act, 12));

        Button postNowBtn = UiHelper.primaryButton(act, "Post an Ad Now");
        box.addView(postNowBtn, UiHelper.fullWidthParams());

        sv.addView(box, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Close", null)
                .create();

        supBtn.setOnClickListener(v -> {
            dlg.dismiss();
            showSupportDialog(act);
        });
        postNowBtn.setOnClickListener(v -> {
            dlg.dismiss();
            act.switchTab(2);
        });
        dlg.show();
    }

    public static void showPricingPackagesDialog(final MainActivity act) {
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        sv.setBackgroundColor(UiHelper.BG_PAGE);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 14);
        box.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, "Advertisement Visibility & Packages");
        head.setTextSize(17);
        head.setTextColor(UiHelper.SLATE_950);
        box.addView(head, UiHelper.marginBottom(act, 2));

        boolean isBiz = act.currentUser != null && (act.currentUser.isBusinessAccount() || act.currentUser.isAdmin());
        TextView sub = new TextView(act);
        sub.setText(isBiz
                ? "Business Account: Regular + Business Pro, Business Golden & Diamond unlocked."
                : (act.currentUser != null
                ? "Regular Account Packages · MTN MoMo & Airtel Money · Zero buyer commission."
                : "Pay in UGX via MTN MoMo or Airtel Money · Zero buyer commission."));
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12);
        box.addView(sub, UiHelper.marginBottom(act, 10));

        boolean freePost = act.settings.freePostingEnabled;
        boolean freeRenew = act.settings.freeRenewalEnabled;
        if (freePost) {
            LinearLayout banner = new LinearLayout(act);
            banner.setOrientation(LinearLayout.HORIZONTAL);
            banner.setGravity(Gravity.CENTER_VERTICAL);
            banner.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_LIGHT, UiHelper.EMERALD, 8));
            banner.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));

            ImageView bIcon = new ImageView(act);
            bIcon.setImageBitmap(UiHelper.drawVectorIcon(act, "check", UiHelper.EMERALD_DARK, 16));
            LinearLayout.LayoutParams biLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 16), UiHelper.dp(act, 16));
            biLp.rightMargin = UiHelper.dp(act, 8);
            bIcon.setLayoutParams(biLp);
            banner.addView(bIcon);

            TextView bannerTv = new TextView(act);
            bannerTv.setText("Free Ad Posting Promo Active — Publish any new ad for UGX 0.");
            bannerTv.setTextColor(UiHelper.EMERALD_DEEP);
            bannerTv.setTextSize(11.5f);
            bannerTv.setTypeface(null, Typeface.BOLD);
            bannerTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            banner.addView(bannerTv);
            box.addView(banner, UiHelper.marginBottom(act, 10));
        }

        List<Models.ListingPackage> pkgs = Models.getPackagesForAccount(act.settings, act.currentUser, true, false);
        final AlertDialog[] holder = new AlertDialog[1];

        for (final Models.ListingPackage pkg : pkgs) {
            boolean isRenew = pkg.isRenewal || "renew".equals(pkg.id);
            boolean isZero = (!isRenew && freePost) || (isRenew && freeRenew);
            UiHelper.PackageVisual v = UiHelper.getPackageVisual(pkg.id);

            LinearLayout card = new LinearLayout(act);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setBackground(UiHelper.outlinedBg(act, Color.WHITE, v.borderColor, 10));
            card.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12));

            // 1. Top row: Icon box + Rectangular Badge
            LinearLayout top = new LinearLayout(act);
            top.setOrientation(LinearLayout.HORIZONTAL);
            top.setGravity(Gravity.CENTER_VERTICAL);

            FrameLayout iconBox = new FrameLayout(act);
            iconBox.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_50, UiHelper.SLATE_200, 6));
            LinearLayout.LayoutParams ibLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 30), UiHelper.dp(act, 30));
            ibLp.rightMargin = UiHelper.dp(act, 8);
            iconBox.setLayoutParams(ibLp);
            ImageView pIcon = new ImageView(act);
            pIcon.setImageBitmap(UiHelper.drawVectorIcon(act, v.iconKind, UiHelper.SLATE_900, 16));
            pIcon.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(act, 16), UiHelper.dp(act, 16), Gravity.CENTER));
            iconBox.addView(pIcon);
            top.addView(iconBox);

            String badgeLabel = "business".equalsIgnoreCase(pkg.allowedAccountTypes)
                    ? (Models.nonEmpty(pkg.badge, pkg.name).toUpperCase(Locale.US) + " · BIZ")
                    : Models.nonEmpty(pkg.badge, pkg.name).toUpperCase(Locale.US);
            TextView badgeTv = UiHelper.badgeBoxTv(act, badgeLabel, v.badgeBg, v.badgeFg);
            badgeTv.setEllipsize(TextUtils.TruncateAt.END);
            top.addView(badgeTv);
            card.addView(top, UiHelper.marginBottom(act, 8));

            // 2. Title & Tagline
            TextView nm = new TextView(act);
            nm.setText(Models.nonEmpty(pkg.name, pkg.id));
            nm.setTextColor(UiHelper.SLATE_950);
            nm.setTextSize(15f);
            nm.setTypeface(null, Typeface.BOLD);
            card.addView(nm);

            if (!Models.nonEmpty(pkg.tagline, "").isEmpty()) {
                TextView tl = new TextView(act);
                tl.setText(pkg.tagline);
                tl.setTextColor(UiHelper.SLATE_600);
                tl.setTextSize(12f);
                tl.setMaxLines(2);
                tl.setEllipsize(TextUtils.TruncateAt.END);
                tl.setPadding(0, UiHelper.dp(act, 2), 0, UiHelper.dp(act, 8));
                card.addView(tl);
            } else {
                View sp = new View(act);
                sp.setLayoutParams(new LinearLayout.LayoutParams(1, UiHelper.dp(act, 6)));
                card.addView(sp);
            }

            // 3. Bordered Pricing Strip (exact match to PricingPackagesModal.tsx)
            LinearLayout priceStrip = new LinearLayout(act);
            priceStrip.setOrientation(LinearLayout.VERTICAL);
            priceStrip.setBackgroundColor(UiHelper.SLATE_50);
            priceStrip.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));

            LinearLayout priceLine = new LinearLayout(act);
            priceLine.setOrientation(LinearLayout.HORIZONTAL);
            priceLine.setGravity(Gravity.CENTER_VERTICAL);

            TextView mainPriceTv = new TextView(act);
            if (isZero) {
                mainPriceTv.setText(pkg.listingQuantity > 1
                        ? ("FREE CLAIM (Up to " + pkg.listingQuantity + ")")
                        : "FREE (UGX 0)");
                mainPriceTv.setTextColor(UiHelper.EMERALD_DARK);
            } else {
                mainPriceTv.setText(Models.formatUgx(pkg.feeUgx));
                mainPriceTv.setTextColor(UiHelper.SLATE_950);
            }
            mainPriceTv.setTextSize(16f);
            mainPriceTv.setTypeface(null, Typeface.BOLD);
            priceLine.addView(mainPriceTv);

            if (isZero && pkg.feeUgx > 0) {
                TextView strikeTv = new TextView(act);
                strikeTv.setText(Models.formatUgx(pkg.feeUgx));
                strikeTv.setTextColor(UiHelper.SLATE_500);
                strikeTv.setTextSize(12f);
                strikeTv.setPaintFlags(strikeTv.getPaintFlags() | Paint.STRIKE_THRU_TEXT_FLAG);
                LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                sLp.leftMargin = UiHelper.dp(act, 8);
                strikeTv.setLayoutParams(sLp);
                priceLine.addView(strikeTv);
            }
            priceStrip.addView(priceLine);

            TextView durQtyTv = new TextView(act);
            String qtyTxt = pkg.listingQuantity > 1
                    ? ("Up to " + pkg.listingQuantity + " listings")
                    : "1 product listing";
            durQtyTv.setText(pkg.durationDays + " Days · " + qtyTxt);
            durQtyTv.setTextColor(UiHelper.SLATE_600);
            durQtyTv.setTextSize(11f);
            durQtyTv.setTypeface(null, Typeface.BOLD);
            priceStrip.addView(durQtyTv);

            if (isBiz && !isRenew && !freePost) {
                TextView addonTv = new TextView(act);
                long bP = pkg.boostPriceUgx > 0 ? pkg.boostPriceUgx : 5000L;
                long fP = pkg.featuredPriceUgx > 0 ? pkg.featuredPriceUgx : 10000L;
                addonTv.setText("Optional Add-ons: Boost +" + Models.formatUgx(bP) + " · Featured +" + Models.formatUgx(fP));
                addonTv.setTextColor(Color.parseColor("#92400E"));
                addonTv.setTextSize(10.5f);
                addonTv.setTypeface(null, Typeface.BOLD);
                addonTv.setPadding(0, UiHelper.dp(act, 3), 0, 0);
                priceStrip.addView(addonTv);
            }

            card.addView(UiHelper.hairlineDivider(act, UiHelper.SLATE_200));
            card.addView(priceStrip, UiHelper.fullWidthParams());
            card.addView(UiHelper.hairlineDivider(act, UiHelper.SLATE_200), UiHelper.marginBottom(act, 8));

            // 4. Checkmarked Features List
            if (pkg.features != null && !pkg.features.isEmpty()) {
                int maxFeat = Math.min(4, pkg.features.size());
                for (int fIdx = 0; fIdx < maxFeat; fIdx++) {
                    LinearLayout fRow = new LinearLayout(act);
                    fRow.setOrientation(LinearLayout.HORIZONTAL);
                    fRow.setGravity(Gravity.CENTER_VERTICAL);

                    ImageView chk = new ImageView(act);
                    chk.setImageBitmap(UiHelper.drawVectorIcon(act, "check", UiHelper.EMERALD_DARK, 13));
                    LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 13), UiHelper.dp(act, 13));
                    cLp.rightMargin = UiHelper.dp(act, 6);
                    chk.setLayoutParams(cLp);
                    fRow.addView(chk);

                    TextView fTv = new TextView(act);
                    fTv.setText(pkg.features.get(fIdx));
                    fTv.setTextColor(UiHelper.SLATE_700);
                    fTv.setTextSize(11.5f);
                    fTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                    fRow.addView(fTv);

                    card.addView(fRow, UiHelper.marginBottom(act, 4));
                }
                View fGap = new View(act);
                fGap.setLayoutParams(new LinearLayout.LayoutParams(1, UiHelper.dp(act, 4)));
                card.addView(fGap);
            }

            // 5. Crisp CTA Button matching package theme
            Button chooseBtn = UiHelper.primaryButton(act,
                    isRenew ? "Renew Expired Ad" : ("Choose " + Models.nonEmpty(pkg.name, pkg.id)));
            chooseBtn.setBackground(UiHelper.roundedBg(act, v.btnBg, 8));
            chooseBtn.setTextColor(v.btnFg);
            chooseBtn.setTextSize(13f);
            chooseBtn.setMinHeight(UiHelper.dp(act, 40));
            chooseBtn.setMinimumHeight(UiHelper.dp(act, 40));
            chooseBtn.setOnClickListener(vw -> {
                if (holder[0] != null) holder[0].dismiss();
                if (isRenew) {
                    act.dashboardSubTab = 0;
                    act.switchTab(4);
                } else {
                    act.selectedPackageForPost = pkg.id;
                    act.switchTab(2);
                }
            });
            card.addView(chooseBtn, UiHelper.fullWidthParams());
            box.addView(card, UiHelper.marginBottom(act, 10));
        }

        TextView payFoot = new TextView(act);
        payFoot.setText("MTN MoMo (*165#) · Airtel Money (*185#) · 0% Commission");
        payFoot.setTextColor(UiHelper.SLATE_600);
        payFoot.setTextSize(11f);
        payFoot.setTypeface(null, Typeface.BOLD);
        payFoot.setGravity(Gravity.CENTER);
        payFoot.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 8));
        payFoot.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
        box.addView(payFoot, UiHelper.marginBottom(act, 6));

        sv.addView(box, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        holder[0] = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Close", null)
                .create();
        holder[0].show();
    }

    public static void showSupportDialog(final MainActivity act) {
        final String SUPPORT_EMAIL = "support@kumpimarketuganda.com";
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, "Contact Official Support");
        head.setTextSize(17);
        box.addView(head);
        TextView sub = new TextView(act);
        sub.setText("Kumpi Market Uganda Help & Safety Desk • Mon–Sun 8:00 AM–10:00 PM EAT");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(11.5f);
        box.addView(sub, UiHelper.marginBottom(act, 10));

        LinearLayout phoneBanner = new LinearLayout(act);
        phoneBanner.setOrientation(LinearLayout.HORIZONTAL);
        phoneBanner.setGravity(Gravity.CENTER_VERTICAL);
        phoneBanner.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_LIGHT, Color.parseColor("#A7F3D0"), 12));
        phoneBanner.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10));
        ImageView phoneIco = new ImageView(act);
        phoneIco.setImageBitmap(UiHelper.drawVectorIcon(act, "phone", UiHelper.EMERALD_DARK, 18));
        LinearLayout.LayoutParams phIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 18), UiHelper.dp(act, 18));
        phIcoLp.rightMargin = UiHelper.dp(act, 8);
        phoneIco.setLayoutParams(phIcoLp);
        phoneBanner.addView(phoneIco);
        TextView phoneTv = new TextView(act);
        phoneTv.setText("OFFICIAL CONTACT\n" + MainActivity.OFFICIAL_CONTACT_PHONE);
        phoneTv.setTextColor(UiHelper.EMERALD_DEEP);
        phoneTv.setTextSize(12);
        phoneTv.setTypeface(null, Typeface.BOLD);
        phoneTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        phoneBanner.addView(phoneTv);
        Button callPhoneBtn = UiHelper.smallPillButton(act, "Call", UiHelper.EMERALD_DARK, Color.WHITE);
        callPhoneBtn.setOnClickListener(v -> {
            try {
                act.startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse(MainActivity.OFFICIAL_CONTACT_TEL)));
            } catch (Exception e) {
                Toast.makeText(act, MainActivity.OFFICIAL_CONTACT_PHONE, Toast.LENGTH_SHORT).show();
            }
        });
        phoneBanner.addView(callPhoneBtn);
        box.addView(phoneBanner, UiHelper.marginBottom(act, 10));

        LinearLayout emailBanner = new LinearLayout(act);
        emailBanner.setOrientation(LinearLayout.HORIZONTAL);
        emailBanner.setGravity(Gravity.CENTER_VERTICAL);
        emailBanner.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_LIGHT, Color.parseColor("#A7F3D0"), 12));
        emailBanner.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10));
        TextView emailTv = new TextView(act);
        emailTv.setText("OFFICIAL SUPPORT EMAIL\n" + SUPPORT_EMAIL);
        emailTv.setTextColor(UiHelper.EMERALD_DEEP);
        emailTv.setTextSize(12);
        emailTv.setTypeface(null, Typeface.BOLD);
        emailTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        emailBanner.addView(emailTv);

        Button copyBtn = UiHelper.smallPillButton(act, "Copy", Color.WHITE, UiHelper.EMERALD_DARK);
        copyBtn.setOnClickListener(v -> {
            ClipboardManager cm = (ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(ClipData.newPlainText("Support Email", SUPPORT_EMAIL));
            }
            copyBtn.setText("Copied!");
            Toast.makeText(act, "Copied " + SUPPORT_EMAIL + " to clipboard!", Toast.LENGTH_SHORT).show();
        });
        emailBanner.addView(copyBtn);
        box.addView(emailBanner, UiHelper.marginBottom(act, 10));

        LinearLayout mailRow = new LinearLayout(act);
        mailRow.setOrientation(LinearLayout.HORIZONTAL);
        Button mailAppBtn = UiHelper.secondaryButton(act, "Open Email App");
        mailAppBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        mailAppBtn.setOnClickListener(v -> {
            try {
                Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:" + SUPPORT_EMAIL));
                i.putExtra(Intent.EXTRA_SUBJECT, "Inquiry - Kumpi Market Uganda");
                act.startActivity(Intent.createChooser(i, "Email Support"));
            } catch (Exception e) {
                Toast.makeText(act, "Copied: " + SUPPORT_EMAIL, Toast.LENGTH_SHORT).show();
            }
        });
        mailRow.addView(mailAppBtn);

        View sp = new View(act);
        sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));
        mailRow.addView(sp);

        Button gmailBtn = UiHelper.secondaryButton(act, "Open Gmail");
        gmailBtn.setTextColor(UiHelper.RED);
        gmailBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        gmailBtn.setOnClickListener(v -> {
            try {
                String url = "https://mail.google.com/mail/?view=cm&fs=1&to=" + Uri.encode(SUPPORT_EMAIL)
                        + "&su=" + Uri.encode("Inquiry - Kumpi Market Uganda");
                act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception ignored) {}
        });
        mailRow.addView(gmailBtn);
        box.addView(mailRow, UiHelper.marginBottom(act, 10));

        TextView socDeskLbl = new TextView(act);
        socDeskLbl.setText("OFFICIAL SOCIAL MEDIA CHANNELS");
        socDeskLbl.setTextColor(UiHelper.SLATE_600);
        socDeskLbl.setTextSize(10.5f);
        socDeskLbl.setTypeface(null, Typeface.BOLD);
        box.addView(socDeskLbl, UiHelper.marginBottom(act, 6));

        LinearLayout socSupportRow = new LinearLayout(act);
        socSupportRow.setOrientation(LinearLayout.HORIZONTAL);
        View supFbBtn = act.makeSocialButton("Facebook", "facebook",
                Color.parseColor("#1877F2"), Color.parseColor("#2563EB"), MainActivity.SOCIAL_FACEBOOK_URL);
        supFbBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        View supSocSp = new View(act);
        supSocSp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));
        View supXBtn = act.makeSocialButton("@KMUgandacom", "x_social",
                UiHelper.SLATE_900, UiHelper.SLATE_700, MainActivity.SOCIAL_X_URL);
        supXBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        socSupportRow.addView(supFbBtn);
        socSupportRow.addView(supSocSp);
        socSupportRow.addView(supXBtn);
        box.addView(socSupportRow, UiHelper.marginBottom(act, 12));

        box.addView(UiHelper.sectionHeader(act, "Send Quick Support Message"), UiHelper.marginBottom(act, 6));
        EditText contactEt = UiHelper.makeInput(act, "Your Phone Number or Email *");
        if (act.currentUser != null) {
            contactEt.setText(!act.currentUser.email.isEmpty() ? act.currentUser.email : act.currentUser.phone);
        }
        EditText subjEt = UiHelper.makeInput(act, "Subject (Payment, Listing help, Verification...)");
        EditText msgEt = UiHelper.makeInput(act, "How can we help you today? *");
        msgEt.setMinLines(3);

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        Button sendBtn = UiHelper.primaryButton(act, "Submit Message to Support");

        box.addView(contactEt, UiHelper.marginBottom(act, 10));
        box.addView(subjEt, UiHelper.marginBottom(act, 10));
        box.addView(msgEt, UiHelper.marginBottom(act, 10));
        box.addView(fb, UiHelper.marginBottom(act, 10));
        box.addView(sendBtn, UiHelper.fullWidthParams());

        sv.addView(box, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Close", null)
                .create();

        sendBtn.setOnClickListener(v -> {
            String msg = msgEt.getText().toString().trim();
            String cnt = contactEt.getText().toString().trim();
            if (msg.isEmpty() || cnt.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Please provide your contact and message.", true);
                return;
            }
            sendBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Sending message...", false);
            new Thread(() -> {
                try {
                    String subj = subjEt.getText().toString().trim().isEmpty()
                            ? "Support Desk Inquiry"
                            : subjEt.getText().toString().trim();
                    String sName = act.currentUser != null ? act.currentUser.name : cnt;
                    String sEmail = (act.currentUser != null && !act.currentUser.email.isEmpty())
                            ? act.currentUser.email : cnt;
                    FirebaseRestClient.submitPrivacyComplaint(act, "contact", sName, sEmail, subj,
                            "Contact: " + cnt + "\n" + msg);
                } catch (Exception ignored) {}
                MAIN.post(() -> {
                    dlg.dismiss();
                    Toast.makeText(act, "Message received by Official Support (" + SUPPORT_EMAIL + ").", Toast.LENGTH_LONG).show();
                });
            }).start();
        });
        dlg.show();
    }

    public static void showPrivacySafetyDialog(final MainActivity act, int initialTab) {
        final String SUPPORT_EMAIL = "support@kumpimarketuganda.com";
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        root.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, "Privacy, Safety & Data Controls");
        head.setTextSize(17);
        root.addView(head, UiHelper.marginBottom(act, 4));
        TextView sub = new TextView(act);
        sub.setText("Kumpi Market Uganda • Transparent User Accounts, Policies & Complaints");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(11.5f);
        root.addView(sub, UiHelper.marginBottom(act, 10));

        final int[] curTab = new int[]{Math.max(0, Math.min(3, initialTab))};

        HorizontalScrollView tabScroll = new HorizontalScrollView(act);
        tabScroll.setHorizontalScrollBarEnabled(false);
        LinearLayout tabRow = new LinearLayout(act);
        tabRow.setOrientation(LinearLayout.HORIZONTAL);
        final String[] tabLabels = new String[]{
                "Privacy Policy", "Terms & Conditions", "Your Data & Deletion", "Contact & Complaints"
        };
        final Button[] tabBtns = new Button[4];
        tabScroll.addView(tabRow);
        root.addView(tabScroll, UiHelper.marginBottom(act, 12));

        LinearLayout bodyContainer = new LinearLayout(act);
        bodyContainer.setOrientation(LinearLayout.VERTICAL);
        root.addView(bodyContainer);

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Close", null)
                .create();

        final Runnable[] renderTab = new Runnable[1];
        renderTab[0] = () -> {
            for (int i = 0; i < 4; i++) {
                boolean sel = (i == curTab[0]);
                tabBtns[i].setBackground(sel
                        ? UiHelper.roundedBg(act, UiHelper.EMERALD, 10)
                        : UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 10));
                tabBtns[i].setTextColor(sel ? Color.WHITE : UiHelper.SLATE_900);
            }
            bodyContainer.removeAllViews();

            if (curTab[0] == 0) {
                addPolicySection(act, bodyContainer, "KUMPI MARKET UGANDA \u2013 PRIVACY POLICY",
                        "Effective Date: 1 December 2026\n"
                                + "Last Updated: 1 December 2026\n\n"
                                + "Website: https://www.kumpimarketuganda.com/\n"
                                + "Email: support@kumpimarketuganda.com");
                addPolicySection(act, bodyContainer, "1. INTRODUCTION",
                        "Welcome to Kumpi Market Uganda.\n\n"
                                + "Kumpi Market Uganda (\"Kumpi\", \"we\", \"our\", or \"us\") respects your privacy and is committed to protecting the personal information of everyone who uses our website, services and marketplace platform.\n\n"
                                + "This Privacy Policy explains how we collect, receive, use, store, process, protect, share and manage personal information when you visit our website, create an account, publish advertisements, purchase listing packages, communicate with other users or otherwise use our services.\n\n"
                                + "Kumpi Market Uganda operates as an online classified marketplace that connects buyers and sellers across Uganda.\n\n"
                                + "Our platform allows individuals and businesses to advertise products, discover available goods and services, and communicate directly with other users.\n\n"
                                + "By using our website or services, you acknowledge that you have read this Privacy Policy.\n\n"
                                + "Where applicable law requires consent, we will request it separately and will not treat general website usage as consent to every type of data processing.");
                addPolicySection(act, bodyContainer, "2. INFORMATION WE COLLECT",
                        "We collect only the information reasonably necessary to operate, maintain, secure and improve our marketplace, subject to applicable legal requirements.\n\n"
                                + "The information we may collect includes:\n\n"
                                + "2.1 Personal and Account Information\n"
                                + "When you register or use Kumpi Market Uganda, we may collect:\n"
                                + "\u2022 Full name.\n"
                                + "\u2022 Email address.\n"
                                + "\u2022 Telephone number.\n"
                                + "\u2022 Google account identification information.\n"
                                + "\u2022 Account profile information.\n"
                                + "\u2022 Account type, such as regular or business.\n"
                                + "\u2022 Account registration date.\n"
                                + "\u2022 Account status.\n"
                                + "\u2022 Login and authentication-related information.\n\n"
                                + "2.2 Google Sign-In and Authentication Information\n"
                                + "Kumpi may use Firebase Authentication and Google Sign-In to allow users to create accounts and securely access their accounts.\n\n"
                                + "When you sign in using Google, we may receive information made available through the authentication process, such as your email address, display name and profile information, depending on your Google account permissions.\n\n"
                                + "We do not receive your Google account password through Google Sign-In.\n\n"
                                + "Authentication services are provided through third-party infrastructure, and their processing of information is also subject to their applicable privacy policies.\n\n"
                                + "2.3 Location Information\n"
                                + "We may collect location information that you voluntarily provide, including:\n"
                                + "\u2022 Country.\n"
                                + "\u2022 Region.\n"
                                + "\u2022 District.\n"
                                + "\u2022 City or town.\n"
                                + "\u2022 Area or neighbourhood.\n"
                                + "\u2022 Seller's business location.\n"
                                + "\u2022 Product collection or delivery location, where provided.\n\n"
                                + "This information helps buyers discover advertisements relevant to their locations.\n\n"
                                + "We do not promise that every location displayed on the platform represents a user's precise physical location.\n\n"
                                + "2.4 Listing and Advertisement Information\n"
                                + "When sellers publish advertisements, we may collect:\n"
                                + "\u2022 Product or service names.\n"
                                + "\u2022 Product descriptions.\n"
                                + "\u2022 Advertised prices.\n"
                                + "\u2022 Product categories.\n"
                                + "\u2022 Product photographs.\n"
                                + "\u2022 Videos, where supported.\n"
                                + "\u2022 Seller contact information.\n"
                                + "\u2022 Product condition.\n"
                                + "\u2022 Availability information.\n"
                                + "\u2022 Location of the advertised item.\n"
                                + "\u2022 Listing package information.\n"
                                + "\u2022 Advertisement publication and expiry dates.\n\n"
                                + "Information intentionally published in a public advertisement may be visible to website visitors and other users.\n\n"
                                + "Users should avoid publishing confidential or unnecessary personal information in public advertisements.\n\n"
                                + "2.5 Payment Information\n"
                                + "Kumpi may collect and process information relating to payments for advertisement packages and other platform services.\n\n"
                                + "This may include:\n"
                                + "\u2022 Payment transaction references.\n"
                                + "\u2022 Payment amounts.\n"
                                + "\u2022 Payment dates and times.\n"
                                + "\u2022 Payment status.\n"
                                + "\u2022 Selected payment method.\n"
                                + "\u2022 Transaction confirmation information.\n"
                                + "\u2022 Relevant account and listing references.\n\n"
                                + "Payments may be processed through independent third-party payment providers.\n\n"
                                + "Where a payment provider processes your mobile money or card information, that provider is responsible for handling the information within its own payment-processing environment.\n\n"
                                + "Kumpi does not intentionally store complete bank card numbers, card security codes, or mobile money PINs.\n\n"
                                + "Users should never disclose their mobile money PINs, passwords or authentication codes to Kumpi representatives or other users.\n\n"
                                + "2.6 Technical and Device Information\n"
                                + "When you access our website, we may collect technical information, including:\n"
                                + "\u2022 IP address.\n"
                                + "\u2022 Browser type and version.\n"
                                + "\u2022 Device type.\n"
                                + "\u2022 Operating system.\n"
                                + "\u2022 Website access times.\n"
                                + "\u2022 Pages visited.\n"
                                + "\u2022 General usage information.\n"
                                + "\u2022 Error reports.\n"
                                + "\u2022 Security-related logs.\n"
                                + "\u2022 Session and authentication information.\n\n"
                                + "This information helps us maintain website performance, identify technical problems and protect our platform.");
                addPolicySection(act, bodyContainer, "3. HOW WE USE YOUR INFORMATION",
                        "Kumpi Market Uganda uses personal information for legitimate business and operational purposes, including:\n\n"
                                + "1. Creating and managing user accounts.\n"
                                + "2. Authenticating users and maintaining secure access.\n"
                                + "3. Publishing and managing advertisements.\n"
                                + "4. Connecting buyers with sellers.\n"
                                + "5. Displaying relevant products based on categories and locations.\n"
                                + "6. Processing listing package payments.\n"
                                + "7. Confirming successful payment transactions.\n"
                                + "8. Managing listing subscriptions, renewals and expiry dates.\n"
                                + "9. Preventing fraudulent accounts and misleading advertisements.\n"
                                + "10. Investigating suspicious activities and reported violations.\n"
                                + "11. Responding to customer support requests.\n"
                                + "12. Communicating important service announcements.\n"
                                + "13. Improving website functionality and user experience.\n"
                                + "14. Maintaining platform security.\n"
                                + "15. Complying with applicable Ugandan laws and lawful regulatory requests.\n"
                                + "16. Enforcing our Terms and Conditions and other applicable platform policies.\n\n"
                                + "We will not knowingly use personal information for purposes incompatible with the purposes for which it was collected without an appropriate legal basis.");
                addPolicySection(act, bodyContainer, "4. HOW WE STORE YOUR INFORMATION",
                        "Kumpi Market Uganda uses third-party technology infrastructure to operate its platform.\n\n"
                                + "Our infrastructure may include:\n\n"
                                + "4.1 Firebase Authentication\n"
                                + "Firebase Authentication is used to support account registration, authentication and login functionality.\n\n"
                                + "Authentication information is processed through Google's Firebase services.\n\n"
                                + "4.2 Cloudflare D1\n"
                                + "Cloudflare D1 is used as part of our database infrastructure to store and manage application information.\n\n"
                                + "Depending on the information required to operate the platform, this may include:\n"
                                + "\u2022 User account records.\n"
                                + "\u2022 Advertisement information.\n"
                                + "\u2022 Listing package records.\n"
                                + "\u2022 Transaction references and payment statuses.\n"
                                + "\u2022 Account settings.\n"
                                + "\u2022 Other operational information.\n\n"
                                + "4.3 Cloudflare R2\n"
                                + "Cloudflare R2 is used as part of our file and image storage infrastructure.\n\n"
                                + "It may store uploaded files such as:\n"
                                + "\u2022 Product photographs.\n"
                                + "\u2022 Advertisement images.\n"
                                + "\u2022 Other files supported by our platform.\n\n"
                                + "We take reasonable steps to restrict unauthorized access to stored information.\n\n"
                                + "The actual security of stored information also depends on the configuration and access controls implemented within our systems and service providers.");
                addPolicySection(act, bodyContainer, "5. HOW WE SHARE YOUR INFORMATION",
                        "Kumpi Market Uganda does not sell users' personal information to third parties.\n\n"
                                + "However, we may share or disclose certain information in the following circumstances:\n\n"
                                + "5.1 With Other Marketplace Users\n"
                                + "Information that you choose to publish in a public advertisement may be accessible to other users.\n\n"
                                + "This may include:\n"
                                + "\u2022 Seller names or business names.\n"
                                + "\u2022 Product photographs.\n"
                                + "\u2022 Product descriptions.\n"
                                + "\u2022 Advertised prices.\n"
                                + "\u2022 Advertised locations.\n"
                                + "\u2022 Seller contact details, where displayed.\n\n"
                                + "Buyers and sellers may use this information to contact one another and arrange transactions.\n\n"
                                + "5.2 With Service Providers\n"
                                + "We may share relevant information with service providers that help us operate our platform.\n\n"
                                + "These may include:\n"
                                + "\u2022 Google Firebase for authentication.\n"
                                + "\u2022 Cloudflare for database and file storage infrastructure.\n"
                                + "\u2022 Payment service providers for transaction processing.\n"
                                + "\u2022 Website security and infrastructure providers.\n"
                                + "\u2022 Other technical providers necessary to operate our services.\n\n"
                                + "Such providers should only process personal information for authorized purposes and subject to appropriate contractual, technical and legal safeguards.\n\n"
                                + "5.3 For Legal and Regulatory Reasons\n"
                                + "We may disclose information where reasonably necessary to:\n"
                                + "\u2022 Comply with applicable Ugandan laws.\n"
                                + "\u2022 Respond to valid legal requests.\n"
                                + "\u2022 Cooperate with authorized regulatory authorities.\n"
                                + "\u2022 Investigate suspected fraud or unlawful activities.\n"
                                + "\u2022 Protect users, Kumpi Market Uganda or other parties from serious harm.\n\n"
                                + "We will assess the legality and appropriateness of disclosure requests before responding.\n\n"
                                + "5.4 Business Transfers\n"
                                + "If Kumpi Market Uganda undergoes a merger, restructuring, acquisition or transfer of business ownership, relevant information may be transferred as part of that transaction, subject to applicable privacy laws and appropriate safeguards.");
                addPolicySection(act, bodyContainer, "6. PUBLIC INFORMATION AND USER RESPONSIBILITIES",
                        "Kumpi Market Uganda is a classified marketplace.\n\n"
                                + "Information included in public advertisements may be visible to anyone accessing the website.\n\n"
                                + "When publishing an advertisement, you understand that information you choose to make public may be viewed, copied, saved or shared by other internet users.\n\n"
                                + "You are responsible for ensuring that you do not publish:\n"
                                + "\u2022 Passwords or authentication codes.\n"
                                + "\u2022 Mobile money PINs.\n"
                                + "\u2022 Private financial information.\n"
                                + "\u2022 Sensitive personal information unrelated to your advertisement.\n\n"
                                + "We encourage buyers and sellers to communicate carefully and avoid sharing unnecessary personal information.");
                addPolicySection(act, bodyContainer, "7. DATA SECURITY",
                        "Kumpi Market Uganda takes reasonable technical and organizational measures to protect personal information against unauthorized access, disclosure, alteration, loss, misuse and destruction.\n\n"
                                + "Our security measures may include:\n"
                                + "\u2022 Authentication and account access controls.\n"
                                + "\u2022 Restricted administrative access.\n"
                                + "\u2022 Database access restrictions.\n"
                                + "\u2022 Secure communication through HTTPS.\n"
                                + "\u2022 File storage access controls.\n"
                                + "\u2022 Payment verification procedures.\n"
                                + "\u2022 Monitoring of suspicious activities.\n"
                                + "\u2022 Security updates and maintenance.\n"
                                + "\u2022 Backup and recovery procedures, where configured.\n"
                                + "\u2022 Investigation and handling of reported security incidents.\n\n"
                                + "No website, database, internet transmission or electronic storage system can be guaranteed to be completely secure.\n\n"
                                + "Although we work to protect your information, we cannot guarantee absolute security against every possible cyberattack, technical failure or unauthorized activity.\n\n"
                                + "Users are responsible for keeping their passwords and authentication credentials confidential and reporting suspected unauthorized account access.");
                addPolicySection(act, bodyContainer, "8. DATA RETENTION",
                        "Kumpi Market Uganda retains personal information only for as long as reasonably necessary for the purposes described in this Privacy Policy, unless a longer retention period is required or permitted by law.\n\n"
                                + "Different categories of information may be retained for different periods.\n\n"
                                + "For example:\n"
                                + "\u2022 Account information may be retained while an account remains active.\n"
                                + "\u2022 Advertisement information may be retained while an advertisement is active and for a reasonable period afterwards.\n"
                                + "\u2022 Payment records may be retained for accounting, transaction verification and legal compliance.\n"
                                + "\u2022 Security logs may be retained for security monitoring and investigation.\n\n"
                                + "When personal information is no longer necessary, we will take reasonable steps to delete, anonymize or securely dispose of it, subject to applicable legal requirements and legitimate record-retention needs.");
                addPolicySection(act, bodyContainer, "9. YOUR PRIVACY RIGHTS",
                        "Subject to applicable law, including Uganda's Data Protection and Privacy Act, 2019, users may have rights concerning their personal information.\n\n"
                                + "These rights may include:\n\n"
                                + "9.1 Right to Access\n"
                                + "You may request information about the personal information Kumpi holds about you.\n\n"
                                + "9.2 Right to Correction\n"
                                + "You may request correction of inaccurate, incomplete or outdated personal information.\n\n"
                                + "9.3 Right to Prevent Unlawful Processing\n"
                                + "You may request that we stop processing your personal information where the processing is unlawful or otherwise violates your applicable rights.\n\n"
                                + "9.4 Right to Withdraw Consent\n"
                                + "Where processing is based on your consent, you may withdraw that consent.\n\n"
                                + "Withdrawal does not affect the lawfulness of processing that occurred before the withdrawal.\n\n"
                                + "9.5 Right to Request Deletion\n"
                                + "You may request deletion of personal information where applicable law provides that right.\n\n"
                                + "Some information may need to be retained where there is a valid legal obligation or another lawful reason.\n\n"
                                + "9.6 Right to Complain\n"
                                + "If you believe your personal information has been handled improperly, you may contact Kumpi Market Uganda or raise a complaint with Uganda's Personal Data Protection Office.\n\n"
                                + "To exercise your privacy rights, contact:\n\n"
                                + "Email: support@kumpimarketuganda.com\n\n"
                                + "We may request reasonable information to verify your identity before responding to a privacy request.");
                addPolicySection(act, bodyContainer, "10. ACCOUNT DELETION",
                        "Users may request the deletion of their Kumpi Market Uganda accounts.\n\n"
                                + "When a valid account deletion request is received and verified, we will take reasonable steps to delete or anonymize personal information associated with the account, subject to applicable legal retention requirements.\n\n"
                                + "Please understand that:\n"
                                + "\u2022 Some transaction records may need to be retained.\n"
                                + "\u2022 Certain information may remain in security or backup records for limited periods.\n"
                                + "\u2022 Public information previously copied or shared by other internet users may not be recoverable.\n"
                                + "\u2022 Information that must legally be retained will be handled according to applicable law.\n\n"
                                + "To request account deletion, contact our support team using the official support email.");
                addPolicySection(act, bodyContainer, "11. COOKIES AND SIMILAR TECHNOLOGIES",
                        "Kumpi Market Uganda may use cookies and similar technologies to support website functionality, security and user experience.\n\n"
                                + "These technologies may be used for:\n"
                                + "\u2022 Maintaining login sessions.\n"
                                + "\u2022 Remembering user preferences.\n"
                                + "\u2022 Supporting website security.\n"
                                + "\u2022 Understanding website performance.\n"
                                + "\u2022 Improving website functionality.\n\n"
                                + "Where analytics or advertising technologies are used, we will provide appropriate information and obtain consent where required by law.\n\n"
                                + "Users may manage cookies through their browser settings. However, disabling certain essential cookies may affect some website features.");
                addPolicySection(act, bodyContainer, "12. THIRD-PARTY SERVICES AND WEBSITES",
                        "Kumpi Market Uganda may use or link to third-party services, websites and platforms.\n\n"
                                + "These may include Google services, Cloudflare infrastructure and payment service providers.\n\n"
                                + "We do not control the privacy practices of independent third-party websites and services.\n\n"
                                + "Users should review the relevant third-party privacy policies before providing information directly to those providers.\n\n"
                                + "Relevant policies include:\n"
                                + "\u2022 Google Privacy Policy: https://policies.google.com/privacy\n"
                                + "\u2022 Firebase Privacy and Security Information: https://firebase.google.com/support/privacy\n"
                                + "\u2022 Cloudflare Privacy Policy: https://www.cloudflare.com/privacypolicy/");
                addPolicySection(act, bodyContainer, "13. INTERNATIONAL DATA PROCESSING",
                        "Some of the service providers supporting Kumpi Market Uganda may process or store information in countries outside Uganda.\n\n"
                                + "Where personal information is transferred outside Uganda, Kumpi will take reasonable steps to ensure that the transfer complies with applicable Ugandan data protection requirements.\n\n"
                                + "This may include assessing the destination, applicable safeguards, service provider arrangements and legal requirements governing international transfers.");
                addPolicySection(act, bodyContainer, "14. CHILDREN'S PRIVACY",
                        "Kumpi Market Uganda is not intended to encourage children to independently participate in commercial transactions.\n\n"
                                + "We do not knowingly collect personal information from children in circumstances where doing so would violate applicable law.\n\n"
                                + "Where we become aware that personal information has been collected unlawfully from a child, we will take appropriate steps to investigate and address the situation.\n\n"
                                + "Parents or legal guardians who believe that a child has provided personal information without appropriate authorization may contact our support team.");
                addPolicySection(act, bodyContainer, "15. DATA BREACHES AND SECURITY INCIDENTS",
                        "If Kumpi Market Uganda becomes aware of a personal data breach affecting user information, we will investigate the incident and take reasonable steps to contain, assess and address it.\n\n"
                                + "Where notification is required by applicable law, we will notify the relevant authorities and affected individuals within the legally required timeframes.\n\n"
                                + "We may also take additional measures to prevent similar incidents from occurring.\n\n"
                                + "Users who suspect unauthorized access to their accounts or personal information should report the issue immediately.");
                addPolicySection(act, bodyContainer, "16. DIRECT COMMUNICATION AND MARKETING",
                        "Kumpi Market Uganda may send users necessary service-related communications, including:\n"
                                + "\u2022 Account notifications.\n"
                                + "\u2022 Payment confirmations.\n"
                                + "\u2022 Listing status updates.\n"
                                + "\u2022 Listing expiry reminders.\n"
                                + "\u2022 Security alerts.\n"
                                + "\u2022 Important policy updates.\n"
                                + "\u2022 Customer support responses.\n\n"
                                + "Where we send promotional or marketing communications, we will respect applicable consent and opt-out requirements.\n\n"
                                + "Users may unsubscribe from promotional communications where an unsubscribe option is provided.\n\n"
                                + "Essential account, security and transaction-related messages may still be sent when necessary to operate the service.");
                addPolicySection(act, bodyContainer, "17. CHANGES TO THIS PRIVACY POLICY",
                        "Kumpi Market Uganda reserves the right to update or amend this Privacy Policy when necessary.\n\n"
                                + "Changes may be made to reflect:\n"
                                + "\u2022 New website features.\n"
                                + "\u2022 Changes in technology.\n"
                                + "\u2022 New service providers.\n"
                                + "\u2022 Changes in data collection practices.\n"
                                + "\u2022 Changes in applicable laws and regulations.\n"
                                + "\u2022 Improvements to privacy and security practices.\n\n"
                                + "When significant changes are made, we will take reasonable steps to inform affected users.\n\n"
                                + "Where legally required, we will obtain renewed consent before implementing changes that require it.\n\n"
                                + "The latest version will be published on our official website with its updated effective date.");
                addPolicySection(act, bodyContainer, "18. COMPLIANCE WITH UGANDA'S DATA PROTECTION LAWS",
                        "Kumpi Market Uganda aims to handle personal information in accordance with applicable data protection and privacy laws in Uganda, including:\n"
                                + "\u2022 The Data Protection and Privacy Act, 2019.\n"
                                + "\u2022 The Data Protection and Privacy Regulations, 2021.\n"
                                + "\u2022 Other applicable laws and regulatory requirements.\n\n"
                                + "Users may contact the Personal Data Protection Office (PDPO) in Uganda for information about their rights and available complaint procedures.\n\n"
                                + "Official website: https://pdpo.go.ug/");
                addPolicySection(act, bodyContainer, "19. CONTACT INFORMATION",
                        "If you have questions, concerns, requests or complaints regarding this Privacy Policy or the handling of your personal information, please contact us.\n\n"
                                + "KUMPI MARKET UGANDA\n\n"
                                + "Website: https://www.kumpimarketuganda.com/\n\n"
                                + "Email: support@kumpimarketuganda.com\n\n"
                                + "Subject: Privacy Policy / Data Protection Request\n\n"
                                + "We will review privacy-related requests and respond within the timeframes required by applicable law.");
                addPolicySection(act, bodyContainer, "20. FINAL NOTICE",
                        "By accessing or using Kumpi Market Uganda, you acknowledge that you have had the opportunity to read this Privacy Policy.\n\n"
                                + "Your personal information will be handled according to the purposes, conditions and legal requirements described in this document.\n\n"
                                + "Kumpi Market Uganda is committed to respecting user privacy, maintaining responsible data-handling practices and continuously improving the protection of personal information.\n\n"
                                + "\u00a9 2026 Kumpi Market Uganda. All Rights Reserved.\n\n"
                                + "Buy & Sell. Connect. Grow.");
            } else if (curTab[0] == 1) {
                addPolicySection(act, bodyContainer, "TERMS AND CONDITIONS \u2013 KUMPI MARKET UGANDA",
                        "Effective Date: 1 December 2026\n\n"
                                + "Welcome to Kumpi Market Uganda. These Terms and Conditions govern your access to and use of our website, https://www.kumpimarketuganda.com/, and any services provided through our platform.\n\n"
                                + "By registering an account, browsing listings, posting advertisements or using any of our services, you agree to these Terms and Conditions. If you do not agree, please discontinue using our platform.");
                addPolicySection(act, bodyContainer, "1. ABOUT KUMPI MARKET UGANDA",
                        "Kumpi Market Uganda is an online classified advertising marketplace that connects buyers and sellers across Uganda.\n\n"
                                + "Our platform allows individuals, agents and businesses to advertise products and services, discover available listings and communicate directly with potential buyers and sellers.\n\n"
                                + "Kumpi Market Uganda operates as a marketplace and advertising platform. We do not own, manufacture, stock, sell or deliver products advertised by users.");
                addPolicySection(act, bodyContainer, "2. ACCOUNT REGISTRATION",
                        "Users may be required to create an account to access certain platform features.\n\n"
                                + "When registering, you agree to:\n"
                                + "\u2022 Provide accurate and truthful personal information.\n"
                                + "\u2022 Use your own account and not impersonate another person.\n"
                                + "\u2022 Keep your account credentials secure.\n"
                                + "\u2022 Avoid creating multiple accounts for fraudulent purposes.\n"
                                + "\u2022 Notify us if you suspect unauthorised access to your account.\n"
                                + "\u2022 Take responsibility for activities conducted through your account, subject to applicable law.\n\n"
                                + "We reserve the right to suspend or terminate accounts involved in fraudulent, abusive or prohibited activities.");
                addPolicySection(act, bodyContainer, "3. POSTING ADVERTISEMENTS",
                        "Users may advertise products and services through the listing packages available on Kumpi Market Uganda.\n\n"
                                + "By submitting an advertisement, you confirm that:\n"
                                + "\u2022 You have the legal right to advertise the product or service.\n"
                                + "\u2022 The information provided is accurate and not misleading.\n"
                                + "\u2022 The photographs represent the actual advertised product reasonably accurately.\n"
                                + "\u2022 The advertised product is legally available for sale.\n"
                                + "\u2022 Your advertisement does not violate applicable Ugandan laws.\n\n"
                                + "Kumpi Market Uganda reserves the right to review, reject, hide or remove advertisements that violate our policies or these Terms and Conditions.\n\n"
                                + "Submitting an advertisement does not guarantee its approval or publication.");
                addPolicySection(act, bodyContainer, "4. LISTING PACKAGES AND PAYMENTS",
                        "Kumpi Market Uganda may provide different advertising packages, including Standard, Featured, Boosted, Agent, Business Pro, Business Golden and Diamond packages.\n\n"
                                + "Package prices, advertising periods, listing limits and promotional benefits will be displayed on the platform.\n\n"
                                + "By purchasing a package, you agree that:\n"
                                + "\u2022 You will pay the displayed package price.\n"
                                + "\u2022 Payments must be made through the supported payment methods.\n"
                                + "\u2022 A listing will only be activated after successful payment verification.\n"
                                + "\u2022 Listing fees are payments for advertising services, not payments for the advertised products.\n"
                                + "\u2022 Promotional offers may be subject to additional conditions.\n\n"
                                + "Kumpi Market Uganda does not charge commission on transactions independently completed between buyers and sellers.");
                addPolicySection(act, bodyContainer, "5. LISTING EXPIRATION AND RENEWAL",
                        "Unless otherwise stated in a particular package, advertisements remain active for 30 days after activation.\n\n"
                                + "After expiration, an advertisement may be removed from public search results.\n\n"
                                + "A renewal grace period of three days may apply. If the advertisement is not renewed within the applicable period, it may be permanently deleted.\n\n"
                                + "Users are responsible for monitoring their listing expiration dates and renewing their advertisements when necessary.");
                addPolicySection(act, bodyContainer, "6. PAYMENT ISSUES AND REFUNDS",
                        "If a payment is deducted but a listing is not activated, users should contact our support team with the relevant transaction reference.\n\n"
                                + "Duplicate payments, failed transactions and incorrect payment processing will be investigated.\n\n"
                                + "Refund requests will be reviewed in accordance with applicable law, the circumstances of the transaction and the relevant payment provider's procedures.\n\n"
                                + "Nothing in these terms removes any refund or consumer rights that users are legally entitled to.");
                addPolicySection(act, bodyContainer, "7. BUYER RESPONSIBILITIES",
                        "Buyers are responsible for conducting their own checks before purchasing products advertised on Kumpi Market Uganda.\n\n"
                                + "We encourage buyers to:\n"
                                + "\u2022 Verify the seller's identity and contact details.\n"
                                + "\u2022 Confirm product availability and condition.\n"
                                + "\u2022 Inspect products before making payment whenever possible.\n"
                                + "\u2022 Agree on prices and delivery arrangements directly with sellers.\n"
                                + "\u2022 Avoid sending money to suspicious or unverified individuals.\n"
                                + "\u2022 Report suspected scams or fraudulent advertisements.\n\n"
                                + "Buyers should exercise reasonable caution when communicating with sellers or arranging physical meetings.");
                addPolicySection(act, bodyContainer, "8. SELLER RESPONSIBILITIES",
                        "Sellers are responsible for the products and services they advertise.\n\n"
                                + "Sellers agree to:\n"
                                + "\u2022 Provide honest and accurate product descriptions.\n"
                                + "\u2022 Advertise genuine products and services.\n"
                                + "\u2022 Disclose important product defects or limitations.\n"
                                + "\u2022 Respect agreed prices and transaction arrangements.\n"
                                + "\u2022 Communicate honestly with potential buyers.\n"
                                + "\u2022 Comply with applicable laws and regulations.\n\n"
                                + "Sellers must not advertise stolen, counterfeit, illegal or prohibited products.");
                addPolicySection(act, bodyContainer, "9. TRANSACTIONS BETWEEN BUYERS AND SELLERS",
                        "All transactions conducted through connections made on Kumpi Market Uganda are independently arranged between buyers and sellers.\n\n"
                                + "Kumpi Market Uganda is not a party to these transactions.\n\n"
                                + "We do not:\n"
                                + "\u2022 Own or control products advertised by users.\n"
                                + "\u2022 Guarantee the quality or authenticity of advertised products.\n"
                                + "\u2022 Guarantee that buyers will make payments.\n"
                                + "\u2022 Guarantee that sellers will deliver products.\n"
                                + "\u2022 Arrange or guarantee private deliveries.\n"
                                + "\u2022 Provide escrow services for private buyer-seller transactions.\n"
                                + "\u2022 Guarantee the successful completion of transactions.\n\n"
                                + "Buyers and sellers are responsible for their own agreements, payments, inspections and delivery arrangements.");
                addPolicySection(act, bodyContainer, "10. PROHIBITED ACTIVITIES",
                        "Users are strictly prohibited from:\n"
                                + "\u2022 Advertising stolen or illegally obtained products.\n"
                                + "\u2022 Posting counterfeit or fraudulent advertisements.\n"
                                + "\u2022 Impersonating individuals or businesses.\n"
                                + "\u2022 Uploading misleading product photographs.\n"
                                + "\u2022 Advertising illegal drugs, prohibited weapons or other unlawful products.\n"
                                + "\u2022 Using the platform to conduct scams or fraudulent activities.\n"
                                + "\u2022 Harassing, threatening or abusing other users.\n"
                                + "\u2022 Attempting to hack, disrupt or damage our systems.\n"
                                + "\u2022 Accessing another user's account without permission.\n"
                                + "\u2022 Uploading malicious software or harmful content.\n"
                                + "\u2022 Using Kumpi Market for money laundering or other unlawful activities.\n\n"
                                + "We reserve the right to remove prohibited advertisements, restrict accounts and report suspected illegal activities to relevant authorities where appropriate.");
                addPolicySection(act, bodyContainer, "11. ADVERTISEMENT REMOVAL AND ACCOUNT SUSPENSION",
                        "Kumpi Market Uganda may remove advertisements, restrict features or suspend accounts where users violate these Terms and Conditions.\n\n"
                                + "Actions may be taken where we identify:\n"
                                + "\u2022 Fraudulent or misleading advertisements.\n"
                                + "\u2022 Repeated violations of platform policies.\n"
                                + "\u2022 Suspicious account activities.\n"
                                + "\u2022 Illegal or prohibited products.\n"
                                + "\u2022 Abuse of other users.\n"
                                + "\u2022 Attempts to compromise platform security.\n\n"
                                + "Where reasonably possible, affected users may be informed of the reasons for such actions.");
                addPolicySection(act, bodyContainer, "12. INTELLECTUAL PROPERTY",
                        "The Kumpi Market Uganda name, logo, branding, website design, software and other platform materials belong to their respective owners and are protected by applicable intellectual property laws.\n\n"
                                + "Users retain ownership of content they upload.\n\n"
                                + "By submitting advertisements, photographs and descriptions, you grant Kumpi Market Uganda permission to host, display, reproduce and use that content as reasonably necessary to operate, promote and improve our marketplace.\n\n"
                                + "You must not upload content that infringes another person's intellectual property rights.");
                addPolicySection(act, bodyContainer, "13. PRIVACY AND PERSONAL INFORMATION",
                        "Kumpi Market Uganda respects the privacy of its users.\n\n"
                                + "We may collect and process personal information for account registration, authentication, payment verification, customer support, fraud prevention, platform security and other legitimate operational purposes.\n\n"
                                + "Personal information will be handled in accordance with applicable data protection laws in Uganda.\n\n"
                                + "Please read our Privacy Policy for further information about how we collect, use, store and protect your personal information.");
                addPolicySection(act, bodyContainer, "14. THIRD-PARTY SERVICES",
                        "Our platform may rely on third-party services, including authentication providers, payment processors, hosting providers and other technology services.\n\n"
                                + "Such services may have their own terms, conditions and privacy policies.\n\n"
                                + "We are not responsible for independent third-party services beyond our reasonable control, subject to applicable law.");
                addPolicySection(act, bodyContainer, "15. PLATFORM AVAILABILITY AND SECURITY",
                        "We make reasonable efforts to keep Kumpi Market Uganda operational, accessible and secure.\n\n"
                                + "However, we cannot guarantee that the website or application will always be available, uninterrupted or free from technical errors.\n\n"
                                + "We reserve the right to perform maintenance, updates and improvements or temporarily suspend services when necessary.");
                addPolicySection(act, bodyContainer, "16. LIMITATION OF LIABILITY",
                        "To the extent permitted by applicable law, Kumpi Market Uganda shall not be responsible for losses arising from:\n"
                                + "\u2022 Disputes between buyers and sellers.\n"
                                + "\u2022 Fraudulent conduct by platform users.\n"
                                + "\u2022 False or misleading advertisements submitted by users.\n"
                                + "\u2022 Product defects or misrepresentation.\n"
                                + "\u2022 Failed private transactions.\n"
                                + "\u2022 Delivery arrangements made independently by users.\n"
                                + "\u2022 Temporary technical interruptions.\n"
                                + "\u2022 Unauthorised actions by third parties beyond our reasonable control.\n\n"
                                + "Nothing in these Terms and Conditions excludes liability that cannot legally be excluded under Ugandan law.");
                addPolicySection(act, bodyContainer, "17. CHANGES TO OUR SERVICES",
                        "We reserve the right to modify, improve, introduce or discontinue features, listing packages, pricing structures and other platform services.\n\n"
                                + "Where necessary, important changes will be communicated through our website or other appropriate channels.");
                addPolicySection(act, bodyContainer, "18. CHANGES TO THESE TERMS AND CONDITIONS",
                        "Kumpi Market Uganda may update these Terms and Conditions from time to time to reflect changes in our services, operations or applicable laws.\n\n"
                                + "Updated terms will be published on our website with a revised effective date.\n\n"
                                + "Continued use of our platform after updated terms take effect constitutes acceptance of those changes, to the extent permitted by applicable law.");
                addPolicySection(act, bodyContainer, "19. COMPLAINTS AND DISPUTE RESOLUTION",
                        "Users experiencing problems with accounts, advertisements, payments or other platform services may contact our support team.\n\n"
                                + "We will make reasonable efforts to investigate and address complaints.\n\n"
                                + "Disputes arising directly between buyers and sellers should initially be addressed between the parties involved.\n\n"
                                + "Users remain entitled to seek assistance from relevant Ugandan authorities or competent courts.");
                addPolicySection(act, bodyContainer, "20. GOVERNING LAW",
                        "These Terms and Conditions shall be governed by and interpreted in accordance with the laws of the Republic of Uganda.\n\n"
                                + "Any legal disputes relating to these terms shall be handled by the competent courts of Uganda.");
                addPolicySection(act, bodyContainer, "21. CONTACT US",
                        "If you have questions, complaints or concerns regarding these Terms and Conditions, please contact us:\n\n"
                                + "Business Name: Kumpi Market Uganda\n"
                                + "Website: https://www.kumpimarketuganda.com/\n"
                                + "Email: support@kumpimarketuganda.com\n"
                                + "Country: Uganda");
                addPolicySection(act, bodyContainer, "22. ACCEPTANCE OF TERMS",
                        "By creating an account, accessing or using Kumpi Market Uganda, you confirm that you have read, understood and agreed to these Terms and Conditions.\n\n"
                                + "Thank you for choosing Kumpi Market Uganda.\n\n"
                                + "KUMPI MARKET UGANDA\n"
                                + "Buy & Sell. Connect. Grow.");
            } else if (curTab[0] == 2) {
                addPolicySection(act, bodyContainer, "Privacy & Security Controls",
                        "Manage your stored profile, download a full JSON copy of your account data, or request permanent account deletion anytime.");

                Button updateInfoBtn = UiHelper.secondaryButton(act, "Update My Information");
                updateInfoBtn.setOnClickListener(v -> {
                    dlg.dismiss();
                    if (act.currentUser == null) {
                        act.openAuthFromPrompt(false);
                    } else {
                        act.dashboardSubTab = 3;
                        act.switchTab(4);
                    }
                });
                bodyContainer.addView(updateInfoBtn, UiHelper.marginBottom(act, 10));

                TextView dataFb = new TextView(act);
                dataFb.setVisibility(View.GONE);

                Button exportBtn = UiHelper.primaryButton(act, "Request My Data (Export JSON)");
                exportBtn.setBackground(UiHelper.roundedBg(act, UiHelper.BLUE, 10));
                bodyContainer.addView(exportBtn, UiHelper.marginBottom(act, 8));

                exportBtn.setOnClickListener(v -> {
                    if (act.currentUser == null) {
                        UiHelper.showFeedback(act, dataFb, "Sign in first to export your account data.", true);
                        return;
                    }
                    exportBtn.setEnabled(false);
                    UiHelper.showFeedback(act, dataFb, "Preparing your personal data archive...", false);
                    new Thread(() -> {
                        try {
                            final String jsonText = FirebaseRestClient.exportMyDataJson(act);
                            MAIN.post(() -> {
                                exportBtn.setEnabled(true);
                                ClipboardManager cm = (ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE);
                                if (cm != null) {
                                    cm.setPrimaryClip(ClipData.newPlainText("Kumpi Market Data Export", jsonText));
                                }
                                UiHelper.showFeedback(act, dataFb, "Data exported & copied to clipboard!", false);
                                try {
                                    Intent share = new Intent(Intent.ACTION_SEND);
                                    share.setType("text/plain");
                                    share.putExtra(Intent.EXTRA_SUBJECT, "Kumpi Market Uganda - My Account Data");
                                    share.putExtra(Intent.EXTRA_TEXT, jsonText);
                                    act.startActivity(Intent.createChooser(share, "Save / Share My Account Data"));
                                } catch (Exception ignored) {}
                            });
                        } catch (Exception e) {
                            MAIN.post(() -> {
                                exportBtn.setEnabled(true);
                                UiHelper.showFeedback(act, dataFb, FirebaseRestClient.formatNetworkError(e, null), true);
                            });
                        }
                    }).start();
                });

                bodyContainer.addView(UiHelper.labelText(act, "Request Account Deletion"), UiHelper.marginBottom(act, 4));
                if (act.currentUser != null && !Models.nonEmpty(act.currentUser.deletionRequestedAt, "").isEmpty()) {
                    TextView delNotice = new TextView(act);
                    delNotice.setText("Account deletion requested on " + act.currentUser.deletionRequestedAt
                            + ". An administrator will finalize deletion and contact " + act.currentUser.email + ".");
                    delNotice.setTextColor(UiHelper.RED);
                    delNotice.setTextSize(12);
                    delNotice.setBackground(UiHelper.outlinedBg(act, UiHelper.RED_BG, UiHelper.RED, 10));
                    delNotice.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10));
                    bodyContainer.addView(delNotice, UiHelper.marginBottom(act, 8));
                }

                EditText reasonEt = UiHelper.makeInput(act, "Optional reason for leaving or deleting data");
                bodyContainer.addView(reasonEt, UiHelper.marginBottom(act, 8));

                Button deleteReqBtn = UiHelper.primaryButton(act, "Request Account Deletion");
                deleteReqBtn.setBackground(UiHelper.roundedBg(act, UiHelper.RED, 10));
                deleteReqBtn.setOnClickListener(v -> {
                    if (act.currentUser == null) {
                        UiHelper.showFeedback(act, dataFb, "Sign in to submit an authenticated deletion request.", true);
                        return;
                    }
                    new AlertDialog.Builder(act)
                            .setTitle("Confirm Account Deletion Request")
                            .setMessage("This queues your account (" + act.currentUser.email + ") and personal details for permanent deletion. Continue?")
                            .setNegativeButton("Cancel", null)
                            .setPositiveButton("Submit Deletion Request", (d2, w2) -> {
                                deleteReqBtn.setEnabled(false);
                                UiHelper.showFeedback(act, dataFb, "Submitting deletion request...", false);
                                final String rsn = reasonEt.getText().toString().trim();
                                new Thread(() -> {
                                    try {
                                        Models.UserProfile updated = FirebaseRestClient.requestAccountDeletion(act, rsn);
                                        MAIN.post(() -> {
                                            if (updated != null) act.currentUser = updated;
                                            deleteReqBtn.setEnabled(true);
                                            UiHelper.showFeedback(act, dataFb, "Account deletion request submitted.", false);
                                            renderTab[0].run();
                                        });
                                    } catch (Exception e) {
                                        MAIN.post(() -> {
                                            deleteReqBtn.setEnabled(true);
                                            UiHelper.showFeedback(act, dataFb, FirebaseRestClient.formatNetworkError(e, null), true);
                                        });
                                    }
                                }).start();
                            })
                            .show();
                });
                bodyContainer.addView(deleteReqBtn, UiHelper.marginBottom(act, 8));
                bodyContainer.addView(dataFb);
            } else {
                addPolicySection(act, bodyContainer, "Privacy & Safety Contact Desk",
                        "Contact: " + MainActivity.OFFICIAL_CONTACT_PHONE
                                + "\nEmail: " + SUPPORT_EMAIL
                                + "\nSubmit a privacy question, data correction complaint, or general safety concern below.");

                LinearLayout privSocRow = new LinearLayout(act);
                privSocRow.setOrientation(LinearLayout.HORIZONTAL);
                View pFbBtn = act.makeSocialButton("Facebook", "facebook",
                        Color.parseColor("#1877F2"), Color.parseColor("#2563EB"), MainActivity.SOCIAL_FACEBOOK_URL);
                pFbBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                View pSp = new View(act);
                pSp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 8), 1));
                View pXBtn = act.makeSocialButton("@KMUgandacom", "x_social",
                        UiHelper.SLATE_900, UiHelper.SLATE_700, MainActivity.SOCIAL_X_URL);
                pXBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                privSocRow.addView(pFbBtn);
                privSocRow.addView(pSp);
                privSocRow.addView(pXBtn);
                bodyContainer.addView(privSocRow, UiHelper.marginBottom(act, 10));

                final String[] types = new String[]{"complaint", "contact", "data_request"};
                final String[] typeLabels = new String[]{
                        "Privacy / Listing Complaint", "General Inquiry", "Personal Data Correction / Inquiry"
                };
                Spinner typeSp = new Spinner(act);
                typeSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, typeLabels));
                UiHelper.styleSpinner(act, typeSp);
                bodyContainer.addView(typeSp, UiHelper.marginBottom(act, 8));

                EditText nameEt = UiHelper.makeInput(act, "Your Name *");
                EditText emailEt = UiHelper.makeInput(act, "Your Email or Phone *");
                if (act.currentUser != null) {
                    nameEt.setText(act.currentUser.displayLabel());
                    emailEt.setText(!act.currentUser.email.isEmpty() ? act.currentUser.email : act.currentUser.phone);
                }
                EditText subjEt = UiHelper.makeInput(act, "Subject *");
                EditText msgEt = UiHelper.makeInput(act, "Describe your concern or complaint *");
                msgEt.setMinLines(3);

                TextView fb = new TextView(act);
                fb.setVisibility(View.GONE);
                Button sendBtn = UiHelper.primaryButton(act, "Submit Complaint / Inquiry");

                bodyContainer.addView(nameEt, UiHelper.marginBottom(act, 8));
                bodyContainer.addView(emailEt, UiHelper.marginBottom(act, 8));
                bodyContainer.addView(subjEt, UiHelper.marginBottom(act, 8));
                bodyContainer.addView(msgEt, UiHelper.marginBottom(act, 8));
                bodyContainer.addView(fb, UiHelper.marginBottom(act, 8));
                bodyContainer.addView(sendBtn, UiHelper.fullWidthParams());

                sendBtn.setOnClickListener(v -> {
                    String nm = nameEt.getText().toString().trim();
                    String em = emailEt.getText().toString().trim();
                    String sj = subjEt.getText().toString().trim();
                    String ms = msgEt.getText().toString().trim();
                    if (em.isEmpty() || sj.isEmpty() || ms.isEmpty()) {
                        UiHelper.showFeedback(act, fb, "Please enter your contact, subject, and message.", true);
                        return;
                    }
                    if (em.contains("@") && !FirebaseRestClient.isAllowedGmailEmail(em)) {
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.GMAIL_ONLY_ERROR, true);
                        return;
                    }
                    String t = types[Math.max(0, typeSp.getSelectedItemPosition())];
                    sendBtn.setEnabled(false);
                    UiHelper.showFeedback(act, fb, "Submitting to Privacy & Support Desk...", false);
                    new Thread(() -> {
                        try {
                            FirebaseRestClient.submitPrivacyComplaint(act, t, nm, em, sj, ms);
                            MAIN.post(() -> {
                                sendBtn.setEnabled(true);
                                subjEt.setText("");
                                msgEt.setText("");
                                UiHelper.showFeedback(act, fb, "Submitted successfully. Our team will review and respond via " + em + ".", false);
                            });
                        } catch (Exception e) {
                            MAIN.post(() -> {
                                sendBtn.setEnabled(true);
                                UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
                            });
                        }
                    }).start();
                });
            }
        };

        for (int i = 0; i < 4; i++) {
            final int tabIdx = i;
            Button b = UiHelper.smallPillButton(act, tabLabels[i], Color.WHITE, UiHelper.SLATE_900);
            b.setTextSize(12f);
            b.setMinHeight(UiHelper.dp(act, 38));
            b.setMinimumHeight(UiHelper.dp(act, 38));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(act, 6);
            b.setLayoutParams(lp);
            b.setOnClickListener(v -> {
                curTab[0] = tabIdx;
                renderTab[0].run();
            });
            tabBtns[i] = b;
            tabRow.addView(b);
        }

        renderTab[0].run();
        sv.addView(root, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        dlg.show();
    }

    private static void addPolicySection(Context ctx, LinearLayout parent, String title, String body) {
        LinearLayout card = new LinearLayout(ctx);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(ctx, Color.WHITE, UiHelper.SLATE_200, 10));
        card.setPadding(UiHelper.dp(ctx, 12), UiHelper.dp(ctx, 10), UiHelper.dp(ctx, 12), UiHelper.dp(ctx, 10));

        TextView t = new TextView(ctx);
        t.setText(title);
        t.setTextColor(UiHelper.SLATE_900);
        t.setTextSize(13f);
        t.setTypeface(null, Typeface.BOLD);
        card.addView(t);

        TextView b = new TextView(ctx);
        b.setText(body);
        b.setTextColor(UiHelper.SLATE_600);
        b.setTextSize(12f);
        b.setPadding(0, UiHelper.dp(ctx, 4), 0, 0);
        card.addView(b);

        parent.addView(card, UiHelper.marginBottom(ctx, 8));
    }
}
