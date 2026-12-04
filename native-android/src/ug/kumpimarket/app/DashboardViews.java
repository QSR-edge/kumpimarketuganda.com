package ug.kumpimarket.app;

import android.app.AlertDialog;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.InputType;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public class DashboardViews {
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static View buildDashboard(final MainActivity act) {
        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);

        // Profile Summary Header (crisp 1dp border, zero overflow on narrow screens)
        LinearLayout profCard = new LinearLayout(act);
        profCard.setOrientation(LinearLayout.HORIZONTAL);
        profCard.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_900, Color.parseColor("#1E293B"), 10));
        profCard.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12));
        profCard.setGravity(Gravity.CENTER_VERTICAL);

        ImageView avatarIv = new ImageView(act);
        avatarIv.setScaleType(ImageView.ScaleType.CENTER_CROP);
        avatarIv.setBackground(UiHelper.roundedBg(act, Color.parseColor("#1E293B"), 8));
        LinearLayout.LayoutParams avLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 46), UiHelper.dp(act, 46));
        avLp.rightMargin = UiHelper.dp(act, 10);
        avatarIv.setLayoutParams(avLp);
        ImageLoader.load(act.currentUser.avatarUrl, avatarIv);
        profCard.addView(avatarIv);

        LinearLayout infoCol = new LinearLayout(act);
        infoCol.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams icLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        icLp.rightMargin = UiHelper.dp(act, 8);
        infoCol.setLayoutParams(icLp);

        TextView pName = new TextView(act);
        pName.setText(act.currentUser.displayLabel());
        pName.setTextColor(Color.WHITE);
        pName.setTextSize(15f);
        pName.setTypeface(null, Typeface.BOLD);
        pName.setSingleLine(true);
        pName.setEllipsize(TextUtils.TruncateAt.END);
        infoCol.addView(pName);

        TextView pEmail = new TextView(act);
        pEmail.setText(Models.nonEmpty(act.currentUser.email, Models.nonEmpty(act.currentUser.phone, "")));
        pEmail.setTextColor(Color.parseColor("#94A3B8"));
        pEmail.setTextSize(11f);
        pEmail.setSingleLine(true);
        pEmail.setEllipsize(TextUtils.TruncateAt.END);
        infoCol.addView(pEmail);

        String uReg = Models.nonEmpty(act.currentUser.region, "");
        String uDist = Models.nonEmpty(act.currentUser.district, "Kampala Capital City");
        String acctBadge = act.currentUser.isAdmin()
                ? "ADMIN"
                : (act.currentUser.isBusinessAccount() ? "BUSINESS" : "REGULAR");
        TextView pRole = new TextView(act);
        pRole.setText((uReg.isEmpty() ? "" : (uReg + " · ")) + uDist + " · " + acctBadge);
        pRole.setTextColor(Color.parseColor("#34D399"));
        pRole.setTextSize(10.5f);
        pRole.setTypeface(null, Typeface.BOLD);
        pRole.setSingleLine(true);
        pRole.setEllipsize(TextUtils.TruncateAt.END);
        infoCol.addView(pRole);

        // Status & Verification Badge Row
        boolean hasIdDoc = !Models.nonEmpty(act.currentUser.nationalIdUrl, "").isEmpty();
        LinearLayout badgeRow = new LinearLayout(act);
        badgeRow.setOrientation(LinearLayout.HORIZONTAL);
        badgeRow.setPadding(0, UiHelper.dp(act, 4), 0, 0);
        if (act.currentUser.isVerified || act.currentUser.isAdmin()) {
            badgeRow.addView(UiHelper.badgeBoxTv(act, "VERIFIED SELLER", UiHelper.EMERALD, Color.WHITE));
        } else if ("rejected".equalsIgnoreCase(act.currentUser.verificationStatus)) {
            badgeRow.addView(UiHelper.badgeBoxTv(act, "VERIFICATION REJECTED", UiHelper.RED, Color.WHITE));
        } else if ("pending".equalsIgnoreCase(act.currentUser.verificationStatus) && hasIdDoc) {
            badgeRow.addView(UiHelper.badgeBoxTv(act, "VERIFICATION PENDING", UiHelper.AMBER, Color.WHITE));
        }
        if (act.currentUser.isSuspended()) {
            View sp = new View(act);
            sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 6), 1));
            badgeRow.addView(sp);
            badgeRow.addView(UiHelper.badgeBoxTv(act, "SUSPENDED", UiHelper.RED, Color.WHITE));
        }
        if (badgeRow.getChildCount() > 0) {
            infoCol.addView(badgeRow);
        }

        profCard.addView(infoCol);

        Button signOutBtn = UiHelper.secondaryButton(act, "Sign Out");
        signOutBtn.setTextColor(Color.WHITE);
        signOutBtn.setTextSize(11.5f);
        signOutBtn.setBackground(UiHelper.outlinedBg(act, Color.TRANSPARENT, Color.parseColor("#475569"), 6));
        signOutBtn.setMinHeight(UiHelper.dp(act, 36));
        signOutBtn.setMinimumHeight(UiHelper.dp(act, 36));
        signOutBtn.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 6), UiHelper.dp(act, 10), UiHelper.dp(act, 6));
        signOutBtn.setOnClickListener(v -> act.performSignOut());
        profCard.addView(signOutBtn);
        col.addView(profCard, UiHelper.marginBottom(act, 10));

        // Account Security / Suspension / Optional Verification Banners
        if (act.currentUser.isSuspended()) {
            LinearLayout suspBox = new LinearLayout(act);
            suspBox.setOrientation(LinearLayout.VERTICAL);
            suspBox.setBackground(UiHelper.outlinedBg(act, UiHelper.RED_BG, UiHelper.RED, 12));
            suspBox.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));
            TextView st = new TextView(act);
            st.setText("Account Suspended");
            st.setTextColor(UiHelper.RED);
            st.setTypeface(null, Typeface.BOLD);
            st.setTextSize(13.5f);
            suspBox.addView(st);
            TextView sd = new TextView(act);
            String reason = Models.nonEmpty(act.currentUser.suspensionReason, "Restricted by Marketplace Administration.");
            sd.setText("Posting new ads, messaging, and wanted requests are disabled. Reason: " + reason);
            sd.setTextColor(UiHelper.SLATE_900);
            sd.setTextSize(12);
            suspBox.addView(sd);
            col.addView(suspBox, UiHelper.marginBottom(act, 12));
        } else if ("rejected".equalsIgnoreCase(act.currentUser.verificationStatus)) {
            LinearLayout rejBox = new LinearLayout(act);
            rejBox.setOrientation(LinearLayout.VERTICAL);
            rejBox.setBackground(UiHelper.outlinedBg(act, UiHelper.AMBER_BG, UiHelper.AMBER, 12));
            rejBox.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));
            TextView rt = new TextView(act);
            rt.setText("Optional Seller Verification Notice");
            rt.setTextColor(Color.parseColor("#92400E"));
            rt.setTypeface(null, Typeface.BOLD);
            rt.setTextSize(13);
            rejBox.addView(rt);
            TextView rd = new TextView(act);
            rd.setText(Models.nonEmpty(act.currentUser.verificationNote,
                    "Your seller verification submission was not approved. You may upload a clearer National ID under Profile or continue using your account normally."));
            rd.setTextColor(UiHelper.SLATE_900);
            rd.setTextSize(12);
            rejBox.addView(rd);
            col.addView(rejBox, UiHelper.marginBottom(act, 12));
        } else if ("pending".equalsIgnoreCase(act.currentUser.verificationStatus) && !act.currentUser.isVerified && hasIdDoc) {
            LinearLayout pendBox = new LinearLayout(act);
            pendBox.setOrientation(LinearLayout.VERTICAL);
            pendBox.setBackground(UiHelper.outlinedBg(act, UiHelper.BLUE_BG, Color.parseColor("#93C5FD"), 12));
            pendBox.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));
            TextView pt = new TextView(act);
            pt.setText("Seller Verification Under Review");
            pt.setTextColor(UiHelper.BLUE);
            pt.setTypeface(null, Typeface.BOLD);
            pt.setTextSize(12.5f);
            pendBox.addView(pt);
            TextView pd = new TextView(act);
            pd.setText("Your optional National ID document is kept private for administrator review.");
            pd.setTextColor(UiHelper.SLATE_600);
            pd.setTextSize(11.5f);
            pendBox.addView(pd);
            col.addView(pendBox, UiHelper.marginBottom(act, 12));
        }

        // Sub-tab switcher: My Ads | Messages | Payments | Buyer Hub | Admin (if admin) | Profile
        HorizontalScrollView hsv = new HorizontalScrollView(act);
        hsv.setHorizontalScrollBarEnabled(false);
        LinearLayout subRow = new LinearLayout(act);
        subRow.setOrientation(LinearLayout.HORIZONTAL);

        List<String> labels = new ArrayList<>();
        List<Integer> ids = new ArrayList<>();
        labels.add("My Ads");
        ids.add(0);
        labels.add("Messages (" + act.userConversations.size() + ")");
        ids.add(5);
        labels.add("Payments (" + act.userPayments.size() + ")");
        ids.add(4);
        labels.add("Buyer Hub");
        ids.add(1);
        if (act.currentUser.isAdmin()) {
            labels.add("Admin Console");
            ids.add(2);
        }
        labels.add("Profile");
        ids.add(3);

        for (int i = 0; i < labels.size(); i++) {
            final int id = ids.get(i);
            boolean sel = act.dashboardSubTab == id;
            Button tabBtn = UiHelper.smallPillButton(act, labels.get(i),
                    sel ? UiHelper.EMERALD : Color.WHITE,
                    sel ? Color.WHITE : UiHelper.SLATE_900);
            tabBtn.setBackground(sel
                    ? UiHelper.roundedBg(act, UiHelper.EMERALD, 8)
                    : UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 8));
            tabBtn.setTextSize(12f);
            tabBtn.setMinHeight(UiHelper.dp(act, 36));
            tabBtn.setMinimumHeight(UiHelper.dp(act, 36));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(act, 6);
            tabBtn.setLayoutParams(lp);
            tabBtn.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 6), UiHelper.dp(act, 12), UiHelper.dp(act, 6));
            tabBtn.setOnClickListener(v -> {
                act.dashboardSubTab = id;
                act.renderCurrentTab();
                if (id == 5 || id == 3 || id == 1) {
                    act.refreshConversationsFast(id != 3);
                }
            });
            subRow.addView(tabBtn);
        }
        hsv.addView(subRow);
        col.addView(hsv, UiHelper.marginBottom(act, 12));

        if (act.dashboardSubTab == 0) {
            buildMyAdsSection(act, col);
        } else if (act.dashboardSubTab == 5) {
            buildMessagesSection(act, col);
        } else if (act.dashboardSubTab == 4) {
            buildPaymentsSection(act, col);
        } else if (act.dashboardSubTab == 1) {
            buildBuyerHubSection(act, col);
        } else if (act.dashboardSubTab == 2 && act.currentUser.isAdmin()) {
            buildAdminSection(act, col);
        } else {
            buildProfileSection(act, col);
        }

        return act.makeScrollablePage(col);
    }

    private static void buildMyAdsSection(final MainActivity act, LinearLayout col) {
        List<Models.Advertisement> myAds = new ArrayList<>();
        String userTail = act.currentUser.phone != null && act.currentUser.phone.length() >= 9
                ? act.currentUser.phone.substring(act.currentUser.phone.length() - 9) : "";
        for (Models.Advertisement ad : act.allListings) {
            boolean sameOwner = act.currentUser.id.equals(ad.sellerId)
                    || (!userTail.isEmpty() && ad.sellerPhone != null && ad.sellerPhone.endsWith(userTail));
            if (sameOwner) myAds.add(ad);
        }

        boolean canPost = !act.currentUser.isSuspended() && act.currentUser.canPostAds;

        LinearLayout hdrRow = new LinearLayout(act);
        hdrRow.setOrientation(LinearLayout.HORIZONTAL);
        hdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView hdr = UiHelper.sectionHeader(act, "My Advertisements (" + myAds.size() + ")");
        hdr.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        hdrRow.addView(hdr);

        if (canPost) {
            Button addBtn = UiHelper.secondaryButton(act, "+ Post New");
            addBtn.setMinHeight(UiHelper.dp(act, 40));
            addBtn.setMinimumHeight(UiHelper.dp(act, 40));
            addBtn.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 8), UiHelper.dp(act, 14), UiHelper.dp(act, 8));
            addBtn.setOnClickListener(v -> act.switchTab(2));
            hdrRow.addView(addBtn);
        }
        col.addView(hdrRow, UiHelper.marginBottom(act, 12));

        if (!canPost) {
            col.addView(UiHelper.errorBox(act,
                    act.currentUser.isSuspended()
                            ? "Posting is disabled while your account is suspended."
                            : "Posting permission is currently disabled for this account.",
                    null), UiHelper.marginBottom(act, 12));
        }

        if (myAds.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No active listings yet",
                    "Post an ad with photos and Mobile Money and track its 30-day countdown here.",
                    canPost ? "Post Ad Now" : null,
                    canPost ? () -> act.switchTab(2) : null));
        } else {
            for (final Models.Advertisement ad : myAds) {
                col.addView(act.buildListingCard(ad, true), UiHelper.marginBottom(act, 10));
            }
        }
    }

    private static void buildPaymentsSection(final MainActivity act, LinearLayout col) {
        LinearLayout hdrRow = new LinearLayout(act);
        hdrRow.setOrientation(LinearLayout.HORIZONTAL);
        hdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView hdr = UiHelper.sectionHeader(act, "My Payment History (" + act.userPayments.size() + ")");
        hdr.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        hdrRow.addView(hdr);

        Button refreshPayBtn = UiHelper.smallPillButton(act, "Refresh", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        refreshPayBtn.setOnClickListener(v -> {
            refreshPayBtn.setEnabled(false);
            refreshPayBtn.setText("Loading...");
            new Thread(() -> {
                List<Models.PaymentRecord> list = FirebaseRestClient.fetchMyPayments(act);
                MAIN.post(() -> {
                    act.userPayments = list;
                    act.renderCurrentTab();
                });
            }).start();
        });
        hdrRow.addView(refreshPayBtn);
        col.addView(hdrRow, UiHelper.marginBottom(act, 10));

        TextView privNote = new TextView(act);
        privNote.setText("Private to your account (" + Models.nonEmpty(act.currentUser.email, "") + ").");
        privNote.setTextColor(UiHelper.SLATE_600);
        privNote.setTextSize(12);
        col.addView(privNote, UiHelper.marginBottom(act, 10));

        if (act.userPayments.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No payments recorded yet",
                    "Your Mobile Money listing fees, renewals, and package receipts appear here.",
                    "Post an Ad", () -> act.switchTab(2)));
            return;
        }

        for (final Models.PaymentRecord p : act.userPayments) {
            LinearLayout card = new LinearLayout(act);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
            card.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12));

            LinearLayout top = new LinearLayout(act);
            top.setOrientation(LinearLayout.HORIZONTAL);
            top.setGravity(Gravity.CENTER_VERTICAL);

            TextView title = new TextView(act);
            title.setText(Models.nonEmpty(p.listingTitle, Models.nonEmpty(p.packageName, "Marketplace Payment")));
            title.setTextColor(UiHelper.SLATE_900);
            title.setTypeface(null, Typeface.BOLD);
            title.setTextSize(14);
            title.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            top.addView(title);

            boolean ok = "successful".equalsIgnoreCase(p.status) || "completed".equalsIgnoreCase(p.status) || "free".equalsIgnoreCase(p.status);
            top.addView(UiHelper.badgeTv(act,
                    Models.nonEmpty(p.status, "successful").toUpperCase(Locale.US),
                    ok ? UiHelper.EMERALD_LIGHT : UiHelper.AMBER_BG,
                    ok ? UiHelper.EMERALD_DARK : UiHelper.AMBER));
            card.addView(top, UiHelper.marginBottom(act, 4));

            TextView amt = new TextView(act);
            amt.setText(Models.formatUgx(p.amountUgx) + " • " + Models.nonEmpty(p.packageName, p.packageId));
            amt.setTextColor(UiHelper.EMERALD_DARK);
            amt.setTypeface(null, Typeface.BOLD);
            amt.setTextSize(13.5f);
            card.addView(amt, UiHelper.marginBottom(act, 4));

            TextView meta = new TextView(act);
            String refStr = !Models.nonEmpty(p.receiptNumber, "").isEmpty()
                    ? p.receiptNumber
                    : Models.nonEmpty(p.reference, p.id);
            meta.setText("Provider: " + Models.nonEmpty(p.provider, "jjuma_pay")
                    + (!Models.nonEmpty(p.accountOrPhone, "").isEmpty() ? (" • " + p.accountOrPhone) : "")
                    + "\nRef: " + refStr
                    + (!Models.nonEmpty(p.createdAt, "").isEmpty() ? (" • " + p.createdAt) : ""));
            meta.setTextColor(UiHelper.SLATE_600);
            meta.setTextSize(11.5f);
            card.addView(meta);

            col.addView(card, UiHelper.marginBottom(act, 10));
        }
    }

    private static void buildConversationCards(final MainActivity act, LinearLayout container, int maxCount) {
        container.removeAllViews();
        if (act.userConversations.isEmpty()) {
            container.addView(UiHelper.emptyCard(act, "No conversations yet",
                    "Open any listing and tap 'Chat In-App' to message a seller directly.",
                    "Browse Listings", () -> act.switchTab(1)), UiHelper.marginBottom(act, 10));
            return;
        }
        int limit = maxCount > 0 ? Math.min(maxCount, act.userConversations.size()) : act.userConversations.size();
        for (int i = 0; i < limit; i++) {
            final Models.Conversation c = act.userConversations.get(i);
            LinearLayout card = new LinearLayout(act);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
            card.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

            boolean isBuyer = act.currentUser != null && act.currentUser.id.equals(c.buyerId);
            String otherName = isBuyer ? Models.nonEmpty(c.sellerName, "Seller") : Models.nonEmpty(c.buyerName, "Buyer");

            LinearLayout topRow = new LinearLayout(act);
            topRow.setOrientation(LinearLayout.HORIZONTAL);
            topRow.setGravity(Gravity.CENTER_VERTICAL);

            TextView t = new TextView(act);
            t.setText(otherName + " • " + Models.nonEmpty(c.listingTitle, "Listing Inquiry"));
            t.setTextColor(UiHelper.SLATE_900);
            t.setTypeface(null, Typeface.BOLD);
            t.setTextSize(13.5f);
            t.setSingleLine(true);
            t.setEllipsize(TextUtils.TruncateAt.END);
            t.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            topRow.addView(t);

            topRow.addView(UiHelper.badgeTv(act, isBuyer ? "SELLER" : "BUYER",
                    UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK));
            card.addView(topRow, UiHelper.marginBottom(act, 4));

            String lastMsg = c.messages.isEmpty()
                    ? "Tap to start chatting"
                    : Models.nonEmpty(c.messages.get(c.messages.size() - 1).text, "");
            TextView sub = new TextView(act);
            sub.setText(lastMsg + "  (" + c.messages.size() + " msg" + (c.messages.size() == 1 ? "" : "s") + ")");
            sub.setTextColor(UiHelper.SLATE_600);
            sub.setTextSize(12);
            sub.setMaxLines(2);
            sub.setEllipsize(TextUtils.TruncateAt.END);
            card.addView(sub);

            card.setOnClickListener(v -> MarketplaceDialogs.showConversationDialog(act, c));
            container.addView(card, UiHelper.marginBottom(act, 8));
        }
    }

    private static void buildMessagesSection(final MainActivity act, LinearLayout col) {
        LinearLayout hdrRow = new LinearLayout(act);
        hdrRow.setOrientation(LinearLayout.HORIZONTAL);
        hdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView hdr = UiHelper.sectionHeader(act, "In-App Messages (" + act.userConversations.size() + ")");
        hdr.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        hdrRow.addView(hdr);

        Button refreshMsgBtn = UiHelper.smallPillButton(act, "Refresh", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        refreshMsgBtn.setOnClickListener(v -> {
            refreshMsgBtn.setEnabled(false);
            refreshMsgBtn.setText("Syncing...");
            new Thread(() -> {
                List<Models.Conversation> list = FirebaseRestClient.fetchConversationsForUser(act.currentUser.id);
                MAIN.post(() -> {
                    act.userConversations = list;
                    act.renderCurrentTab();
                });
            }).start();
        });
        hdrRow.addView(refreshMsgBtn);
        col.addView(hdrRow, UiHelper.marginBottom(act, 6));

        TextView liveNote = new TextView(act);
        liveNote.setText("Fast instant send & live chat updates every 2 seconds inside conversations.");
        liveNote.setTextColor(UiHelper.SLATE_600);
        liveNote.setTextSize(11.5f);
        col.addView(liveNote, UiHelper.marginBottom(act, 10));

        LinearLayout listWrap = new LinearLayout(act);
        listWrap.setOrientation(LinearLayout.VERTICAL);
        buildConversationCards(act, listWrap, 0);
        col.addView(listWrap, UiHelper.marginBottom(act, 10));
    }

    private static void buildBuyerHubSection(final MainActivity act, LinearLayout col) {
        // 1. In-App Conversations
        LinearLayout hdrRow = new LinearLayout(act);
        hdrRow.setOrientation(LinearLayout.HORIZONTAL);
        hdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView chatHdr = UiHelper.sectionHeader(act, "In-App Chats (" + act.userConversations.size() + ")");
        chatHdr.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        hdrRow.addView(chatHdr);
        Button openAllBtn = UiHelper.smallPillButton(act, "All Messages", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        openAllBtn.setOnClickListener(v -> {
            act.dashboardSubTab = 5;
            act.renderCurrentTab();
        });
        hdrRow.addView(openAllBtn);
        col.addView(hdrRow, UiHelper.marginBottom(act, 8));

        LinearLayout chatWrap = new LinearLayout(act);
        chatWrap.setOrientation(LinearLayout.VERTICAL);
        buildConversationCards(act, chatWrap, 5);
        col.addView(chatWrap, UiHelper.marginBottom(act, 10));

        // 2. Saved Favorites
        List<Models.Advertisement> favAds = new ArrayList<>();
        for (Models.Advertisement ad : act.allListings) {
            if (act.favoriteIds.contains(ad.id)) favAds.add(ad);
        }
        col.addView(UiHelper.sectionHeader(act, "Saved Favorites (" + favAds.size() + ")"), UiHelper.marginBottom(act, 8));
        if (favAds.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No saved ads",
                    "Tap the heart icon on any product to bookmark it here.",
                    "Browse Listings", () -> act.switchTab(1)), UiHelper.marginBottom(act, 14));
        } else {
            act.addTwoColumnGrid(col, favAds, favAds.size());
        }

        // 3. Saved Searches
        col.addView(UiHelper.sectionHeader(act, "Saved Search Alerts (" + act.savedSearches.size() + ")"), UiHelper.marginBottom(act, 8));
        if (act.savedSearches.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No saved search alerts",
                    "Filter on Browse and tap 'Save Alert' to keep quick shortcuts.",
                    null, null), UiHelper.marginBottom(act, 14));
        } else {
            for (final Models.SavedSearch ss : act.savedSearches) {
                LinearLayout row = new LinearLayout(act);
                row.setOrientation(LinearLayout.HORIZONTAL);
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 10));
                row.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

                TextView info = new TextView(act);
                String qLabel = ss.query.isEmpty() ? "All Items" : ("\"" + ss.query + "\"");
                info.setText(qLabel + " • " + ss.district);
                info.setTextColor(UiHelper.SLATE_900);
                info.setTextSize(13);
                info.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                row.addView(info);

                Button go = UiHelper.smallPillButton(act, "View", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
                go.setOnClickListener(v -> {
                    act.searchQuery = ss.query;
                    act.selectedCategoryId = ss.categoryId;
                    act.selectedDistrict = ss.district;
                    act.switchTab(1);
                });
                row.addView(go);

                Button del = UiHelper.smallPillButton(act, "×", UiHelper.RED_BG, UiHelper.RED);
                LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                dLp.leftMargin = UiHelper.dp(act, 6);
                del.setLayoutParams(dLp);
                del.setOnClickListener(v -> {
                    FirebaseRestClient.removeSavedSearch(act, ss.id);
                    act.savedSearches = FirebaseRestClient.getSavedSearches(act);
                    act.renderCurrentTab();
                });
                row.addView(del);
                col.addView(row, UiHelper.marginBottom(act, 8));
            }
        }
    }

    private static void buildAdminSection(final MainActivity act, LinearLayout col) {
        if (act.currentUser == null || !act.currentUser.isAdmin()) return;
        if (!FirebaseRestClient.isAdminPanelUnlocked()) {
            buildAdminPasscodeGate(act, col);
            return;
        }

        long revenue = 0L;
        int activeCnt = 0;
        int expiredCnt = 0;
        for (Models.Advertisement ad : act.allListings) {
            revenue += ad.feePaidUgx;
            if (Models.isExpiredAd(ad)) expiredCnt++;
            else if ("active".equals(ad.status)) activeCnt++;
        }

        // KPI Summary Card (crisp emerald deep + hairline border + Lock Panel action)
        LinearLayout kpi = new LinearLayout(act);
        kpi.setOrientation(LinearLayout.VERTICAL);
        kpi.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_DEEP, UiHelper.EMERALD_HERO, 10));
        kpi.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12), UiHelper.dp(act, 12));

        LinearLayout kpiTop = new LinearLayout(act);
        kpiTop.setOrientation(LinearLayout.HORIZONTAL);
        kpiTop.setGravity(Gravity.CENTER_VERTICAL);
        TextView kpiTitle = new TextView(act);
        kpiTitle.setText("Admin Platform Overview");
        kpiTitle.setTextColor(Color.WHITE);
        kpiTitle.setTypeface(null, Typeface.BOLD);
        kpiTitle.setTextSize(14.5f);
        kpiTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        kpiTop.addView(kpiTitle);

        Button lockBtn = UiHelper.smallPillButton(act, "Lock Panel", UiHelper.RED_BG, UiHelper.RED);
        lockBtn.setOnClickListener(v -> {
            act.lockAdminPanel();
            Toast.makeText(act, "Admin Console locked.", Toast.LENGTH_SHORT).show();
        });
        kpiTop.addView(lockBtn);
        kpi.addView(kpiTop);

        TextView kpiStats = new TextView(act);
        kpiStats.setText("Accounts: " + act.adminUsers.size()
                + " · Active Ads: " + activeCnt + " · Expired: " + expiredCnt
                + "\nWanted: " + act.wantedRequests.size() + " · Reports: " + act.allReports.size()
                + "\nTracked Fees: " + Models.formatUgx(revenue));
        kpiStats.setTextColor(Color.parseColor("#D1FAE5"));
        kpiStats.setTextSize(12f);
        kpiStats.setPadding(0, UiHelper.dp(act, 6), 0, 0);
        kpi.addView(kpiStats);
        col.addView(kpi, UiHelper.marginBottom(act, 12));

        // 0. Admin Console Passcodes Management (Unlimited passcodes)
        buildAdminPasscodesSection(act, col);

        // 1. Accounts & National ID KYC Management
        LinearLayout uHdr = new LinearLayout(act);
        uHdr.setOrientation(LinearLayout.HORIZONTAL);
        uHdr.setGravity(Gravity.CENTER_VERTICAL);
        TextView uTitle = UiHelper.sectionHeader(act, "Accounts & KYC Review (" + act.adminUsers.size() + ")");
        uTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        uHdr.addView(uTitle);

        Button reloadUsersBtn = UiHelper.smallPillButton(act, "Refresh Accounts", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        reloadUsersBtn.setOnClickListener(v -> {
            reloadUsersBtn.setEnabled(false);
            reloadUsersBtn.setText("Loading...");
            new Thread(() -> {
                try {
                    List<Models.UserProfile> fresh = FirebaseRestClient.fetchAllUsersForAdmin(act);
                    MAIN.post(() -> {
                        act.adminUsers = fresh;
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        reloadUsersBtn.setEnabled(true);
                        reloadUsersBtn.setText("Refresh Accounts");
                        Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                    });
                }
            }).start();
        });
        uHdr.addView(reloadUsersBtn);
        col.addView(uHdr, UiHelper.marginBottom(act, 8));

        // Filter Chips
        HorizontalScrollView fHsv = new HorizontalScrollView(act);
        fHsv.setHorizontalScrollBarEnabled(false);
        LinearLayout fRow = new LinearLayout(act);
        fRow.setOrientation(LinearLayout.HORIZONTAL);
        String[][] filterOpts = new String[][]{
                {"all", "All"},
                {"pending", "Pending KYC"},
                {"business", "Business"},
                {"verified", "Verified"},
                {"suspended", "Suspended"}
        };
        for (final String[] fo : filterOpts) {
            boolean active = fo[0].equals(act.adminUserFilter);
            Button fb = UiHelper.smallPillButton(
                    act, fo[1],
                    active ? UiHelper.SLATE_900 : Color.WHITE,
                    active ? Color.WHITE : UiHelper.SLATE_900);
            fb.setBackground(active
                    ? UiHelper.roundedBg(act, UiHelper.SLATE_900, 6)
                    : UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 6));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(act, 6);
            fb.setLayoutParams(lp);
            fb.setOnClickListener(v -> {
                act.adminUserFilter = fo[0];
                act.renderCurrentTab();
            });
            fRow.addView(fb);
        }
        fHsv.addView(fRow);
        col.addView(fHsv, UiHelper.marginBottom(act, 8));

        EditText userSearchEt = UiHelper.makeInput(act, "Search user name, business, email, phone...");
        userSearchEt.setText(act.adminUserSearch);
        col.addView(userSearchEt, UiHelper.marginBottom(act, 8));

        LinearLayout userListContainer = new LinearLayout(act);
        userListContainer.setOrientation(LinearLayout.VERTICAL);
        col.addView(userListContainer, UiHelper.marginBottom(act, 14));

        Runnable renderFilteredUsers = () -> {
            userListContainer.removeAllViews();
            String q = act.adminUserSearch == null ? "" : act.adminUserSearch.trim().toLowerCase(Locale.US);
            List<Models.UserProfile> matches = new ArrayList<>();
            for (Models.UserProfile u : act.adminUsers) {
                boolean passFilter = true;
                if ("pending".equals(act.adminUserFilter)) {
                    passFilter = "pending".equalsIgnoreCase(u.verificationStatus);
                } else if ("business".equals(act.adminUserFilter)) {
                    passFilter = u.isBusinessAccount();
                } else if ("verified".equals(act.adminUserFilter)) {
                    passFilter = u.isVerified;
                } else if ("suspended".equals(act.adminUserFilter)) {
                    passFilter = u.isSuspended();
                }
                if (!passFilter) continue;

                boolean passSearch = q.isEmpty()
                        || Models.nonEmpty(u.name, "").toLowerCase(Locale.US).contains(q)
                        || Models.nonEmpty(u.ownerFullName, "").toLowerCase(Locale.US).contains(q)
                        || Models.nonEmpty(u.businessName, "").toLowerCase(Locale.US).contains(q)
                        || Models.nonEmpty(u.email, "").toLowerCase(Locale.US).contains(q)
                        || Models.nonEmpty(u.phone, "").toLowerCase(Locale.US).contains(q);
                if (passSearch) matches.add(u);
            }

            if (matches.isEmpty()) {
                userListContainer.addView(UiHelper.emptyCard(act, "No matching accounts",
                        "Tap Refresh Accounts above to sync the latest registrations.",
                        null, null));
                return;
            }

            int lim = Math.min(matches.size(), 40);
            for (int i = 0; i < lim; i++) {
                final Models.UserProfile target = matches.get(i);
                LinearLayout uc = new LinearLayout(act);
                uc.setOrientation(LinearLayout.HORIZONTAL);
                uc.setGravity(Gravity.CENTER_VERTICAL);
                uc.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
                uc.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10));

                ImageView av = new ImageView(act);
                av.setScaleType(ImageView.ScaleType.CENTER_CROP);
                av.setBackground(UiHelper.roundedBg(act, UiHelper.SLATE_100, 8));
                LinearLayout.LayoutParams aLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 42), UiHelper.dp(act, 42));
                aLp.rightMargin = UiHelper.dp(act, 10);
                av.setLayoutParams(aLp);
                ImageLoader.load(target.avatarUrl, av);
                uc.addView(av);

                LinearLayout mid = new LinearLayout(act);
                mid.setOrientation(LinearLayout.VERTICAL);
                LinearLayout.LayoutParams midLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                midLp.rightMargin = UiHelper.dp(act, 8);
                mid.setLayoutParams(midLp);

                TextView nm = new TextView(act);
                nm.setText(target.displayLabel()
                        + (target.isBusinessAccount() && !Models.nonEmpty(target.ownerFullName, "").isEmpty()
                        ? (" (Owner: " + target.ownerFullName + ")") : ""));
                nm.setTextColor(UiHelper.SLATE_900);
                nm.setTypeface(null, Typeface.BOLD);
                nm.setTextSize(13f);
                nm.setMaxLines(2);
                nm.setEllipsize(TextUtils.TruncateAt.END);
                mid.addView(nm);

                TextView sub = new TextView(act);
                String uReg = Models.nonEmpty(target.region, "");
                sub.setText(Models.nonEmpty(target.email, "")
                        + "\n" + Models.nonEmpty(target.phone, "No phone")
                        + " · " + (uReg.isEmpty() ? "" : (uReg + " / ")) + Models.nonEmpty(target.district, "Uganda"));
                sub.setTextColor(UiHelper.SLATE_600);
                sub.setTextSize(11f);
                sub.setMaxLines(2);
                sub.setEllipsize(TextUtils.TruncateAt.END);
                mid.addView(sub);

                LinearLayout bRow = new LinearLayout(act);
                bRow.setOrientation(LinearLayout.HORIZONTAL);
                bRow.setPadding(0, UiHelper.dp(act, 4), 0, 0);
                bRow.addView(UiHelper.badgeBoxTv(act,
                        target.isBusinessAccount() ? "BUSINESS" : "REGULAR",
                        UiHelper.SLATE_100, UiHelper.SLATE_900));
                View s1 = new View(act);
                s1.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 4), 1));
                bRow.addView(s1);
                if (target.isVerified) {
                    bRow.addView(UiHelper.badgeBoxTv(act, "VERIFIED", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK));
                } else {
                    bRow.addView(UiHelper.badgeBoxTv(act,
                            Models.nonEmpty(target.verificationStatus, "unsubmitted").toUpperCase(Locale.US),
                            "pending".equalsIgnoreCase(target.verificationStatus) ? UiHelper.AMBER_BG : UiHelper.SLATE_100,
                            "pending".equalsIgnoreCase(target.verificationStatus) ? UiHelper.AMBER : UiHelper.SLATE_600));
                }
                if (target.isSuspended()) {
                    View s2 = new View(act);
                    s2.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 4), 1));
                    bRow.addView(s2);
                    bRow.addView(UiHelper.badgeBoxTv(act, "SUSPENDED", UiHelper.RED, Color.WHITE));
                } else if (!Models.nonEmpty(target.deletionRequestedAt, "").isEmpty()) {
                    View s2 = new View(act);
                    s2.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 4), 1));
                    bRow.addView(s2);
                    bRow.addView(UiHelper.badgeBoxTv(act, "DEL REQ", UiHelper.RED_BG, UiHelper.RED));
                }
                mid.addView(bRow);
                uc.addView(mid);

                Button revBtn = UiHelper.smallPillButton(act, "Review", UiHelper.EMERALD, Color.WHITE);
                revBtn.setMinHeight(UiHelper.dp(act, 34));
                revBtn.setMinimumHeight(UiHelper.dp(act, 34));
                revBtn.setOnClickListener(v -> showAdminUserKycDialog(act, target));
                uc.addView(revBtn);

                userListContainer.addView(uc, UiHelper.marginBottom(act, 8));
            }
        };

        userSearchEt.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                act.adminUserSearch = s.toString();
                renderFilteredUsers.run();
            }
            @Override public void afterTextChanged(Editable s) {}
        });
        renderFilteredUsers.run();

        // 2. Platform Settings & Promo Controls
        col.addView(UiHelper.sectionHeader(act, "Platform Pricing & Promos"), UiHelper.marginBottom(act, 8));
        LinearLayout setBox = new LinearLayout(act);
        setBox.setOrientation(LinearLayout.VERTICAL);
        setBox.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
        setBox.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));

        EditText stdFeeEt = UiHelper.makeInput(act, "Standard Fee (UGX)");
        stdFeeEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        stdFeeEt.setText(String.valueOf(act.settings.standardListingFeeUgx));

        EditText renFeeEt = UiHelper.makeInput(act, "Renewal Fee (UGX)");
        renFeeEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        renFeeEt.setText(String.valueOf(act.settings.renewalFeeUgx));

        EditText featFeeEt = UiHelper.makeInput(act, "Featured Fee (UGX)");
        featFeeEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        featFeeEt.setText(String.valueOf(act.settings.featuredListingFeeUgx));

        EditText boostPriceEt = UiHelper.makeInput(act, "Default Banner Boost Fee (UGX)");
        boostPriceEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        boostPriceEt.setText(String.valueOf(act.settings.boostPriceUgx));

        EditText boostDaysEt = UiHelper.makeInput(act, "Boost Banner Duration (Days)");
        boostDaysEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        boostDaysEt.setText(String.valueOf(Math.max(1, act.settings.boostBannerDurationDays)));

        EditText boostRotEt = UiHelper.makeInput(act, "Banner Rotation Interval (Seconds, min 3)");
        boostRotEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        boostRotEt.setText(String.valueOf(Math.max(3, act.settings.boostBannerRotationSeconds)));

        EditText noticeEt = UiHelper.makeInput(act, "Homepage Notice Banner");
        noticeEt.setText(act.settings.heroNotice);

        CheckBox cbFreePost = new CheckBox(act);
        cbFreePost.setText("Enable Free Posting Promo (UGX 0)");
        cbFreePost.setTextSize(13);
        cbFreePost.setMinHeight(UiHelper.dp(act, 42));
        cbFreePost.setChecked(act.settings.freePostingEnabled);

        CheckBox cbFreeRenew = new CheckBox(act);
        cbFreeRenew.setText("Enable Free Renewal Promo (UGX 0)");
        cbFreeRenew.setTextSize(13);
        cbFreeRenew.setMinHeight(UiHelper.dp(act, 42));
        cbFreeRenew.setChecked(act.settings.freeRenewalEnabled);

        CheckBox cbFreeBoost = new CheckBox(act);
        cbFreeBoost.setText("Enable Free Homepage Banner Boost (UGX 0)");
        cbFreeBoost.setTextSize(13);
        cbFreeBoost.setMinHeight(UiHelper.dp(act, 42));
        cbFreeBoost.setChecked(act.settings.freeBoostEnabled);

        Button saveSetBtn = UiHelper.primaryButton(act, "Save Platform Settings");

        setBox.addView(UiHelper.labelText(act, "Standard Fee (UGX)"), UiHelper.marginBottom(act, 4));
        setBox.addView(stdFeeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Renewal Fee (UGX)"), UiHelper.marginBottom(act, 4));
        setBox.addView(renFeeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Featured Placement Fee (UGX)"), UiHelper.marginBottom(act, 4));
        setBox.addView(featFeeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Homepage Banner Boost Fee (UGX)"), UiHelper.marginBottom(act, 4));
        setBox.addView(boostPriceEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Banner Boost Duration (Days)"), UiHelper.marginBottom(act, 4));
        setBox.addView(boostDaysEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Banner Rotation Interval (Seconds)"), UiHelper.marginBottom(act, 4));
        setBox.addView(boostRotEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Hero Announcement Banner"), UiHelper.marginBottom(act, 4));
        setBox.addView(noticeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(cbFreePost, UiHelper.marginBottom(act, 4));
        setBox.addView(cbFreeRenew, UiHelper.marginBottom(act, 4));
        setBox.addView(cbFreeBoost, UiHelper.marginBottom(act, 12));
        setBox.addView(saveSetBtn, UiHelper.fullWidthParams());
        col.addView(setBox, UiHelper.marginBottom(act, 14));

        saveSetBtn.setOnClickListener(v -> {
            saveSetBtn.setEnabled(false);
            saveSetBtn.setText("Saving...");
            act.settings.standardListingFeeUgx = act.parseLongSafe(stdFeeEt.getText().toString());
            act.settings.renewalFeeUgx = act.parseLongSafe(renFeeEt.getText().toString());
            act.settings.featuredListingFeeUgx = act.parseLongSafe(featFeeEt.getText().toString());
            act.settings.boostPriceUgx = Math.max(0L, act.parseLongSafe(boostPriceEt.getText().toString()));
            act.settings.boostBannerDurationDays = Math.max(1, (int) act.parseLongSafe(boostDaysEt.getText().toString()));
            act.settings.boostBannerRotationSeconds = Math.max(3, (int) act.parseLongSafe(boostRotEt.getText().toString()));
            act.settings.heroNotice = noticeEt.getText().toString().trim();
            act.settings.freePostingEnabled = cbFreePost.isChecked();
            act.settings.freeRenewalEnabled = cbFreeRenew.isChecked();
            act.settings.freeBoostEnabled = cbFreeBoost.isChecked();

            new Thread(() -> {
                try {
                    FirebaseRestClient.savePlatformSettings(act.settings);
                    MAIN.post(() -> {
                        saveSetBtn.setEnabled(true);
                        saveSetBtn.setText("Save Platform Settings");
                        Toast.makeText(act, "Platform settings saved.", Toast.LENGTH_SHORT).show();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        saveSetBtn.setEnabled(true);
                        saveSetBtn.setText("Save Platform Settings");
                        Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                    });
                }
            }).start();
        });

        // 2B. Dynamic Listing Packages Manager
        LinearLayout pkgHdr = new LinearLayout(act);
        pkgHdr.setOrientation(LinearLayout.HORIZONTAL);
        pkgHdr.setGravity(Gravity.CENTER_VERTICAL);
        TextView pkgTitle = UiHelper.sectionHeader(act, "Listing Packages (" + act.settings.packages.size() + ")");
        pkgTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        pkgHdr.addView(pkgTitle);

        Button addPkgBtn = UiHelper.smallPillButton(act, "+ Add Package", UiHelper.EMERALD, Color.WHITE);
        addPkgBtn.setOnClickListener(v -> showAdminEditPackageDialog(act, null));
        pkgHdr.addView(addPkgBtn);
        col.addView(pkgHdr, UiHelper.marginBottom(act, 8));

        for (final Models.ListingPackage pkg : act.settings.packages.values()) {
            if (pkg == null) continue;
            LinearLayout pc = new LinearLayout(act);
            pc.setOrientation(LinearLayout.HORIZONTAL);
            pc.setGravity(Gravity.CENTER_VERTICAL);
            pc.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 10));
            pc.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

            LinearLayout pm = new LinearLayout(act);
            pm.setOrientation(LinearLayout.VERTICAL);
            pm.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            TextView pn = new TextView(act);
            pn.setText(Models.nonEmpty(pkg.name, pkg.id) + (pkg.isActive ? "" : " [PAUSED]"));
            pn.setTextColor(UiHelper.SLATE_900);
            pn.setTypeface(null, Typeface.BOLD);
            pn.setTextSize(13.5f);
            pm.addView(pn);

            TextView ps = new TextView(act);
            ps.setText(Models.formatUgx(pkg.feeUgx) + " • " + pkg.durationDays + "d • Qty " + pkg.listingQuantity
                    + " • Boost +" + Models.formatUgx(pkg.boostPriceUgx) + " • Feat +" + Models.formatUgx(pkg.featuredPriceUgx)
                    + " • Scope: " + Models.nonEmpty(pkg.allowedAccountTypes, "all").toUpperCase(Locale.US));
            ps.setTextColor(UiHelper.SLATE_600);
            ps.setTextSize(11.5f);
            pm.addView(ps);
            pc.addView(pm);

            Button edPkgBtn = UiHelper.smallPillButton(act, "Edit", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
            edPkgBtn.setOnClickListener(v -> showAdminEditPackageDialog(act, pkg));
            pc.addView(edPkgBtn);
            col.addView(pc, UiHelper.marginBottom(act, 8));
        }

        // 2B-2. Boosted Promotional Banners Manager
        final List<Models.Advertisement> allBoosted = new ArrayList<>();
        final List<Models.Advertisement> eligibleToBoost = new ArrayList<>();
        int liveBannerCount = 0;
        long totalBannerViews = 0L;
        long totalBannerClicks = 0L;
        for (Models.Advertisement ad : act.allListings) {
            if (ad == null) continue;
            if (ad.isBoosted) {
                allBoosted.add(ad);
                if (Models.isLiveBoostedBanner(ad)) liveBannerCount++;
                totalBannerViews += Math.max(0L, ad.bannerViewCount);
                totalBannerClicks += Math.max(0L, ad.bannerClickCount);
            } else if ("active".equals(ad.status) && !Models.isExpiredAd(ad)) {
                eligibleToBoost.add(ad);
            }
        }

        LinearLayout bnHdr = new LinearLayout(act);
        bnHdr.setOrientation(LinearLayout.HORIZONTAL);
        bnHdr.setGravity(Gravity.CENTER_VERTICAL);
        TextView bnTitle = UiHelper.sectionHeader(act, "Boosted Banners (" + liveBannerCount + " Live)");
        bnTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        bnHdr.addView(bnTitle);

        Button quickFreeBoostBtn = UiHelper.smallPillButton(
                act,
                act.settings.freeBoostEnabled ? "Free Boost: ON" : "Free Boost: OFF",
                act.settings.freeBoostEnabled ? UiHelper.AMBER_BRIGHT : UiHelper.SLATE_100,
                act.settings.freeBoostEnabled ? UiHelper.SLATE_950 : UiHelper.SLATE_700
        );
        quickFreeBoostBtn.setOnClickListener(v -> {
            quickFreeBoostBtn.setEnabled(false);
            act.settings.freeBoostEnabled = !act.settings.freeBoostEnabled;
            new Thread(() -> {
                try {
                    FirebaseRestClient.savePlatformSettings(act.settings);
                    MAIN.post(() -> {
                        Toast.makeText(act,
                                act.settings.freeBoostEnabled ? "Free Banner Boost enabled (UGX 0)." : "Paid Banner Boost fee restored.",
                                Toast.LENGTH_SHORT).show();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        quickFreeBoostBtn.setEnabled(true);
                        Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                    });
                }
            }).start();
        });
        bnHdr.addView(quickFreeBoostBtn);

        Button addBoostBtn = UiHelper.smallPillButton(act, "+ Boost Ad", UiHelper.EMERALD, Color.WHITE);
        LinearLayout.LayoutParams abLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        abLp.leftMargin = UiHelper.dp(act, 6);
        addBoostBtn.setLayoutParams(abLp);
        addBoostBtn.setOnClickListener(v -> showAdminBoostListingDialog(act, eligibleToBoost));
        bnHdr.addView(addBoostBtn);
        col.addView(bnHdr, UiHelper.marginBottom(act, 6));

        TextView bnStats = new TextView(act);
        bnStats.setText("Total Boosted: " + allBoosted.size()
                + " • Live: " + liveBannerCount
                + " • Views: " + totalBannerViews
                + " • Clicks: " + totalBannerClicks
                + " • Rotation: " + Math.max(3, act.settings.boostBannerRotationSeconds) + "s");
        bnStats.setTextColor(UiHelper.SLATE_700);
        bnStats.setTextSize(11.5f);
        bnStats.setTypeface(null, Typeface.BOLD);
        bnStats.setBackground(UiHelper.outlinedBg(act, UiHelper.AMBER_BG, Color.parseColor("#FDE68A"), 8));
        bnStats.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 7), UiHelper.dp(act, 10), UiHelper.dp(act, 7));
        col.addView(bnStats, UiHelper.marginBottom(act, 8));

        if (allBoosted.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No boosted banner products yet",
                    "Tap + Boost Ad to feature any active listing on the rotating homepage banner.",
                    null, null), UiHelper.marginBottom(act, 14));
        } else {
            final int defaultDays = Math.max(1, act.settings.boostBannerDurationDays);
            for (final Models.Advertisement bAd : allBoosted) {
                LinearLayout bc = new LinearLayout(act);
                bc.setOrientation(LinearLayout.VERTICAL);
                bc.setBackground(UiHelper.outlinedBg(act, Color.WHITE,
                        Models.isLiveBoostedBanner(bAd) ? UiHelper.AMBER_BRIGHT : UiHelper.SLATE_200, 10));
                bc.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

                LinearLayout topB = new LinearLayout(act);
                topB.setOrientation(LinearLayout.HORIZONTAL);
                topB.setGravity(Gravity.CENTER_VERTICAL);

                TextView bName = new TextView(act);
                bName.setText(Models.nonEmpty(bAd.title, "Boosted Ad"));
                bName.setTextColor(UiHelper.SLATE_900);
                bName.setTypeface(null, Typeface.BOLD);
                bName.setTextSize(13.5f);
                bName.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                topB.addView(bName);

                boolean isLive = Models.isLiveBoostedBanner(bAd);
                boolean isExp = Models.isBoostExpired(bAd);
                String stTxt = isLive ? ("LIVE · " + Models.computeDaysRemaining(bAd.boostExpiresAt) + "d")
                        : (isExp ? "EXPIRED" : (!bAd.isBannerActive ? "PAUSED" : "INACTIVE"));
                int stBg = isLive ? UiHelper.EMERALD_LIGHT : (isExp ? UiHelper.RED_BG : UiHelper.AMBER_BG);
                int stFg = isLive ? UiHelper.EMERALD_DARK : (isExp ? UiHelper.RED : UiHelper.AMBER);
                topB.addView(UiHelper.badgeBoxTv(act, stTxt, stBg, stFg));
                bc.addView(topB);

                TextView bMeta = new TextView(act);
                bMeta.setText(Models.nonEmpty(bAd.sellerName, "Seller") + " • " + Models.nonEmpty(bAd.district, "Uganda")
                        + " • Views: " + bAd.bannerViewCount + " • Clicks: " + bAd.bannerClickCount);
                bMeta.setTextColor(UiHelper.SLATE_600);
                bMeta.setTextSize(11.5f);
                bc.addView(bMeta, UiHelper.marginBottom(act, 8));

                LinearLayout bActions = new LinearLayout(act);
                bActions.setOrientation(LinearLayout.HORIZONTAL);

                Button toggleBtn = UiHelper.smallPillButton(act,
                        bAd.isBannerActive ? "Pause" : "Activate",
                        bAd.isBannerActive ? UiHelper.AMBER_BG : UiHelper.EMERALD_LIGHT,
                        bAd.isBannerActive ? UiHelper.AMBER : UiHelper.EMERALD_DARK);
                toggleBtn.setOnClickListener(v -> {
                    toggleBtn.setEnabled(false);
                    new Thread(() -> {
                        try {
                            FirebaseRestClient.adminToggleBanner(bAd, !bAd.isBannerActive, null, false);
                            MAIN.post(() -> {
                                Toast.makeText(act, bAd.isBannerActive ? "Banner activated." : "Banner paused.", Toast.LENGTH_SHORT).show();
                                act.renderCurrentTab();
                            });
                        } catch (Exception e) {
                            MAIN.post(() -> {
                                toggleBtn.setEnabled(true);
                                Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                            });
                        }
                    }).start();
                });
                bActions.addView(toggleBtn);

                Button extBtn = UiHelper.smallPillButton(act, "+" + defaultDays + "d Extend", UiHelper.BLUE_BG, UiHelper.BLUE);
                LinearLayout.LayoutParams exLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                exLp.leftMargin = UiHelper.dp(act, 6);
                extBtn.setLayoutParams(exLp);
                extBtn.setOnClickListener(v -> {
                    extBtn.setEnabled(false);
                    new Thread(() -> {
                        try {
                            FirebaseRestClient.adminToggleBanner(bAd, true, defaultDays, false);
                            MAIN.post(() -> {
                                Toast.makeText(act, "Extended banner by +" + defaultDays + " days.", Toast.LENGTH_SHORT).show();
                                act.renderCurrentTab();
                            });
                        } catch (Exception e) {
                            MAIN.post(() -> {
                                extBtn.setEnabled(true);
                                Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                            });
                        }
                    }).start();
                });
                bActions.addView(extBtn);

                Button remBtn = UiHelper.smallPillButton(act, "Remove", UiHelper.RED_BG, UiHelper.RED);
                LinearLayout.LayoutParams rmLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                rmLp.leftMargin = UiHelper.dp(act, 6);
                remBtn.setLayoutParams(rmLp);
                remBtn.setOnClickListener(v -> {
                    remBtn.setEnabled(false);
                    new Thread(() -> {
                        try {
                            FirebaseRestClient.adminToggleBanner(bAd, false, null, true);
                            MAIN.post(() -> {
                                Toast.makeText(act, "Removed from boosted banner.", Toast.LENGTH_SHORT).show();
                                act.renderCurrentTab();
                            });
                        } catch (Exception e) {
                            MAIN.post(() -> {
                                remBtn.setEnabled(true);
                                Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                            });
                        }
                    }).start();
                });
                bActions.addView(remBtn);

                bc.addView(bActions);
                col.addView(bc, UiHelper.marginBottom(act, 8));
            }
        }

        // 2C. Privacy, Data Export & Deletion Requests Queue
        LinearLayout prHdr = new LinearLayout(act);
        prHdr.setOrientation(LinearLayout.HORIZONTAL);
        prHdr.setGravity(Gravity.CENTER_VERTICAL);
        TextView prTitle = UiHelper.sectionHeader(act, "Privacy & Deletion Requests (" + act.privacyRequests.size() + ")");
        prTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        prHdr.addView(prTitle);

        Button reloadPrBtn = UiHelper.smallPillButton(act, "Refresh", UiHelper.SLATE_100, UiHelper.SLATE_900);
        reloadPrBtn.setOnClickListener(v -> {
            reloadPrBtn.setEnabled(false);
            new Thread(() -> {
                List<Models.PrivacyRequest> list = FirebaseRestClient.fetchPrivacyRequests(act, true);
                MAIN.post(() -> {
                    act.privacyRequests = list;
                    act.renderCurrentTab();
                });
            }).start();
        });
        prHdr.addView(reloadPrBtn);
        col.addView(prHdr, UiHelper.marginBottom(act, 8));

        if (act.privacyRequests.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No privacy or deletion requests",
                    "Account deletion requests, data complaints, and privacy inquiries will appear here.",
                    null, null), UiHelper.marginBottom(act, 14));
        } else {
            for (final Models.PrivacyRequest pr : act.privacyRequests) {
                LinearLayout prCard = new LinearLayout(act);
                prCard.setOrientation(LinearLayout.VERTICAL);
                prCard.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 10));
                prCard.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

                TextView pt = new TextView(act);
                pt.setText(Models.nonEmpty(pr.subject, pr.type) + " [" + Models.nonEmpty(pr.status, "pending").toUpperCase(Locale.US) + "]");
                pt.setTextColor(UiHelper.SLATE_900);
                pt.setTypeface(null, Typeface.BOLD);
                pt.setTextSize(13f);
                prCard.addView(pt);

                TextView pd = new TextView(act);
                pd.setText("Type: " + Models.nonEmpty(pr.type, "complaint")
                        + " • From: " + Models.nonEmpty(pr.name, "User") + " (" + Models.nonEmpty(pr.email, "") + ")"
                        + "\n" + Models.nonEmpty(pr.message, ""));
                pd.setTextColor(UiHelper.SLATE_600);
                pd.setTextSize(11.5f);
                prCard.addView(pd, UiHelper.marginBottom(act, 8));

                LinearLayout prBtns = new LinearLayout(act);
                prBtns.setOrientation(LinearLayout.HORIZONTAL);
                Button revPr = UiHelper.smallPillButton(act, "In Review", UiHelper.AMBER_BG, UiHelper.AMBER);
                Button compPr = UiHelper.smallPillButton(act, "Completed", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
                Button dismPr = UiHelper.smallPillButton(act, "Dismiss", UiHelper.SLATE_100, UiHelper.SLATE_600);
                LinearLayout.LayoutParams bSp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                bSp.leftMargin = UiHelper.dp(act, 6);
                compPr.setLayoutParams(bSp);
                dismPr.setLayoutParams(bSp);

                revPr.setOnClickListener(v -> updatePrivacyStatusAsync(act, pr, "in_review"));
                compPr.setOnClickListener(v -> updatePrivacyStatusAsync(act, pr, "completed"));
                dismPr.setOnClickListener(v -> updatePrivacyStatusAsync(act, pr, "dismissed"));

                prBtns.addView(revPr);
                prBtns.addView(compPr);
                prBtns.addView(dismPr);
                prCard.addView(prBtns);
                col.addView(prCard, UiHelper.marginBottom(act, 8));
            }
        }

        // 3. Moderation Reports Queue
        col.addView(UiHelper.sectionHeader(act, "User Reports (" + act.allReports.size() + ")"), UiHelper.marginBottom(act, 8));
        if (act.allReports.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No reports queued", "All marketplace reports have been resolved.", null, null), UiHelper.marginBottom(act, 14));
        } else {
            for (final Models.ListingReport r : act.allReports) {
                LinearLayout rc = new LinearLayout(act);
                rc.setOrientation(LinearLayout.VERTICAL);
                rc.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 10));
                rc.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

                TextView rt = new TextView(act);
                rt.setText(Models.nonEmpty(r.listingTitle, "Reported Listing") + " (" + Models.nonEmpty(r.status, "pending").toUpperCase() + ")");
                rt.setTypeface(null, Typeface.BOLD);
                rt.setTextColor(UiHelper.SLATE_900);
                rc.addView(rt);

                TextView rd = new TextView(act);
                rd.setText(Models.nonEmpty(r.reason, "other") + ": " + Models.nonEmpty(r.details, "") + "\nReported by: " + Models.nonEmpty(r.reporterName, "User"));
                rd.setTextColor(UiHelper.SLATE_600);
                rd.setTextSize(12);
                rc.addView(rd, UiHelper.marginBottom(act, 8));

                LinearLayout rBtns = new LinearLayout(act);
                rBtns.setOrientation(LinearLayout.HORIZONTAL);
                Button dismissBtn = UiHelper.smallPillButton(act, "Dismiss", UiHelper.SLATE_100, UiHelper.SLATE_900);
                dismissBtn.setOnClickListener(v -> new Thread(() -> {
                    try {
                        FirebaseRestClient.updateReportStatus(r.id, "dismissed");
                        r.status = "dismissed";
                        MAIN.post(act::renderCurrentTab);
                    } catch (Exception ignored) {}
                }).start());
                rBtns.addView(dismissBtn);

                Button delAdBtn = UiHelper.smallPillButton(act, "Delete Ad", UiHelper.RED_BG, UiHelper.RED);
                LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                dLp.leftMargin = UiHelper.dp(act, 8);
                delAdBtn.setLayoutParams(dLp);
                delAdBtn.setOnClickListener(v -> new Thread(() -> {
                    try {
                        FirebaseRestClient.deleteListing(r.listingId);
                        FirebaseRestClient.updateReportStatus(r.id, "action_taken");
                        r.status = "action_taken";
                        MAIN.post(act::refreshAllData);
                    } catch (Exception ignored) {}
                }).start());
                rBtns.addView(delAdBtn);
                rc.addView(rBtns);

                col.addView(rc, UiHelper.marginBottom(act, 8));
            }
        }

        // 4. All Listings Moderation List
        col.addView(UiHelper.sectionHeader(act, "Moderate Listings (" + act.allListings.size() + ")"), UiHelper.marginBottom(act, 8));
        int modLimit = Math.min(act.allListings.size(), 30);
        for (int i = 0; i < modLimit; i++) {
            col.addView(act.buildListingCard(act.allListings.get(i), true), UiHelper.marginBottom(act, 8));
        }
    }

    private static void updatePrivacyStatusAsync(final MainActivity act, final Models.PrivacyRequest pr, final String newStatus) {
        new Thread(() -> {
            try {
                Models.PrivacyRequest upd = FirebaseRestClient.adminUpdatePrivacyRequest(act, pr.id, newStatus, null);
                if (upd != null) pr.status = upd.status;
                else pr.status = newStatus;
                MAIN.post(() -> {
                    Toast.makeText(act, "Request updated to " + newStatus.toUpperCase(Locale.US), Toast.LENGTH_SHORT).show();
                    act.renderCurrentTab();
                });
            } catch (Exception e) {
                MAIN.post(() -> Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    private static void showAdminBoostListingDialog(final MainActivity act, final List<Models.Advertisement> eligibleAds) {
        if (eligibleAds == null || eligibleAds.isEmpty()) {
            new AlertDialog.Builder(act)
                    .setTitle("No Eligible Active Ads")
                    .setMessage("All active listings are already boosted, or there are no active listings yet.")
                    .setPositiveButton("OK", null)
                    .show();
            return;
        }
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Boost Listing to Homepage Banner"), UiHelper.marginBottom(act, 8));

        String[] labels = new String[eligibleAds.size()];
        for (int i = 0; i < eligibleAds.size(); i++) {
            Models.Advertisement a = eligibleAds.get(i);
            labels[i] = Models.nonEmpty(a.title, "Listing") + " (" + Models.formatUgx(a.price) + " • " + Models.nonEmpty(a.district, "Uganda") + ")";
        }
        Spinner adSp = new Spinner(act);
        adSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, labels));
        UiHelper.styleSpinner(act, adSp);

        EditText daysEt = UiHelper.makeInput(act, "Banner Duration (Days)");
        daysEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        daysEt.setText(String.valueOf(Math.max(1, act.settings.boostBannerDurationDays)));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        Button boostNowBtn = UiHelper.primaryButton(act, "Activate Banner Boost (Admin)");
        boostNowBtn.setBackground(UiHelper.roundedBg(act, UiHelper.AMBER_BRIGHT, 8));
        boostNowBtn.setTextColor(UiHelper.SLATE_950);

        box.addView(UiHelper.labelText(act, "Select Active Listing"), UiHelper.marginBottom(act, 4));
        box.addView(adSp, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Duration (Days)"), UiHelper.marginBottom(act, 4));
        box.addView(daysEt, UiHelper.marginBottom(act, 10));
        box.addView(fb, UiHelper.marginBottom(act, 8));
        box.addView(boostNowBtn, UiHelper.fullWidthParams());

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(box)
                .setNegativeButton("Cancel", null)
                .create();

        boostNowBtn.setOnClickListener(v -> {
            int idx = Math.max(0, Math.min(eligibleAds.size() - 1, adSp.getSelectedItemPosition()));
            final Models.Advertisement target = eligibleAds.get(idx);
            final int days = Math.max(1, (int) act.parseLongSafe(daysEt.getText().toString()));
            boostNowBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Activating banner boost...", false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.boostListing(target, days, 0L, null, null, null);
                    MAIN.post(() -> {
                        dlg.dismiss();
                        Toast.makeText(act, "Boosted \"" + target.title + "\" for " + days + " days!", Toast.LENGTH_SHORT).show();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        boostNowBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
                    });
                }
            }).start();
        });
        dlg.show();
    }

    private static void showAdminEditPackageDialog(final MainActivity act, final Models.ListingPackage existing) {
        boolean isNew = (existing == null);
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, isNew ? "Create Listing Package" : ("Edit Package: " + existing.name)),
                UiHelper.marginBottom(act, 10));

        EditText idEt = UiHelper.makeInput(act, "Package Key (e.g. promo_plus) *");
        if (!isNew) {
            idEt.setText(existing.id);
            idEt.setEnabled(false);
        }
        EditText nameEt = UiHelper.makeInput(act, "Display Name *");
        if (!isNew) nameEt.setText(existing.name);

        EditText taglineEt = UiHelper.makeInput(act, "Tagline / Description");
        if (!isNew) taglineEt.setText(existing.tagline);

        EditText feeEt = UiHelper.makeInput(act, "Fee (UGX) *");
        feeEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        feeEt.setText(String.valueOf(isNew ? 10000L : existing.feeUgx));

        EditText daysEt = UiHelper.makeInput(act, "Duration (Days) *");
        daysEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        daysEt.setText(String.valueOf(isNew ? 30 : existing.durationDays));

        EditText qtyEt = UiHelper.makeInput(act, "Listing Quantity (e.g. 1, 5, 15, 30) *");
        qtyEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        qtyEt.setText(String.valueOf(isNew ? 1 : existing.listingQuantity));

        EditText boostPriceEt = UiHelper.makeInput(act, "Boost Add-on Fee (UGX)");
        boostPriceEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        boostPriceEt.setText(String.valueOf(isNew ? 5000L : existing.boostPriceUgx));

        EditText featuredPriceEt = UiHelper.makeInput(act, "Featured Add-on Fee (UGX)");
        featuredPriceEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        featuredPriceEt.setText(String.valueOf(isNew ? 10000L : existing.featuredPriceUgx));

        final String[] scopes = new String[]{"all", "regular", "business"};
        Spinner scopeSp = new Spinner(act);
        scopeSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"All Accounts (Regular + Business)", "Regular Only", "Business Accounts Only"}));
        UiHelper.styleSpinner(act, scopeSp);
        String curScope = isNew ? "all" : Models.nonEmpty(existing.allowedAccountTypes, "all");
        scopeSp.setSelection("regular".equalsIgnoreCase(curScope) ? 1 : ("business".equalsIgnoreCase(curScope) ? 2 : 0));

        CheckBox activeCb = new CheckBox(act);
        activeCb.setText("Package Active & Visible to Sellers");
        activeCb.setChecked(isNew || existing.isActive);

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        Button saveBtn = UiHelper.primaryButton(act, "Save Package");

        if (isNew) {
            box.addView(UiHelper.labelText(act, "Package Key"), UiHelper.marginBottom(act, 4));
            box.addView(idEt, UiHelper.marginBottom(act, 8));
        }
        box.addView(UiHelper.labelText(act, "Name"), UiHelper.marginBottom(act, 4));
        box.addView(nameEt, UiHelper.marginBottom(act, 8));
        box.addView(UiHelper.labelText(act, "Tagline"), UiHelper.marginBottom(act, 4));
        box.addView(taglineEt, UiHelper.marginBottom(act, 8));
        box.addView(UiHelper.labelText(act, "Fee (UGX)"), UiHelper.marginBottom(act, 4));
        box.addView(feeEt, UiHelper.marginBottom(act, 8));
        box.addView(UiHelper.labelText(act, "Duration (Days)"), UiHelper.marginBottom(act, 4));
        box.addView(daysEt, UiHelper.marginBottom(act, 8));
        box.addView(UiHelper.labelText(act, "Allowed Listings Count"), UiHelper.marginBottom(act, 4));
        box.addView(qtyEt, UiHelper.marginBottom(act, 8));
        box.addView(UiHelper.labelText(act, "Boost Add-on Fee (UGX)"), UiHelper.marginBottom(act, 4));
        box.addView(boostPriceEt, UiHelper.marginBottom(act, 8));
        box.addView(UiHelper.labelText(act, "Featured Add-on Fee (UGX)"), UiHelper.marginBottom(act, 4));
        box.addView(featuredPriceEt, UiHelper.marginBottom(act, 8));
        box.addView(UiHelper.labelText(act, "Account Eligibility"), UiHelper.marginBottom(act, 4));
        box.addView(scopeSp, UiHelper.marginBottom(act, 8));
        box.addView(activeCb, UiHelper.marginBottom(act, 8));
        box.addView(fb, UiHelper.marginBottom(act, 8));
        box.addView(saveBtn, UiHelper.fullWidthParams());

        sv.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Cancel", null)
                .create();

        saveBtn.setOnClickListener(v -> {
            String key = isNew
                    ? idEt.getText().toString().trim().toLowerCase(Locale.US).replaceAll("[^a-z0-9_]", "_")
                    : existing.id;
            String nm = nameEt.getText().toString().trim();
            if (key.isEmpty() || nm.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Package Key and Name are required.", true);
                return;
            }
            Models.ListingPackage target = isNew ? new Models.ListingPackage() : existing;
            target.id = key;
            target.name = nm;
            target.badge = nm;
            target.tagline = taglineEt.getText().toString().trim();
            target.feeUgx = act.parseLongSafe(feeEt.getText().toString());
            target.durationDays = Math.max(1, (int) act.parseLongSafe(daysEt.getText().toString()));
            target.listingQuantity = Math.max(1, (int) act.parseLongSafe(qtyEt.getText().toString()));
            target.boostPriceUgx = act.parseLongSafe(boostPriceEt.getText().toString());
            target.featuredPriceUgx = act.parseLongSafe(featuredPriceEt.getText().toString());
            target.allowedAccountTypes = scopes[Math.max(0, scopeSp.getSelectedItemPosition())];
            target.isActive = activeCb.isChecked();
            if (target.features == null || target.features.isEmpty()) {
                target.features = Arrays.asList(
                        target.listingQuantity > 1
                                ? ("Up to " + target.listingQuantity + " listings (single-product eligible)")
                                : "1 product listing",
                        target.durationDays + " days public visibility"
                );
            }
            act.settings.packages.put(key, target);
            saveBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Saving package...", false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.savePlatformSettings(act.settings);
                    MAIN.post(() -> {
                        dlg.dismiss();
                        Toast.makeText(act, "Package saved.", Toast.LENGTH_SHORT).show();
                        act.renderCurrentTab();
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

    private static void showAdminUserKycDialog(final MainActivity act, final Models.UserProfile targetUser) {
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Manage User & Verification"), UiHelper.marginBottom(act, 4));
        TextView info = new TextView(act);
        info.setText("Display: " + targetUser.displayLabel()
                + "\nRegistered Name: " + Models.nonEmpty(targetUser.ownerFullName, targetUser.name)
                + "\nAccount Type: " + (targetUser.isBusinessAccount() ? "Business Account" : "Regular Account")
                + "\nEmail: " + Models.nonEmpty(targetUser.email, "")
                + "\nPhone: " + Models.nonEmpty(targetUser.phone, "N/A")
                + "\nRegion / District: " + Models.nonEmpty(targetUser.region, "Uganda") + " • " + Models.nonEmpty(targetUser.district, "Uganda")
                + (!Models.nonEmpty(targetUser.locationDetails, "").isEmpty() ? ("\nArea: " + targetUser.locationDetails) : "")
                + (!Models.nonEmpty(targetUser.nationalIdNumber, "").isEmpty() ? ("\nNIN / ID No: " + targetUser.nationalIdNumber) : "")
                + (!Models.nonEmpty(targetUser.deletionRequestedAt, "").isEmpty()
                ? ("\nDELETION REQUESTED: " + targetUser.deletionRequestedAt + " (" + Models.nonEmpty(targetUser.deletionReason, "No reason") + ")") : "")
                + "\nStatus: " + Models.nonEmpty(targetUser.accountStatus, "active").toUpperCase(Locale.US)
                + " • Verification: " + Models.nonEmpty(targetUser.verificationStatus, "unsubmitted").toUpperCase(Locale.US));
        info.setTextColor(UiHelper.SLATE_900);
        info.setTextSize(12.5f);
        box.addView(info, UiHelper.marginBottom(act, 10));

        // Protected National ID Preview (if seller opted into verification)
        box.addView(UiHelper.labelText(act, "Optional Seller National ID Photo (Private)"), UiHelper.marginBottom(act, 4));
        if (!Models.nonEmpty(targetUser.nationalIdUrl, "").isEmpty()) {
            ImageView nidIv = new ImageView(act);
            nidIv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            nidIv.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_300, 10));
            nidIv.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(act, 200)));
            ImageLoader.loadProtected(act, targetUser.nationalIdUrl, nidIv, FirebaseRestClient.getSavedIdToken(act));
            box.addView(nidIv, UiHelper.marginBottom(act, 10));
        } else {
            TextView noId = new TextView(act);
            noId.setText("No optional National ID uploaded.");
            noId.setTextColor(UiHelper.SLATE_600);
            noId.setTextSize(12);
            box.addView(noId, UiHelper.marginBottom(act, 10));
        }

        EditText noteEt = UiHelper.makeInput(act, "Verification Note or Suspension Reason (optional)");
        String existingNote = !Models.nonEmpty(targetUser.suspensionReason, "").isEmpty()
                ? targetUser.suspensionReason : targetUser.verificationNote;
        noteEt.setText(existingNote);
        box.addView(noteEt, UiHelper.marginBottom(act, 10));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        box.addView(fb, UiHelper.marginBottom(act, 8));

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Close", null)
                .create();

        // Verification & Badge Buttons
        LinearLayout kycRow = new LinearLayout(act);
        kycRow.setOrientation(LinearLayout.HORIZONTAL);
        Button approveBtn = UiHelper.smallPillButton(act, "Approve + Badge", UiHelper.EMERALD, Color.WHITE);
        approveBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        Button rejectBtn = UiHelper.smallPillButton(act, "Reject ID", UiHelper.RED_BG, UiHelper.RED);
        LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        rLp.leftMargin = UiHelper.dp(act, 8);
        rejectBtn.setLayoutParams(rLp);
        kycRow.addView(approveBtn);
        kycRow.addView(rejectBtn);
        box.addView(kycRow, UiHelper.marginBottom(act, 8));

        LinearLayout badgeSuspRow = new LinearLayout(act);
        badgeSuspRow.setOrientation(LinearLayout.HORIZONTAL);
        Button badgeBtn = UiHelper.smallPillButton(act,
                targetUser.isVerified ? "Revoke Badge" : "Award Badge",
                UiHelper.AMBER_BG, UiHelper.AMBER);
        badgeBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        Button suspBtn = UiHelper.smallPillButton(act,
                targetUser.isSuspended() ? "Reactivate Account" : "Suspend Account",
                targetUser.isSuspended() ? UiHelper.EMERALD_LIGHT : UiHelper.RED,
                targetUser.isSuspended() ? UiHelper.EMERALD_DARK : Color.WHITE);
        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        sLp.leftMargin = UiHelper.dp(act, 8);
        suspBtn.setLayoutParams(sLp);
        badgeSuspRow.addView(badgeBtn);
        badgeSuspRow.addView(suspBtn);
        box.addView(badgeSuspRow, UiHelper.marginBottom(act, 12));

        // Account Type, Role & Permissions
        box.addView(UiHelper.labelText(act, "Account Type (Regular vs Business)"), UiHelper.marginBottom(act, 4));
        final String[] acctTypes = new String[]{"regular", "business"};
        Spinner acctSp = new Spinner(act);
        acctSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Regular Account", "Business Account"}));
        UiHelper.styleSpinner(act, acctSp);
        acctSp.setSelection(targetUser.isBusinessAccount() ? 1 : 0);
        box.addView(acctSp, UiHelper.marginBottom(act, 8));

        box.addView(UiHelper.labelText(act, "Role & Permissions"), UiHelper.marginBottom(act, 4));
        final String[] roles = new String[]{"seller", "buyer", "admin"};
        Spinner roleSp = new Spinner(act);
        roleSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, roles));
        UiHelper.styleSpinner(act, roleSp);
        int rIdx = "admin".equalsIgnoreCase(targetUser.role) ? 2 : ("buyer".equalsIgnoreCase(targetUser.role) ? 1 : 0);
        roleSp.setSelection(rIdx);
        box.addView(roleSp, UiHelper.marginBottom(act, 8));

        CheckBox cbAds = new CheckBox(act);
        cbAds.setText("Can Post Ads");
        cbAds.setChecked(targetUser.canPostAds);
        CheckBox cbMsg = new CheckBox(act);
        cbMsg.setText("Can Send Messages");
        cbMsg.setChecked(targetUser.canMessage);
        CheckBox cbWanted = new CheckBox(act);
        cbWanted.setText("Can Post Wanted Requests");
        cbWanted.setChecked(targetUser.canPostWanted);
        CheckBox cbAllowDoc = new CheckBox(act);
        cbAllowDoc.setText("Allow seller to upload/replace National ID");
        cbAllowDoc.setChecked(targetUser.allowDocumentUpdate);
        box.addView(cbAds);
        box.addView(cbMsg);
        box.addView(cbWanted);
        box.addView(cbAllowDoc, UiHelper.marginBottom(act, 10));

        Button savePermsBtn = UiHelper.primaryButton(act, "Save Account Settings");
        box.addView(savePermsBtn, UiHelper.fullWidthParams());

        approveBtn.setOnClickListener(v -> {
            JSONObject patch = new JSONObject();
            try {
                patch.put("verificationStatus", "approved");
                patch.put("isVerified", true);
                patch.put("verificationNote", noteEt.getText().toString().trim());
            } catch (Exception ignored) {}
            executeAdminUserPatch(act, targetUser, patch, fb, dlg);
        });

        rejectBtn.setOnClickListener(v -> {
            String note = noteEt.getText().toString().trim();
            if (note.isEmpty()) note = "National ID photo unclear or details did not match.";
            JSONObject patch = new JSONObject();
            try {
                patch.put("verificationStatus", "rejected");
                patch.put("isVerified", false);
                patch.put("verificationNote", note);
            } catch (Exception ignored) {}
            executeAdminUserPatch(act, targetUser, patch, fb, dlg);
        });

        badgeBtn.setOnClickListener(v -> {
            JSONObject patch = new JSONObject();
            try {
                patch.put("isVerified", !targetUser.isVerified);
            } catch (Exception ignored) {}
            executeAdminUserPatch(act, targetUser, patch, fb, dlg);
        });

        suspBtn.setOnClickListener(v -> {
            boolean suspendNow = !targetUser.isSuspended();
            JSONObject patch = new JSONObject();
            try {
                patch.put("accountStatus", suspendNow ? "suspended" : "active");
                patch.put("suspensionReason", suspendNow
                        ? Models.nonEmpty(noteEt.getText().toString().trim(), "Suspended by Administrator")
                        : "");
            } catch (Exception ignored) {}
            executeAdminUserPatch(act, targetUser, patch, fb, dlg);
        });

        savePermsBtn.setOnClickListener(v -> {
            JSONObject patch = new JSONObject();
            try {
                patch.put("accountType", acctTypes[Math.max(0, acctSp.getSelectedItemPosition())]);
                patch.put("role", roles[Math.max(0, roleSp.getSelectedItemPosition())]);
                patch.put("allowDocumentUpdate", cbAllowDoc.isChecked());
                JSONObject perms = new JSONObject();
                perms.put("canPostAds", cbAds.isChecked());
                perms.put("canMessage", cbMsg.isChecked());
                perms.put("canPostWanted", cbWanted.isChecked());
                patch.put("permissions", perms);
            } catch (Exception ignored) {}
            executeAdminUserPatch(act, targetUser, patch, fb, dlg);
        });

        sv.addView(box, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        dlg.show();
    }

    private static void executeAdminUserPatch(
            final MainActivity act,
            final Models.UserProfile targetUser,
            final JSONObject patch,
            final TextView fb,
            final AlertDialog dlg
    ) {
        UiHelper.showFeedback(act, fb, "Updating account...", false);
        new Thread(() -> {
            try {
                Models.UserProfile updated = FirebaseRestClient.adminUpdateUser(act, targetUser.id, patch);
                MAIN.post(() -> {
                    if (updated != null) {
                        for (int i = 0; i < act.adminUsers.size(); i++) {
                            if (targetUser.id.equals(act.adminUsers.get(i).id)) {
                                act.adminUsers.set(i, updated);
                                break;
                            }
                        }
                    }
                    dlg.dismiss();
                    Toast.makeText(act, "Account updated.", Toast.LENGTH_SHORT).show();
                    act.renderCurrentTab();
                });
            } catch (Exception e) {
                MAIN.post(() -> UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true));
            }
        }).start();
    }

    private static void buildProfileSection(final MainActivity act, LinearLayout col) {
        // 0. In-App Messages inside Profile
        LinearLayout msgHdrRow = new LinearLayout(act);
        msgHdrRow.setOrientation(LinearLayout.HORIZONTAL);
        msgHdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView msgHdr = UiHelper.sectionHeader(act, "Messages (" + act.userConversations.size() + ")");
        msgHdr.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        msgHdrRow.addView(msgHdr);

        final LinearLayout profMsgWrap = new LinearLayout(act);
        profMsgWrap.setOrientation(LinearLayout.VERTICAL);

        Button refreshProfMsgBtn = UiHelper.smallPillButton(act, "Refresh", UiHelper.SLATE_100, UiHelper.SLATE_900);
        LinearLayout.LayoutParams rmLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rmLp.rightMargin = UiHelper.dp(act, 6);
        refreshProfMsgBtn.setLayoutParams(rmLp);
        refreshProfMsgBtn.setOnClickListener(v -> {
            refreshProfMsgBtn.setEnabled(false);
            refreshProfMsgBtn.setText("...");
            new Thread(() -> {
                List<Models.Conversation> list = FirebaseRestClient.fetchConversationsForUser(act.currentUser.id);
                MAIN.post(() -> {
                    act.userConversations = list;
                    refreshProfMsgBtn.setEnabled(true);
                    refreshProfMsgBtn.setText("Refresh");
                    msgHdr.setText("Messages (" + act.userConversations.size() + ")");
                    buildConversationCards(act, profMsgWrap, 5);
                });
            }).start();
        });
        msgHdrRow.addView(refreshProfMsgBtn);

        Button viewAllMsgBtn = UiHelper.smallPillButton(act, "All Chats", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        viewAllMsgBtn.setOnClickListener(v -> {
            act.dashboardSubTab = 5;
            act.renderCurrentTab();
        });
        msgHdrRow.addView(viewAllMsgBtn);
        col.addView(msgHdrRow, UiHelper.marginBottom(act, 8));

        buildConversationCards(act, profMsgWrap, 5);
        col.addView(profMsgWrap, UiHelper.marginBottom(act, 14));

        // 1. Account Overview & Optional Seller Verification
        col.addView(UiHelper.sectionHeader(act, "My Account & Optional Verification"), UiHelper.marginBottom(act, 8));
        LinearLayout kycCard = new LinearLayout(act);
        kycCard.setOrientation(LinearLayout.VERTICAL);
        kycCard.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
        kycCard.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));

        String regLabel = Models.nonEmpty(act.currentUser.region, Models.inferRegionFromDistrict(act.currentUser.district));
        TextView idSummary = new TextView(act);
        idSummary.setText("Account Type: " + (act.currentUser.isBusinessAccount() ? "Business Account" : "Regular Account")
                + "\nRegistered Email: " + Models.nonEmpty(act.currentUser.email, "")
                + "\nFull Name: " + Models.nonEmpty(act.currentUser.name, "")
                + "\nRegion & District: " + regLabel + " • " + Models.nonEmpty(act.currentUser.district, "Uganda")
                + (!Models.nonEmpty(act.currentUser.locationDetails, "").isEmpty()
                ? ("\nArea / Landmark: " + act.currentUser.locationDetails) : "")
                + "\nSeller Verified Badge: " + (act.currentUser.isVerified
                ? "VERIFIED BADGE ACTIVE"
                : Models.nonEmpty(act.currentUser.verificationStatus, "unsubmitted").toUpperCase(Locale.US)));
        idSummary.setTextColor(UiHelper.SLATE_900);
        idSummary.setTextSize(12.5f);
        kycCard.addView(idSummary, UiHelper.marginBottom(act, 10));

        TextView kycExplain = new TextView(act);
        kycExplain.setText("Optional Seller Verification: Buyers do NOT need to upload IDs. If you sell items and want a Verified Badge on your profile & ads, submit a National ID photo privately below for Admin review.");
        kycExplain.setTextColor(UiHelper.SLATE_600);
        kycExplain.setTextSize(11.5f);
        kycExplain.setBackground(UiHelper.roundedBg(act, UiHelper.SLATE_100, 8));
        kycExplain.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
        kycCard.addView(kycExplain, UiHelper.marginBottom(act, 10));

        if (!Models.nonEmpty(act.currentUser.nationalIdUrl, "").isEmpty()) {
            TextView nidLbl = UiHelper.labelText(act, "Submitted National ID Photo (Private)");
            kycCard.addView(nidLbl, UiHelper.marginBottom(act, 6));

            ImageView nidIv = new ImageView(act);
            nidIv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            nidIv.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_300, 10));
            nidIv.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(act, 160)));
            ImageLoader.loadProtected(act, act.currentUser.nationalIdUrl, nidIv, FirebaseRestClient.getSavedIdToken(act));
            kycCard.addView(nidIv, UiHelper.marginBottom(act, 8));
        }

        if (act.currentUser.isVerified) {
            TextView verOk = new TextView(act);
            verOk.setText("Your account is verified. Thank you for helping keep Kumpi Market Uganda safe.");
            verOk.setTextColor(UiHelper.EMERALD_DARK);
            verOk.setTypeface(null, Typeface.BOLD);
            verOk.setTextSize(12);
            kycCard.addView(verOk);
        } else if (act.currentUser.canUploadVerification()) {
            EditText ninEt = UiHelper.makeInput(act, "Optional National ID Number (NIN)");
            ninEt.setText(Models.nonEmpty(act.currentUser.nationalIdNumber, ""));
            kycCard.addView(ninEt, UiHelper.marginBottom(act, 8));

            if (act.verifyNationalIdDataUri != null && !act.verifyNationalIdDataUri.isEmpty()) {
                ImageView prevNid = new ImageView(act);
                prevNid.setScaleType(ImageView.ScaleType.CENTER_CROP);
                prevNid.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(act, 140)));
                Bitmap b = ImageLoader.decodeDataUriBitmap(act.verifyNationalIdDataUri);
                if (b != null) prevNid.setImageBitmap(b);
                kycCard.addView(prevNid, UiHelper.marginBottom(act, 8));
            }

            LinearLayout vRow = new LinearLayout(act);
            vRow.setOrientation(LinearLayout.HORIZONTAL);
            Button pickIdBtn = UiHelper.secondaryButton(act,
                    (act.verifyNationalIdDataUri != null && !act.verifyNationalIdDataUri.isEmpty())
                            ? "Change ID Photo"
                            : "Select National ID Photo");
            pickIdBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            pickIdBtn.setOnClickListener(v -> act.pickVerificationDocument());

            Button submitIdBtn = UiHelper.primaryButton(act, "Submit Verification");
            LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            sLp.leftMargin = UiHelper.dp(act, 8);
            submitIdBtn.setLayoutParams(sLp);
            vRow.addView(pickIdBtn);
            vRow.addView(submitIdBtn);
            kycCard.addView(vRow, UiHelper.marginBottom(act, 8));

            TextView kycFb = new TextView(act);
            kycFb.setVisibility(View.GONE);
            kycCard.addView(kycFb);

            submitIdBtn.setOnClickListener(v -> {
                String dataToUpload = act.verifyNationalIdDataUri;
                if (dataToUpload == null || dataToUpload.isEmpty()) {
                    UiHelper.showFeedback(act, kycFb, "Select a clear photo of your National ID first.", true);
                    return;
                }
                submitIdBtn.setEnabled(false);
                UiHelper.showFeedback(act, kycFb, "Uploading National ID securely...", false);
                final String nin = ninEt.getText().toString().trim();
                new Thread(() -> {
                    try {
                        Models.UserProfile updated = FirebaseRestClient.submitSellerVerification(act, dataToUpload, nin);
                        MAIN.post(() -> {
                            if (updated != null) act.currentUser = updated;
                            act.verifyNationalIdDataUri = "";
                            submitIdBtn.setEnabled(true);
                            Toast.makeText(act, "National ID submitted for admin review!", Toast.LENGTH_LONG).show();
                            act.renderCurrentTab();
                        });
                    } catch (Exception e) {
                        MAIN.post(() -> {
                            submitIdBtn.setEnabled(true);
                            UiHelper.showFeedback(act, kycFb, FirebaseRestClient.formatNetworkError(e, null), true);
                        });
                    }
                }).start();
            });
        } else {
            TextView lockedTv = new TextView(act);
            lockedTv.setText("National ID submitted and awaiting administrator review. Contact support or ask an admin to unlock if you need to replace it.");
            lockedTv.setTextColor(UiHelper.SLATE_600);
            lockedTv.setTextSize(11.5f);
            kycCard.addView(lockedTv);
        }
        col.addView(kycCard, UiHelper.marginBottom(act, 14));

        // 2. Update My Information
        col.addView(UiHelper.sectionHeader(act, "Update My Information"), UiHelper.marginBottom(act, 8));
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
        box.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));

        // Optional Profile Photo Row
        LinearLayout avRow = new LinearLayout(act);
        avRow.setOrientation(LinearLayout.HORIZONTAL);
        avRow.setGravity(Gravity.CENTER_VERTICAL);
        ImageView profPrev = new ImageView(act);
        profPrev.setScaleType(ImageView.ScaleType.CENTER_CROP);
        profPrev.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_300, 12));
        LinearLayout.LayoutParams pLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 64), UiHelper.dp(act, 48));
        pLp.rightMargin = UiHelper.dp(act, 12);
        profPrev.setLayoutParams(pLp);
        if (act.profileDraftAvatarDataUri != null && !act.profileDraftAvatarDataUri.isEmpty()) {
            Bitmap b = ImageLoader.decodeDataUriBitmap(act.profileDraftAvatarDataUri);
            if (b != null) profPrev.setImageBitmap(b);
        } else {
            ImageLoader.load(act.currentUser.avatarUrl, profPrev);
        }
        avRow.addView(profPrev);

        Button pickAvBtn = UiHelper.secondaryButton(act, "Optional Profile Photo");
        pickAvBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        pickAvBtn.setOnClickListener(v -> act.pickProfileAvatarForEdit());
        avRow.addView(pickAvBtn);
        box.addView(avRow, UiHelper.marginBottom(act, 12));

        final boolean canChangeAccountType = act.currentUser.isAdmin();
        final String[] acctKeys = new String[]{"regular", "business"};
        Spinner acctSp = new Spinner(act);
        acctSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Regular Account (Standard, Featured, Agent)", "Business Account (+ Business Pro, Golden, Diamond)"}));
        UiHelper.styleSpinner(act, acctSp);
        acctSp.setSelection(act.currentUser.isBusinessAccount() ? 1 : 0);
        if (!canChangeAccountType) {
            acctSp.setEnabled(false);
            acctSp.setAlpha(0.65f);
        }

        EditText fullNameEt = UiHelper.makeInput(act, "Full Name *");
        fullNameEt.setText(Models.nonEmpty(act.currentUser.name, ""));

        EditText bizNameEt = UiHelper.makeInput(act, "Business / Shop Name (if Business)");
        bizNameEt.setText(Models.nonEmpty(act.currentUser.businessName, ""));

        EditText phoneEt = UiHelper.makeInput(act, "Phone Number *");
        phoneEt.setInputType(InputType.TYPE_CLASS_PHONE);
        phoneEt.setText(act.currentUser.phone);

        EditText waEt = UiHelper.makeInput(act, "WhatsApp Number");
        waEt.setInputType(InputType.TYPE_CLASS_PHONE);
        waEt.setText(act.currentUser.whatsapp);

        // Cascading Region -> District Spinners
        final String[] regionNames = Models.getRegionNames();
        Spinner regionSp = new Spinner(act);
        regionSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, regionNames));
        UiHelper.styleSpinner(act, regionSp);

        final String initialDist = Models.nonEmpty(act.currentUser.district, "Kampala Capital City");
        final String initialReg = Models.nonEmpty(act.currentUser.region, Models.inferRegionFromDistrict(initialDist));
        int regIdx = 0;
        for (int i = 0; i < regionNames.length; i++) {
            if (regionNames[i].equalsIgnoreCase(initialReg)) {
                regIdx = i;
                break;
            }
        }
        regionSp.setSelection(regIdx);

        Spinner distSp = new Spinner(act);
        UiHelper.styleSpinner(act, distSp);
        final boolean[] firstRegionBind = new boolean[]{true};
        regionSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String selReg = regionNames[pos];
                String[] dists = Models.getDistrictsForRegion(selReg);
                distSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, dists));
                if (firstRegionBind[0]) {
                    firstRegionBind[0] = false;
                    for (int i = 0; i < dists.length; i++) {
                        if (dists[i].equalsIgnoreCase(initialDist)) {
                            distSp.setSelection(i);
                            break;
                        }
                    }
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        EditText locDetailEt = UiHelper.makeInput(act, "Specific Area / Trading Center (Optional)");
        locDetailEt.setText(Models.nonEmpty(act.currentUser.locationDetails, ""));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        Button saveBtn = UiHelper.primaryButton(act, "Save My Information");

        box.addView(UiHelper.labelText(act, "Account Type"), UiHelper.marginBottom(act, 4));
        box.addView(acctSp, UiHelper.marginBottom(act, canChangeAccountType ? 10 : 4));
        if (!canChangeAccountType) {
            TextView acctNote = new TextView(act);
            acctNote.setText("Switching between Regular and Business requires admin approval.");
            acctNote.setTextColor(UiHelper.SLATE_500);
            acctNote.setTextSize(11);
            box.addView(acctNote, UiHelper.marginBottom(act, 10));
        }
        box.addView(UiHelper.labelText(act, "Full Name"), UiHelper.marginBottom(act, 4));
        box.addView(fullNameEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Business Name (Optional / Business)"), UiHelper.marginBottom(act, 4));
        box.addView(bizNameEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Phone"), UiHelper.marginBottom(act, 4));
        box.addView(phoneEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "WhatsApp"), UiHelper.marginBottom(act, 4));
        box.addView(waEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Region"), UiHelper.marginBottom(act, 4));
        box.addView(regionSp, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "District"), UiHelper.marginBottom(act, 4));
        box.addView(distSp, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Area / Trading Center (Optional)"), UiHelper.marginBottom(act, 4));
        box.addView(locDetailEt, UiHelper.marginBottom(act, 12));
        box.addView(fb, UiHelper.marginBottom(act, 10));
        box.addView(saveBtn, UiHelper.fullWidthParams());
        col.addView(box, UiHelper.marginBottom(act, 14));

        saveBtn.setOnClickListener(v -> {
            String fullNm = fullNameEt.getText().toString().trim();
            String bizNm = bizNameEt.getText().toString().trim();
            String ph = JjumaPayClient.normalizeUgandaPhone(phoneEt.getText().toString());
            String acctType = canChangeAccountType
                    ? acctKeys[Math.max(0, acctSp.getSelectedItemPosition())]
                    : Models.nonEmpty(act.currentUser.accountType, "regular");
            if (fullNm.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Full name cannot be empty.", true);
                return;
            }
            if (ph.replaceAll("\\D", "").length() < 9) {
                UiHelper.showFeedback(act, fb, "Enter a valid Uganda phone number.", true);
                return;
            }

            act.currentUser.accountType = acctType;
            act.currentUser.name = fullNm;
            act.currentUser.ownerFullName = fullNm;
            act.currentUser.businessName = "business".equals(acctType) ? bizNm : "";
            act.currentUser.phone = ph;
            String waClean = JjumaPayClient.normalizeUgandaPhone(waEt.getText().toString());
            act.currentUser.whatsapp = waClean.isEmpty() ? ph : waClean;
            act.currentUser.region = (String) regionSp.getSelectedItem();
            act.currentUser.district = distSp.getSelectedItem() != null ? (String) distSp.getSelectedItem() : initialDist;
            act.currentUser.locationDetails = locDetailEt.getText().toString().trim();
            if (act.profileDraftAvatarDataUri != null && !act.profileDraftAvatarDataUri.isEmpty()) {
                act.currentUser.avatarUrl = act.profileDraftAvatarDataUri;
            }

            saveBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Saving changes...", false);
            new Thread(() -> {
                try {
                    Models.UserProfile updated = FirebaseRestClient.updateUserProfile(act, act.currentUser);
                    MAIN.post(() -> {
                        if (updated != null) {
                            act.currentUser = updated;
                        }
                        act.profileDraftAvatarDataUri = "";
                        saveBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, "Information updated successfully.", false);
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        saveBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
                    });
                }
            }).start();
        });

        // 3. Privacy Policy, Data Export, Complaints & Account Deletion Shortcuts
        col.addView(UiHelper.sectionHeader(act, "Privacy, Terms & Data Rights"), UiHelper.marginBottom(act, 8));
        LinearLayout privBox = new LinearLayout(act);
        privBox.setOrientation(LinearLayout.VERTICAL);
        privBox.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
        privBox.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 12), UiHelper.dp(act, 14), UiHelper.dp(act, 12));

        Button privPolicyBtn = UiHelper.secondaryButton(act, "Privacy Policy & Terms");
        privPolicyBtn.setOnClickListener(v -> MarketplaceDialogs.showPrivacySafetyDialog(act, 0));
        privBox.addView(privPolicyBtn, UiHelper.marginBottom(act, 8));

        Button dataCtrlBtn = UiHelper.secondaryButton(act, "Request My Data or Account Deletion");
        dataCtrlBtn.setTextColor(UiHelper.BLUE);
        dataCtrlBtn.setOnClickListener(v -> MarketplaceDialogs.showPrivacySafetyDialog(act, 2));
        privBox.addView(dataCtrlBtn, UiHelper.marginBottom(act, 8));

        Button compBtn = UiHelper.secondaryButton(act, "Contact & Privacy Complaints");
        compBtn.setOnClickListener(v -> MarketplaceDialogs.showPrivacySafetyDialog(act, 3));
        privBox.addView(compBtn, UiHelper.fullWidthParams());
        col.addView(privBox, UiHelper.fullWidthParams());
    }

    private static String formatShortPasscodeTime(String iso) {
        if (iso == null || iso.trim().isEmpty()) return "Never";
        long ms = Models.parseIsoMillis(iso);
        if (ms <= 0L) {
            return iso.length() >= 10 ? iso.substring(0, 10) : iso;
        }
        java.text.SimpleDateFormat sdf = new java.text.SimpleDateFormat("dd MMM yyyy, HH:mm", Locale.US);
        return sdf.format(new java.util.Date(ms));
    }

    private static void setPasscodeMask(EditText et, boolean visible) {
        int curPos = Math.max(0, et.getSelectionStart());
        et.setInputType(InputType.TYPE_CLASS_TEXT | (visible
                ? InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
                : InputType.TYPE_TEXT_VARIATION_PASSWORD));
        if (et.getText() != null) {
            et.setSelection(Math.min(curPos, et.getText().length()));
        }
    }

    private static void buildAdminPasscodeGate(final MainActivity act, LinearLayout col) {
        if (!act.adminPasscodeChecked && !act.adminPasscodeChecking) {
            act.adminPasscodeChecking = true;
            act.adminPasscodeGateError = "";
            new Thread(() -> {
                try {
                    Models.AdminPasscodeStatus st = FirebaseRestClient.fetchAdminPasscodeStatus(act);
                    MAIN.post(() -> {
                        act.adminPasscodeChecking = false;
                        act.adminPasscodeChecked = true;
                        act.adminHasPasscode = st.hasPasscode;
                        act.adminEnvPasscodeConfigured = st.envPasscodeConfigured;
                        act.adminPasscodeGateError = "";
                        if (st.unlocked && FirebaseRestClient.isAdminPanelUnlocked()) {
                            act.loadAdminUnlockedDataAsync();
                        }
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        act.adminPasscodeChecking = false;
                        act.adminPasscodeChecked = true;
                        act.adminHasPasscode = true;
                        act.adminPasscodeGateError = FirebaseRestClient.formatNetworkError(e, null);
                        act.renderCurrentTab();
                    });
                }
            }).start();
        }

        if (act.adminPasscodeChecking) {
            LinearLayout loadCard = new LinearLayout(act);
            loadCard.setOrientation(LinearLayout.VERTICAL);
            loadCard.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
            loadCard.addView(UiHelper.loadingSpinner(act, "Checking Admin Console security status..."));
            col.addView(loadCard, UiHelper.marginBottom(act, 14));
            return;
        }

        LinearLayout card = new LinearLayout(act);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 14));
        int p = UiHelper.dp(act, 16);
        card.setPadding(p, p, p, p);

        if (!act.adminHasPasscode) {
            TextView badge = UiHelper.badgeBoxTv(act, "FIRST-TIME PASSCODE SETUP", UiHelper.AMBER_BG, UiHelper.AMBER);
            LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            bLp.bottomMargin = UiHelper.dp(act, 8);
            card.addView(badge, bLp);

            TextView title = UiHelper.sectionHeader(act, "Create Initial Admin Passcode");
            card.addView(title, UiHelper.marginBottom(act, 4));

            TextView sub = new TextView(act);
            sub.setText("Set your first Admin Console passcode to lock administrative tools. Once unlocked, you can create as many passcodes as you want.");
            sub.setTextColor(UiHelper.SLATE_600);
            sub.setTextSize(12.5f);
            card.addView(sub, UiHelper.marginBottom(act, 12));

            EditText labelEt = UiHelper.makeInput(act, "Passcode Label (e.g. Primary Admin)");
            labelEt.setText("Primary Admin Passcode");

            EditText passEt = UiHelper.makeInput(act, "New Passcode (min 4 characters)");
            setPasscodeMask(passEt, false);

            EditText confirmEt = UiHelper.makeInput(act, "Confirm Passcode");
            setPasscodeMask(confirmEt, false);

            CheckBox showCb = new CheckBox(act);
            showCb.setText("Show passcodes");
            showCb.setTextSize(12.5f);
            showCb.setOnCheckedChangeListener((buttonView, isChecked) -> {
                setPasscodeMask(passEt, isChecked);
                setPasscodeMask(confirmEt, isChecked);
            });

            TextView fb = new TextView(act);
            fb.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
            fb.setTextSize(12.5f);
            if (!Models.nonEmpty(act.adminPasscodeGateError, "").isEmpty()) {
                UiHelper.showFeedback(act, fb, act.adminPasscodeGateError, true);
            } else {
                fb.setVisibility(View.GONE);
            }

            Button createBtn = UiHelper.primaryButton(act, "Create Passcode & Unlock");
            createBtn.setOnClickListener(v -> {
                String label = labelEt.getText().toString().trim();
                String pass = passEt.getText().toString().trim();
                String confirm = confirmEt.getText().toString().trim();
                if (label.isEmpty()) {
                    UiHelper.showFeedback(act, fb, "Please enter a label for this passcode.", true);
                    return;
                }
                if (pass.length() < 4) {
                    UiHelper.showFeedback(act, fb, "Passcode must be at least 4 characters long.", true);
                    return;
                }
                if (!pass.equals(confirm)) {
                    UiHelper.showFeedback(act, fb, "Passcodes do not match.", true);
                    return;
                }
                createBtn.setEnabled(false);
                createBtn.setText("Securing...");
                UiHelper.showFeedback(act, fb, "Creating passcode on server...", false);
                new Thread(() -> {
                    try {
                        FirebaseRestClient.createAdminPasscode(act, label, pass);
                        MAIN.post(() -> {
                            act.adminHasPasscode = true;
                            act.adminPasscodeChecked = true;
                            act.adminPasscodeGateError = "";
                            Toast.makeText(act, "Admin passcode created and Console unlocked.", Toast.LENGTH_SHORT).show();
                            act.loadAdminUnlockedDataAsync();
                            act.renderCurrentTab();
                        });
                    } catch (Exception e) {
                        MAIN.post(() -> {
                            createBtn.setEnabled(true);
                            createBtn.setText("Create Passcode & Unlock");
                            String msg = FirebaseRestClient.formatNetworkError(e, null);
                            act.adminPasscodeGateError = msg;
                            UiHelper.showFeedback(act, fb, msg, true);
                        });
                    }
                }).start();
            });

            card.addView(UiHelper.labelText(act, "Passcode Label"), UiHelper.marginBottom(act, 4));
            card.addView(labelEt, UiHelper.marginBottom(act, 10));
            card.addView(UiHelper.labelText(act, "Passcode (4+ chars)"), UiHelper.marginBottom(act, 4));
            card.addView(passEt, UiHelper.marginBottom(act, 10));
            card.addView(UiHelper.labelText(act, "Confirm Passcode"), UiHelper.marginBottom(act, 4));
            card.addView(confirmEt, UiHelper.marginBottom(act, 6));
            card.addView(showCb, UiHelper.marginBottom(act, 8));
            card.addView(fb, UiHelper.marginBottom(act, 10));
            card.addView(createBtn, UiHelper.marginBottom(act, 8));
        } else {
            TextView badge = UiHelper.badgeBoxTv(act, "ADMIN SECURITY GATE", UiHelper.EMERALD_DEEP, Color.WHITE);
            LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            bLp.bottomMargin = UiHelper.dp(act, 8);
            card.addView(badge, bLp);

            TextView title = UiHelper.sectionHeader(act, "Admin Console Locked");
            card.addView(title, UiHelper.marginBottom(act, 4));

            TextView sub = new TextView(act);
            sub.setText("Signed in as " + Models.nonEmpty(act.currentUser.email, "admin")
                    + "\nEnter an active Admin Console passcode to unlock moderation, pricing, and account tools.");
            sub.setTextColor(UiHelper.SLATE_600);
            sub.setTextSize(12.5f);
            card.addView(sub, UiHelper.marginBottom(act, 12));

            EditText passEt = UiHelper.makeInput(act, "Enter Admin Passcode");
            setPasscodeMask(passEt, false);

            CheckBox showCb = new CheckBox(act);
            showCb.setText("Show passcode");
            showCb.setTextSize(12.5f);
            showCb.setOnCheckedChangeListener((buttonView, isChecked) -> setPasscodeMask(passEt, isChecked));

            TextView fb = new TextView(act);
            fb.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
            fb.setTextSize(12.5f);
            if (!Models.nonEmpty(act.adminPasscodeGateError, "").isEmpty()) {
                UiHelper.showFeedback(act, fb, act.adminPasscodeGateError, true);
            } else {
                fb.setVisibility(View.GONE);
            }

            Button unlockBtn = UiHelper.primaryButton(act, "Unlock Admin Console");
            unlockBtn.setOnClickListener(v -> {
                String pass = passEt.getText().toString().trim();
                if (pass.isEmpty()) {
                    UiHelper.showFeedback(act, fb, "Please enter your Admin Console passcode.", true);
                    return;
                }
                unlockBtn.setEnabled(false);
                unlockBtn.setText("Verifying...");
                UiHelper.showFeedback(act, fb, "Verifying passcode with server...", false);
                new Thread(() -> {
                    try {
                        FirebaseRestClient.verifyAdminPasscode(act, pass);
                        MAIN.post(() -> {
                            act.adminPasscodeGateError = "";
                            Toast.makeText(act, "Admin Console unlocked.", Toast.LENGTH_SHORT).show();
                            act.loadAdminUnlockedDataAsync();
                            act.renderCurrentTab();
                        });
                    } catch (Exception e) {
                        MAIN.post(() -> {
                            unlockBtn.setEnabled(true);
                            unlockBtn.setText("Unlock Admin Console");
                            String msg = FirebaseRestClient.formatNetworkError(e, null);
                            act.adminPasscodeGateError = msg;
                            UiHelper.showFeedback(act, fb, msg, true);
                        });
                    }
                }).start();
            });

            card.addView(UiHelper.labelText(act, "Admin Passcode"), UiHelper.marginBottom(act, 4));
            card.addView(passEt, UiHelper.marginBottom(act, 6));
            card.addView(showCb, UiHelper.marginBottom(act, 8));
            card.addView(fb, UiHelper.marginBottom(act, 10));
            card.addView(unlockBtn, UiHelper.marginBottom(act, 8));
        }

        Button refreshBtn = UiHelper.secondaryButton(act, "Refresh Lock Status");
        refreshBtn.setOnClickListener(v -> {
            act.adminPasscodeChecked = false;
            act.adminPasscodeChecking = false;
            act.adminPasscodeGateError = "";
            act.renderCurrentTab();
        });
        card.addView(refreshBtn, UiHelper.fullWidthParams());
        col.addView(card, UiHelper.marginBottom(act, 14));
    }

    private static void buildAdminPasscodesSection(final MainActivity act, LinearLayout col) {
        LinearLayout pcHdr = new LinearLayout(act);
        pcHdr.setOrientation(LinearLayout.HORIZONTAL);
        pcHdr.setGravity(Gravity.CENTER_VERTICAL);
        TextView pcTitle = UiHelper.sectionHeader(act, "Panel Passcodes (" + act.adminPasscodes.size() + ")");
        pcTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        pcHdr.addView(pcTitle);

        Button refreshPcBtn = UiHelper.smallPillButton(act, "Refresh", UiHelper.SLATE_100, UiHelper.SLATE_900);
        refreshPcBtn.setOnClickListener(v -> {
            refreshPcBtn.setEnabled(false);
            refreshPcBtn.setText("...");
            new Thread(() -> {
                try {
                    List<Models.AdminPasscodeInfo> list = FirebaseRestClient.fetchAdminPasscodes(act);
                    MAIN.post(() -> {
                        act.adminPasscodes = list;
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        refreshPcBtn.setEnabled(true);
                        refreshPcBtn.setText("Refresh");
                        String msg = FirebaseRestClient.formatNetworkError(e, null);
                        if (msg.toLowerCase(Locale.US).contains("passcode") && msg.toLowerCase(Locale.US).contains("required")) {
                            act.lockAdminPanel();
                        } else {
                            Toast.makeText(act, msg, Toast.LENGTH_LONG).show();
                        }
                    });
                }
            }).start();
        });
        pcHdr.addView(refreshPcBtn);

        Button addPcBtn = UiHelper.smallPillButton(act, "+ Add Passcode", UiHelper.EMERALD, Color.WHITE);
        LinearLayout.LayoutParams addLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        addLp.leftMargin = UiHelper.dp(act, 6);
        addPcBtn.setLayoutParams(addLp);
        addPcBtn.setOnClickListener(v -> showCreateAdminPasscodeDialog(act));
        pcHdr.addView(addPcBtn);
        col.addView(pcHdr, UiHelper.marginBottom(act, 4));

        TextView pcSub = new TextView(act);
        pcSub.setText("Create as many passcodes as needed. All passcodes are securely hashed on the server and work across both web and Android APK.");
        pcSub.setTextColor(UiHelper.SLATE_600);
        pcSub.setTextSize(11.5f);
        col.addView(pcSub, UiHelper.marginBottom(act, 8));

        if (act.adminEnvPasscodeConfigured) {
            TextView envBadge = UiHelper.badgeBoxTv(act, "MASTER SERVER ENV PASSCODE ACTIVE", UiHelper.AMBER_BG, UiHelper.AMBER);
            LinearLayout.LayoutParams eLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            eLp.bottomMargin = UiHelper.dp(act, 8);
            col.addView(envBadge, eLp);
        }

        if (act.adminPasscodes.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No saved passcodes loaded",
                    "Tap + Add Passcode to create a new passcode, or tap Refresh to reload saved passcodes.",
                    null, null), UiHelper.marginBottom(act, 14));
            return;
        }

        for (final Models.AdminPasscodeInfo pc : act.adminPasscodes) {
            LinearLayout row = new LinearLayout(act);
            row.setOrientation(LinearLayout.VERTICAL);
            row.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 10));
            row.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

            LinearLayout top = new LinearLayout(act);
            top.setOrientation(LinearLayout.HORIZONTAL);
            top.setGravity(Gravity.CENTER_VERTICAL);

            TextView lbl = new TextView(act);
            lbl.setText(Models.nonEmpty(pc.label, "Admin Passcode"));
            lbl.setTextColor(UiHelper.SLATE_900);
            lbl.setTypeface(null, Typeface.BOLD);
            lbl.setTextSize(13.5f);
            lbl.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            top.addView(lbl);

            TextView stBadge = UiHelper.badgeBoxTv(act,
                    pc.isActive ? "ACTIVE" : "DISABLED",
                    pc.isActive ? UiHelper.EMERALD_LIGHT : UiHelper.SLATE_100,
                    pc.isActive ? UiHelper.EMERALD_DARK : UiHelper.SLATE_600);
            top.addView(stBadge);
            row.addView(top);

            TextView meta = new TextView(act);
            meta.setText("Created: " + formatShortPasscodeTime(pc.createdAt)
                    + (Models.nonEmpty(pc.lastUsedAt, "").isEmpty()
                    ? " · Never used"
                    : " · Last used: " + formatShortPasscodeTime(pc.lastUsedAt)));
            meta.setTextColor(UiHelper.SLATE_600);
            meta.setTextSize(11.5f);
            meta.setPadding(0, UiHelper.dp(act, 3), 0, UiHelper.dp(act, 8));
            row.addView(meta);

            LinearLayout btns = new LinearLayout(act);
            btns.setOrientation(LinearLayout.HORIZONTAL);
            Button toggleBtn = UiHelper.smallPillButton(act,
                    pc.isActive ? "Disable" : "Enable",
                    pc.isActive ? UiHelper.AMBER_BG : UiHelper.EMERALD_LIGHT,
                    pc.isActive ? UiHelper.AMBER : UiHelper.EMERALD_DARK);
            toggleBtn.setOnClickListener(v -> {
                toggleBtn.setEnabled(false);
                new Thread(() -> {
                    try {
                        FirebaseRestClient.toggleAdminPasscode(act, pc.id, !pc.isActive);
                        List<Models.AdminPasscodeInfo> fresh = FirebaseRestClient.fetchAdminPasscodes(act);
                        MAIN.post(() -> {
                            act.adminPasscodes = fresh;
                            Toast.makeText(act, !pc.isActive ? "Passcode enabled." : "Passcode disabled.", Toast.LENGTH_SHORT).show();
                            act.renderCurrentTab();
                        });
                    } catch (Exception e) {
                        MAIN.post(() -> {
                            toggleBtn.setEnabled(true);
                            Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                        });
                    }
                }).start();
            });
            btns.addView(toggleBtn);

            Button delBtn = UiHelper.smallPillButton(act, "Delete", UiHelper.RED_BG, UiHelper.RED);
            LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dLp.leftMargin = UiHelper.dp(act, 8);
            delBtn.setLayoutParams(dLp);
            delBtn.setOnClickListener(v -> new AlertDialog.Builder(act)
                    .setTitle("Delete Admin Passcode")
                    .setMessage("Delete \"" + Models.nonEmpty(pc.label, "Admin Passcode") + "\"? Any admin using it later will no longer be able to unlock.")
                    .setNegativeButton("Cancel", null)
                    .setPositiveButton("Delete", (d, w) -> {
                        delBtn.setEnabled(false);
                        new Thread(() -> {
                            try {
                                FirebaseRestClient.deleteAdminPasscode(act, pc.id);
                                List<Models.AdminPasscodeInfo> fresh = new ArrayList<>();
                                try {
                                    fresh = FirebaseRestClient.fetchAdminPasscodes(act);
                                } catch (Exception ignored) {
                                }
                                final List<Models.AdminPasscodeInfo> finalFresh = fresh;
                                MAIN.post(() -> {
                                    act.adminPasscodes = finalFresh;
                                    Toast.makeText(act, "Passcode deleted.", Toast.LENGTH_SHORT).show();
                                    if (finalFresh.isEmpty() && !act.adminEnvPasscodeConfigured) {
                                        FirebaseRestClient.clearAdminUnlockToken();
                                        act.adminHasPasscode = false;
                                        act.adminPasscodeChecked = true;
                                    }
                                    act.renderCurrentTab();
                                });
                            } catch (Exception e) {
                                MAIN.post(() -> {
                                    delBtn.setEnabled(true);
                                    Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                                });
                            }
                        }).start();
                    })
                    .show());
            btns.addView(delBtn);

            row.addView(btns);
            col.addView(row, UiHelper.marginBottom(act, 8));
        }

        View bottomGap = new View(act);
        bottomGap.setLayoutParams(new LinearLayout.LayoutParams(1, UiHelper.dp(act, 6)));
        col.addView(bottomGap);
    }

    private static void showCreateAdminPasscodeDialog(final MainActivity act) {
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Add New Admin Passcode"), UiHelper.marginBottom(act, 4));
        TextView hint = new TextView(act);
        hint.setText("You can create unlimited passcodes (e.g. for your phone, laptop, or backup device).");
        hint.setTextColor(UiHelper.SLATE_600);
        hint.setTextSize(12f);
        box.addView(hint, UiHelper.marginBottom(act, 10));

        EditText labelEt = UiHelper.makeInput(act, "Label (e.g. Phone Backup Code) *");
        EditText passEt = UiHelper.makeInput(act, "Passcode (min 4 characters) *");
        setPasscodeMask(passEt, false);
        EditText confirmEt = UiHelper.makeInput(act, "Confirm Passcode *");
        setPasscodeMask(confirmEt, false);

        CheckBox showCb = new CheckBox(act);
        showCb.setText("Show passcodes");
        showCb.setTextSize(12.5f);
        showCb.setOnCheckedChangeListener((buttonView, isChecked) -> {
            setPasscodeMask(passEt, isChecked);
            setPasscodeMask(confirmEt, isChecked);
        });

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        fb.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 8), UiHelper.dp(act, 10), UiHelper.dp(act, 8));
        fb.setTextSize(12.5f);

        Button saveBtn = UiHelper.primaryButton(act, "Create Passcode");

        box.addView(UiHelper.labelText(act, "Passcode Label"), UiHelper.marginBottom(act, 4));
        box.addView(labelEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "New Passcode"), UiHelper.marginBottom(act, 4));
        box.addView(passEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Confirm Passcode"), UiHelper.marginBottom(act, 4));
        box.addView(confirmEt, UiHelper.marginBottom(act, 6));
        box.addView(showCb, UiHelper.marginBottom(act, 8));
        box.addView(fb, UiHelper.marginBottom(act, 8));
        box.addView(saveBtn, UiHelper.fullWidthParams());

        sv.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Cancel", null)
                .create();

        saveBtn.setOnClickListener(v -> {
            String label = labelEt.getText().toString().trim();
            String pass = passEt.getText().toString().trim();
            String confirm = confirmEt.getText().toString().trim();
            if (label.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Please enter a label for this passcode.", true);
                return;
            }
            if (pass.length() < 4) {
                UiHelper.showFeedback(act, fb, "Passcode must be at least 4 characters long.", true);
                return;
            }
            if (!pass.equals(confirm)) {
                UiHelper.showFeedback(act, fb, "Passcodes do not match.", true);
                return;
            }
            saveBtn.setEnabled(false);
            saveBtn.setText("Saving...");
            UiHelper.showFeedback(act, fb, "Creating passcode on server...", false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.createAdminPasscode(act, label, pass);
                    List<Models.AdminPasscodeInfo> fresh = FirebaseRestClient.fetchAdminPasscodes(act);
                    MAIN.post(() -> {
                        act.adminPasscodes = fresh;
                        dlg.dismiss();
                        Toast.makeText(act, "Passcode \"" + label + "\" created.", Toast.LENGTH_SHORT).show();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        saveBtn.setEnabled(true);
                        saveBtn.setText("Create Passcode");
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
                    });
                }
            }).start();
        });
        dlg.show();
    }
}
