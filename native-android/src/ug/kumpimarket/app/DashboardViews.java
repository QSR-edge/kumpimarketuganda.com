package ug.kumpimarket.app;

import android.app.AlertDialog;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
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
import java.util.List;
import java.util.Locale;

public class DashboardViews {
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static View buildDashboard(final MainActivity act) {
        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);

        // Profile Summary Header
        LinearLayout profCard = new LinearLayout(act);
        profCard.setOrientation(LinearLayout.HORIZONTAL);
        profCard.setBackground(UiHelper.roundedBg(act, UiHelper.SLATE_900, 16));
        profCard.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));
        profCard.setGravity(Gravity.CENTER_VERTICAL);

        ImageView avatarIv = new ImageView(act);
        avatarIv.setScaleType(ImageView.ScaleType.CENTER_CROP);
        avatarIv.setBackground(UiHelper.roundedBg(act, Color.parseColor("#1E293B"), 12));
        LinearLayout.LayoutParams avLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 52), UiHelper.dp(act, 52));
        avLp.rightMargin = UiHelper.dp(act, 12);
        avatarIv.setLayoutParams(avLp);
        ImageLoader.load(act.currentUser.avatarUrl, avatarIv);
        profCard.addView(avatarIv);

        LinearLayout infoCol = new LinearLayout(act);
        infoCol.setOrientation(LinearLayout.VERTICAL);
        infoCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView pName = new TextView(act);
        pName.setText(act.currentUser.displayLabel());
        pName.setTextColor(Color.WHITE);
        pName.setTextSize(16.5f);
        pName.setTypeface(null, Typeface.BOLD);
        infoCol.addView(pName);

        TextView pEmail = new TextView(act);
        pEmail.setText(Models.nonEmpty(act.currentUser.email, Models.nonEmpty(act.currentUser.phone, "")));
        pEmail.setTextColor(Color.parseColor("#94A3B8"));
        pEmail.setTextSize(11.5f);
        infoCol.addView(pEmail);

        String uDist = Models.nonEmpty(act.currentUser.district, "Kampala Capital City");
        String acctBadge = act.currentUser.isAdmin()
                ? "ADMIN"
                : (act.currentUser.isBusinessAccount() ? "BUSINESS ACCOUNT" : "REGULAR ACCOUNT");
        TextView pRole = new TextView(act);
        pRole.setText(uDist + " • " + acctBadge);
        pRole.setTextColor(Color.parseColor("#34D399"));
        pRole.setTextSize(11);
        pRole.setTypeface(null, Typeface.BOLD);
        infoCol.addView(pRole);

        // Status & Verification Pill Row
        LinearLayout badgeRow = new LinearLayout(act);
        badgeRow.setOrientation(LinearLayout.HORIZONTAL);
        badgeRow.setPadding(0, UiHelper.dp(act, 5), 0, 0);
        if (act.currentUser.isVerified || act.currentUser.isAdmin()) {
            badgeRow.addView(UiHelper.badgeTv(act, "VERIFIED", UiHelper.EMERALD, Color.WHITE));
        } else if ("rejected".equalsIgnoreCase(act.currentUser.verificationStatus)) {
            badgeRow.addView(UiHelper.badgeTv(act, "KYC REJECTED", UiHelper.RED, Color.WHITE));
        } else if ("pending".equalsIgnoreCase(act.currentUser.verificationStatus)) {
            badgeRow.addView(UiHelper.badgeTv(act, "KYC PENDING", UiHelper.AMBER, Color.WHITE));
        }
        if (act.currentUser.isSuspended()) {
            View sp = new View(act);
            sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 6), 1));
            badgeRow.addView(sp);
            badgeRow.addView(UiHelper.badgeTv(act, "SUSPENDED", UiHelper.RED, Color.WHITE));
        }
        if (badgeRow.getChildCount() > 0) {
            infoCol.addView(badgeRow);
        }

        profCard.addView(infoCol);

        Button signOutBtn = UiHelper.secondaryButton(act, "Sign Out");
        signOutBtn.setTextColor(Color.WHITE);
        signOutBtn.setBackground(UiHelper.outlinedBg(act, Color.TRANSPARENT, Color.parseColor("#475569"), 8));
        signOutBtn.setMinHeight(UiHelper.dp(act, 40));
        signOutBtn.setMinimumHeight(UiHelper.dp(act, 40));
        signOutBtn.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 8), UiHelper.dp(act, 12), UiHelper.dp(act, 8));
        signOutBtn.setOnClickListener(v -> act.performSignOut());
        profCard.addView(signOutBtn);
        col.addView(profCard, UiHelper.marginBottom(act, 12));

        // Account Security / Suspension / KYC Banners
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
            rt.setText("Verification Review Notice");
            rt.setTextColor(Color.parseColor("#92400E"));
            rt.setTypeface(null, Typeface.BOLD);
            rt.setTextSize(13);
            rejBox.addView(rt);
            TextView rd = new TextView(act);
            rd.setText(Models.nonEmpty(act.currentUser.verificationNote,
                    "Your verification submission was not approved. Please contact Official Support for assistance."));
            rd.setTextColor(UiHelper.SLATE_900);
            rd.setTextSize(12);
            rejBox.addView(rd);
            col.addView(rejBox, UiHelper.marginBottom(act, 12));
        } else if ("pending".equalsIgnoreCase(act.currentUser.verificationStatus) && !act.currentUser.isVerified) {
            LinearLayout pendBox = new LinearLayout(act);
            pendBox.setOrientation(LinearLayout.VERTICAL);
            pendBox.setBackground(UiHelper.outlinedBg(act, UiHelper.BLUE_BG, Color.parseColor("#93C5FD"), 12));
            pendBox.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));
            TextView pt = new TextView(act);
            pt.setText("National ID Submitted Once • Verification Pending");
            pt.setTextColor(UiHelper.BLUE);
            pt.setTypeface(null, Typeface.BOLD);
            pt.setTextSize(12.5f);
            pendBox.addView(pt);
            TextView pd = new TextView(act);
            pd.setText("Your identity documents are safely stored. You never need to resubmit them on login or new devices.");
            pd.setTextColor(UiHelper.SLATE_600);
            pd.setTextSize(11.5f);
            pendBox.addView(pd);
            col.addView(pendBox, UiHelper.marginBottom(act, 12));
        }

        // Sub-tab switcher: My Ads | Payments | Buyer Hub | Admin (if admin) | Profile
        HorizontalScrollView hsv = new HorizontalScrollView(act);
        hsv.setHorizontalScrollBarEnabled(false);
        LinearLayout subRow = new LinearLayout(act);
        subRow.setOrientation(LinearLayout.HORIZONTAL);

        List<String> labels = new ArrayList<>();
        List<Integer> ids = new ArrayList<>();
        labels.add("My Ads");
        ids.add(0);
        labels.add("Payments (" + act.userPayments.size() + ")");
        ids.add(4);
        labels.add("Buyer Hub & Chats");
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
            Button tabBtn = sel
                    ? UiHelper.smallPillButton(act, labels.get(i), UiHelper.EMERALD, Color.WHITE)
                    : UiHelper.smallPillButton(act, labels.get(i), Color.WHITE, UiHelper.SLATE_900);
            if (!sel) {
                tabBtn.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 10));
            }
            tabBtn.setTextSize(12.5f);
            tabBtn.setMinHeight(UiHelper.dp(act, 40));
            tabBtn.setMinimumHeight(UiHelper.dp(act, 40));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(act, 8);
            tabBtn.setLayoutParams(lp);
            tabBtn.setPadding(UiHelper.dp(act, 16), UiHelper.dp(act, 8), UiHelper.dp(act, 16), UiHelper.dp(act, 8));
            tabBtn.setOnClickListener(v -> {
                act.dashboardSubTab = id;
                act.renderCurrentTab();
            });
            subRow.addView(tabBtn);
        }
        hsv.addView(subRow);
        col.addView(hsv, UiHelper.marginBottom(act, 14));

        if (act.dashboardSubTab == 0) {
            buildMyAdsSection(act, col);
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

    private static void buildBuyerHubSection(final MainActivity act, LinearLayout col) {
        // 1. In-App Conversations
        col.addView(UiHelper.sectionHeader(act, "In-App Chats (" + act.userConversations.size() + ")"), UiHelper.marginBottom(act, 8));
        if (act.userConversations.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No conversations yet",
                    "Open any listing and tap 'Chat In-App' to message a seller directly.",
                    null, null), UiHelper.marginBottom(act, 14));
        } else {
            for (final Models.Conversation c : act.userConversations) {
                LinearLayout card = new LinearLayout(act);
                card.setOrientation(LinearLayout.VERTICAL);
                card.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
                card.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));

                TextView t = new TextView(act);
                t.setText(Models.nonEmpty(c.listingTitle, "Listing Inquiry"));
                t.setTextColor(UiHelper.SLATE_900);
                t.setTypeface(null, Typeface.BOLD);
                t.setTextSize(14);
                card.addView(t);

                String lastMsg = c.messages.isEmpty() ? "Tap to start chatting" : Models.nonEmpty(c.messages.get(c.messages.size() - 1).text, "");
                TextView sub = new TextView(act);
                sub.setText(Models.nonEmpty(c.sellerName, "Seller") + " • " + lastMsg);
                sub.setTextColor(UiHelper.SLATE_600);
                sub.setTextSize(12);
                card.addView(sub);

                card.setOnClickListener(v -> MarketplaceDialogs.showConversationDialog(act, c));
                col.addView(card, UiHelper.marginBottom(act, 8));
            }
        }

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
        long revenue = 0L;
        int activeCnt = 0;
        int expiredCnt = 0;
        for (Models.Advertisement ad : act.allListings) {
            revenue += ad.feePaidUgx;
            if (Models.isExpiredAd(ad)) expiredCnt++;
            else if ("active".equals(ad.status)) activeCnt++;
        }

        // KPI Summary Card
        LinearLayout kpi = new LinearLayout(act);
        kpi.setOrientation(LinearLayout.VERTICAL);
        kpi.setBackground(UiHelper.roundedBg(act, Color.parseColor("#064E3B"), 14));
        kpi.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));
        TextView kpiTitle = new TextView(act);
        kpiTitle.setText("Admin Platform Overview");
        kpiTitle.setTextColor(Color.WHITE);
        kpiTitle.setTypeface(null, Typeface.BOLD);
        kpiTitle.setTextSize(15);
        kpi.addView(kpiTitle);

        TextView kpiStats = new TextView(act);
        kpiStats.setText("Registered Accounts: " + act.adminUsers.size()
                + "   •   Active Ads: " + activeCnt + "   •   Expired: " + expiredCnt
                + "\nWanted Requests: " + act.wantedRequests.size() + "   •   Reports: " + act.allReports.size()
                + "\nTracked Ad Fees: " + Models.formatUgx(revenue));
        kpiStats.setTextColor(Color.parseColor("#D1FAE5"));
        kpiStats.setTextSize(12.5f);
        kpiStats.setPadding(0, UiHelper.dp(act, 4), 0, 0);
        kpi.addView(kpiStats);
        col.addView(kpi, UiHelper.marginBottom(act, 14));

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
            if (!active) fb.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 14));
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
                        "Tap Refresh Accounts above to sync the latest registrations from Cloudflare D1.",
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
                mid.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                TextView nm = new TextView(act);
                nm.setText(target.displayLabel()
                        + (target.isBusinessAccount() && !Models.nonEmpty(target.ownerFullName, "").isEmpty()
                        ? (" (Owner: " + target.ownerFullName + ")") : ""));
                nm.setTextColor(UiHelper.SLATE_900);
                nm.setTypeface(null, Typeface.BOLD);
                nm.setTextSize(13.5f);
                mid.addView(nm);

                TextView sub = new TextView(act);
                sub.setText(Models.nonEmpty(target.email, "")
                        + "\n" + Models.nonEmpty(target.phone, "No phone") + " • " + Models.nonEmpty(target.district, "Uganda"));
                sub.setTextColor(UiHelper.SLATE_600);
                sub.setTextSize(11f);
                mid.addView(sub);

                LinearLayout bRow = new LinearLayout(act);
                bRow.setOrientation(LinearLayout.HORIZONTAL);
                bRow.setPadding(0, UiHelper.dp(act, 4), 0, 0);
                bRow.addView(UiHelper.badgeTv(act,
                        target.isBusinessAccount() ? "BUSINESS" : "REGULAR",
                        UiHelper.SLATE_100, UiHelper.SLATE_900));
                View s1 = new View(act);
                s1.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 4), 1));
                bRow.addView(s1);
                if (target.isVerified) {
                    bRow.addView(UiHelper.badgeTv(act, "VERIFIED", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK));
                } else {
                    bRow.addView(UiHelper.badgeTv(act,
                            Models.nonEmpty(target.verificationStatus, "unsubmitted").toUpperCase(Locale.US),
                            "pending".equalsIgnoreCase(target.verificationStatus) ? UiHelper.AMBER_BG : UiHelper.RED_BG,
                            "pending".equalsIgnoreCase(target.verificationStatus) ? UiHelper.AMBER : UiHelper.RED));
                }
                if (target.isSuspended()) {
                    View s2 = new View(act);
                    s2.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 4), 1));
                    bRow.addView(s2);
                    bRow.addView(UiHelper.badgeTv(act, "SUSPENDED", UiHelper.RED, Color.WHITE));
                }
                mid.addView(bRow);
                uc.addView(mid);

                Button revBtn = UiHelper.smallPillButton(act, "Review", UiHelper.EMERALD, Color.WHITE);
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

        Button saveSetBtn = UiHelper.primaryButton(act, "Save Platform Settings");

        setBox.addView(UiHelper.labelText(act, "Standard Fee (UGX)"), UiHelper.marginBottom(act, 4));
        setBox.addView(stdFeeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Renewal Fee (UGX)"), UiHelper.marginBottom(act, 4));
        setBox.addView(renFeeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Featured Placement Fee (UGX)"), UiHelper.marginBottom(act, 4));
        setBox.addView(featFeeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(UiHelper.labelText(act, "Hero Announcement Banner"), UiHelper.marginBottom(act, 4));
        setBox.addView(noticeEt, UiHelper.marginBottom(act, 10));
        setBox.addView(cbFreePost, UiHelper.marginBottom(act, 4));
        setBox.addView(cbFreeRenew, UiHelper.marginBottom(act, 12));
        setBox.addView(saveSetBtn, UiHelper.fullWidthParams());
        col.addView(setBox, UiHelper.marginBottom(act, 14));

        saveSetBtn.setOnClickListener(v -> {
            saveSetBtn.setEnabled(false);
            saveSetBtn.setText("Saving...");
            act.settings.standardListingFeeUgx = act.parseLongSafe(stdFeeEt.getText().toString());
            act.settings.renewalFeeUgx = act.parseLongSafe(renFeeEt.getText().toString());
            act.settings.featuredListingFeeUgx = act.parseLongSafe(featFeeEt.getText().toString());
            act.settings.heroNotice = noticeEt.getText().toString().trim();
            act.settings.freePostingEnabled = cbFreePost.isChecked();
            act.settings.freeRenewalEnabled = cbFreeRenew.isChecked();

            new Thread(() -> {
                try {
                    FirebaseRestClient.savePlatformSettings(act.settings);
                    MAIN.post(() -> {
                        saveSetBtn.setEnabled(true);
                        saveSetBtn.setText("Save Platform Settings");
                        Toast.makeText(act, "Platform settings saved to Cloudflare D1.", Toast.LENGTH_SHORT).show();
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

    private static void showAdminUserKycDialog(final MainActivity act, final Models.UserProfile targetUser) {
        ScrollView sv = new ScrollView(act);
        sv.setFillViewport(true);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Review Account & National ID"), UiHelper.marginBottom(act, 4));
        TextView info = new TextView(act);
        info.setText("Display: " + targetUser.displayLabel()
                + "\nRegistered Name (ID): " + Models.nonEmpty(targetUser.ownerFullName, targetUser.name)
                + "\nAccount Type: " + (targetUser.isBusinessAccount() ? "Business Account" : "Regular Account")
                + "\nEmail: " + Models.nonEmpty(targetUser.email, "")
                + "\nPhone: " + Models.nonEmpty(targetUser.phone, "N/A")
                + "\nDistrict: " + Models.nonEmpty(targetUser.district, "Uganda")
                + "\nStatus: " + Models.nonEmpty(targetUser.accountStatus, "active").toUpperCase(Locale.US)
                + " • KYC: " + Models.nonEmpty(targetUser.verificationStatus, "unsubmitted").toUpperCase(Locale.US));
        info.setTextColor(UiHelper.SLATE_900);
        info.setTextSize(12.5f);
        box.addView(info, UiHelper.marginBottom(act, 10));

        // Protected National ID Preview
        box.addView(UiHelper.labelText(act, "Submitted National ID Photo (Protected)"), UiHelper.marginBottom(act, 4));
        if (!Models.nonEmpty(targetUser.nationalIdUrl, "").isEmpty()) {
            ImageView nidIv = new ImageView(act);
            nidIv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            nidIv.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_300, 10));
            nidIv.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(act, 200)));
            ImageLoader.loadProtected(act, targetUser.nationalIdUrl, nidIv, FirebaseRestClient.getSavedIdToken(act));
            box.addView(nidIv, UiHelper.marginBottom(act, 10));
        } else {
            TextView noId = new TextView(act);
            noId.setText("No National ID document uploaded yet.");
            noId.setTextColor(UiHelper.RED);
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
        Button rejectBtn = UiHelper.smallPillButton(act, "Reject KYC", UiHelper.RED_BG, UiHelper.RED);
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

        // Role & Permissions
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
        box.addView(cbAds);
        box.addView(cbMsg);
        box.addView(cbWanted, UiHelper.marginBottom(act, 10));

        Button savePermsBtn = UiHelper.primaryButton(act, "Save Role & Permissions");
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
            if (note.isEmpty()) note = "National ID document unclear or details did not match.";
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
                patch.put("role", roles[Math.max(0, roleSp.getSelectedItemPosition())]);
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
        UiHelper.showFeedback(act, fb, "Updating account in Cloudflare D1...", false);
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
        // 1. Read-Only One-Time Identity & KYC Section
        col.addView(UiHelper.sectionHeader(act, "Permanent Account & National ID"), UiHelper.marginBottom(act, 8));
        LinearLayout kycCard = new LinearLayout(act);
        kycCard.setOrientation(LinearLayout.VERTICAL);
        kycCard.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
        kycCard.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));

        TextView idSummary = new TextView(act);
        idSummary.setText("Account Type: " + (act.currentUser.isBusinessAccount() ? "Business Account" : "Regular Account")
                + "\nRegistered Email: " + Models.nonEmpty(act.currentUser.email, "")
                + "\nRegistered Legal Name (ID): " + Models.nonEmpty(act.currentUser.ownerFullName, act.currentUser.name)
                + "\nVerification Status: " + Models.nonEmpty(act.currentUser.verificationStatus, "unsubmitted").toUpperCase(Locale.US)
                + (!Models.nonEmpty(act.currentUser.documentsSubmittedAt, "").isEmpty()
                ? ("\nSubmitted On: " + act.currentUser.documentsSubmittedAt) : ""));
        idSummary.setTextColor(UiHelper.SLATE_900);
        idSummary.setTextSize(12.5f);
        kycCard.addView(idSummary, UiHelper.marginBottom(act, 10));

        if (!Models.nonEmpty(act.currentUser.nationalIdUrl, "").isEmpty()) {
            TextView nidLbl = UiHelper.labelText(act, "National ID Photo (Submitted once — locked & protected)");
            kycCard.addView(nidLbl, UiHelper.marginBottom(act, 6));

            ImageView nidIv = new ImageView(act);
            nidIv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            nidIv.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_300, 10));
            nidIv.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(act, 170)));
            ImageLoader.loadProtected(act, act.currentUser.nationalIdUrl, nidIv, FirebaseRestClient.getSavedIdToken(act));
            kycCard.addView(nidIv);
        }
        col.addView(kycCard, UiHelper.marginBottom(act, 14));

        // 2. Editable Changeable Fields Section
        col.addView(UiHelper.sectionHeader(act, "Update Changeable Details"), UiHelper.marginBottom(act, 8));
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
        box.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));

        // Profile Photo Row
        LinearLayout avRow = new LinearLayout(act);
        avRow.setOrientation(LinearLayout.HORIZONTAL);
        avRow.setGravity(Gravity.CENTER_VERTICAL);
        ImageView profPrev = new ImageView(act);
        profPrev.setScaleType(ImageView.ScaleType.CENTER_CROP);
        profPrev.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_300, 12));
        LinearLayout.LayoutParams pLp = new LinearLayout.LayoutParams(UiHelper.dp(act, 72), UiHelper.dp(act, 54));
        pLp.rightMargin = UiHelper.dp(act, 12);
        profPrev.setLayoutParams(pLp);
        if (act.profileDraftAvatarDataUri != null && !act.profileDraftAvatarDataUri.isEmpty()) {
            Bitmap b = ImageLoader.decodeDataUriBitmap(act.profileDraftAvatarDataUri);
            if (b != null) profPrev.setImageBitmap(b);
        } else {
            ImageLoader.load(act.currentUser.avatarUrl, profPrev);
        }
        avRow.addView(profPrev);

        Button pickAvBtn = UiHelper.secondaryButton(act, "Change Profile Photo (1080×810)");
        pickAvBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        pickAvBtn.setOnClickListener(v -> act.pickProfileAvatarForEdit());
        avRow.addView(pickAvBtn);
        box.addView(avRow, UiHelper.marginBottom(act, 12));

        final boolean isBiz = act.currentUser.isBusinessAccount();
        EditText displayOrBizEt = UiHelper.makeInput(act, isBiz ? "Business / Shop Name *" : "Display Name *");
        displayOrBizEt.setText(isBiz ? act.currentUser.businessName : act.currentUser.name);

        EditText phoneEt = UiHelper.makeInput(act, "Phone Number *");
        phoneEt.setInputType(InputType.TYPE_CLASS_PHONE);
        phoneEt.setText(act.currentUser.phone);

        EditText waEt = UiHelper.makeInput(act, "WhatsApp Number");
        waEt.setInputType(InputType.TYPE_CLASS_PHONE);
        waEt.setText(act.currentUser.whatsapp);

        Spinner distSp = new Spinner(act);
        distSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, Models.UGANDA_DISTRICTS));
        UiHelper.styleSpinner(act, distSp);
        for (int i = 0; i < Models.UGANDA_DISTRICTS.length; i++) {
            if (Models.UGANDA_DISTRICTS[i].equalsIgnoreCase(act.currentUser.district)) {
                distSp.setSelection(i);
                break;
            }
        }

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        Button saveBtn = UiHelper.primaryButton(act, "Save Profile Changes");

        box.addView(UiHelper.labelText(act, isBiz ? "Business Name" : "Display Name"), UiHelper.marginBottom(act, 4));
        box.addView(displayOrBizEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Phone"), UiHelper.marginBottom(act, 4));
        box.addView(phoneEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "WhatsApp"), UiHelper.marginBottom(act, 4));
        box.addView(waEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "District"), UiHelper.marginBottom(act, 4));
        box.addView(distSp, UiHelper.marginBottom(act, 12));
        box.addView(fb, UiHelper.marginBottom(act, 10));
        box.addView(saveBtn, UiHelper.fullWidthParams());
        col.addView(box, UiHelper.fullWidthParams());

        saveBtn.setOnClickListener(v -> {
            String nm = displayOrBizEt.getText().toString().trim();
            String ph = JjumaPayClient.normalizeUgandaPhone(phoneEt.getText().toString());
            if (nm.isEmpty()) {
                UiHelper.showFeedback(act, fb, (isBiz ? "Business name" : "Display name") + " cannot be empty.", true);
                return;
            }
            if (ph.replaceAll("\\D", "").length() < 9) {
                UiHelper.showFeedback(act, fb, "Enter a valid Uganda phone number.", true);
                return;
            }

            if (isBiz) {
                act.currentUser.businessName = nm;
            } else {
                act.currentUser.name = nm;
            }
            act.currentUser.phone = ph;
            String waClean = JjumaPayClient.normalizeUgandaPhone(waEt.getText().toString());
            act.currentUser.whatsapp = waClean.isEmpty() ? ph : waClean;
            act.currentUser.district = (String) distSp.getSelectedItem();
            if (act.profileDraftAvatarDataUri != null && !act.profileDraftAvatarDataUri.isEmpty()) {
                act.currentUser.avatarUrl = act.profileDraftAvatarDataUri;
            }

            saveBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Uploading & saving changes...", false);
            new Thread(() -> {
                try {
                    Models.UserProfile updated = FirebaseRestClient.updateUserProfile(act, act.currentUser);
                    MAIN.post(() -> {
                        if (updated != null) {
                            act.currentUser = updated;
                        }
                        act.profileDraftAvatarDataUri = "";
                        saveBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, "Profile updated in-place successfully.", false);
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
    }
}
