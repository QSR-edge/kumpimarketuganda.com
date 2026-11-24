package ug.kumpimarket.app;

import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.List;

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

        LinearLayout infoCol = new LinearLayout(act);
        infoCol.setOrientation(LinearLayout.VERTICAL);
        infoCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView pName = new TextView(act);
        pName.setText(Models.nonEmpty(act.currentUser.name, "Kumpi User"));
        pName.setTextColor(Color.WHITE);
        pName.setTextSize(17);
        pName.setTypeface(null, Typeface.BOLD);
        infoCol.addView(pName);

        TextView pEmail = new TextView(act);
        pEmail.setText(Models.nonEmpty(act.currentUser.email, Models.nonEmpty(act.currentUser.phone, "")));
        pEmail.setTextColor(Color.parseColor("#94A3B8"));
        pEmail.setTextSize(12);
        infoCol.addView(pEmail);

        TextView pRole = new TextView(act);
        String uDist = Models.nonEmpty(act.currentUser.district, "Kampala Capital City");
        String uRole = Models.nonEmpty(act.currentUser.role, "buyer").toUpperCase();
        pRole.setText(uDist + " • " + (act.currentUser.isAdmin() ? "ADMIN" : uRole));
        pRole.setTextColor(Color.parseColor("#34D399"));
        pRole.setTextSize(11);
        infoCol.addView(pRole);
        profCard.addView(infoCol);

        Button signOutBtn = UiHelper.secondaryButton(act, "Sign Out");
        signOutBtn.setTextColor(Color.WHITE);
        signOutBtn.setBackground(UiHelper.outlinedBg(act, Color.TRANSPARENT, Color.parseColor("#475569"), 8));
        signOutBtn.setMinHeight(UiHelper.dp(act, 40));
        signOutBtn.setMinimumHeight(UiHelper.dp(act, 40));
        signOutBtn.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 8), UiHelper.dp(act, 14), UiHelper.dp(act, 8));
        signOutBtn.setOnClickListener(v -> {
            FirebaseRestClient.signOut(act);
            act.currentUser = null;
            act.userConversations.clear();
            act.renderCurrentTab();
        });
        profCard.addView(signOutBtn);
        col.addView(profCard, UiHelper.marginBottom(act, 14));

        // Sub-tab switcher: My Ads | Buyer Hub | Admin (if admin) | Profile
        HorizontalScrollView hsv = new HorizontalScrollView(act);
        hsv.setHorizontalScrollBarEnabled(false);
        LinearLayout subRow = new LinearLayout(act);
        subRow.setOrientation(LinearLayout.HORIZONTAL);

        List<String> labels = new ArrayList<>();
        List<Integer> ids = new ArrayList<>();
        labels.add("My Ads");
        ids.add(0);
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

        LinearLayout hdrRow = new LinearLayout(act);
        hdrRow.setOrientation(LinearLayout.HORIZONTAL);
        hdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView hdr = UiHelper.sectionHeader(act, "My Advertisements (" + myAds.size() + ")");
        hdr.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        hdrRow.addView(hdr);
        Button addBtn = UiHelper.secondaryButton(act, "+ Post New");
        addBtn.setMinHeight(UiHelper.dp(act, 40));
        addBtn.setMinimumHeight(UiHelper.dp(act, 40));
        addBtn.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 8), UiHelper.dp(act, 14), UiHelper.dp(act, 8));
        addBtn.setOnClickListener(v -> act.switchTab(2));
        hdrRow.addView(addBtn);
        col.addView(hdrRow, UiHelper.marginBottom(act, 12));

        if (myAds.isEmpty()) {
            col.addView(UiHelper.emptyCard(act, "No active listings yet",
                    "Post an ad with photos and Mobile Money and track its 30-day countdown here.",
                    "Post Ad Now", () -> act.switchTab(2)));
        } else {
            for (final Models.Advertisement ad : myAds) {
                col.addView(act.buildListingCard(ad, true), UiHelper.marginBottom(act, 10));
            }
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
        kpiStats.setText("Active Ads: " + activeCnt + "   •   Expired: " + expiredCnt
                + "\nWanted Requests: " + act.wantedRequests.size() + "   •   Reports: " + act.allReports.size()
                + "\nTracked Ad Fees: " + Models.formatUgx(revenue));
        kpiStats.setTextColor(Color.parseColor("#D1FAE5"));
        kpiStats.setTextSize(13);
        kpiStats.setPadding(0, UiHelper.dp(act, 4), 0, 0);
        kpi.addView(kpiStats);
        col.addView(kpi, UiHelper.marginBottom(act, 14));

        // Platform Settings & Promo Controls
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
                        Toast.makeText(act, e.getMessage(), Toast.LENGTH_LONG).show();
                    });
                }
            }).start();
        });

        // Moderation Reports Queue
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

        // All Listings Moderation List
        col.addView(UiHelper.sectionHeader(act, "Moderate Listings (" + act.allListings.size() + ")"), UiHelper.marginBottom(act, 8));
        int modLimit = Math.min(act.allListings.size(), 30);
        for (int i = 0; i < modLimit; i++) {
            col.addView(act.buildListingCard(act.allListings.get(i), true), UiHelper.marginBottom(act, 8));
        }
    }

    private static void buildProfileSection(final MainActivity act, LinearLayout col) {
        col.addView(UiHelper.sectionHeader(act, "Edit Profile Details"), UiHelper.marginBottom(act, 8));
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_200, 12));
        box.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14), UiHelper.dp(act, 14));

        EditText nameEt = UiHelper.makeInput(act, "Full Name *");
        nameEt.setText(act.currentUser.name);
        EditText phoneEt = UiHelper.makeInput(act, "Phone Number");
        phoneEt.setInputType(InputType.TYPE_CLASS_PHONE);
        phoneEt.setText(act.currentUser.phone);
        EditText waEt = UiHelper.makeInput(act, "WhatsApp Number");
        waEt.setInputType(InputType.TYPE_CLASS_PHONE);
        waEt.setText(act.currentUser.whatsapp);
        EditText bizEt = UiHelper.makeInput(act, "Business / Shop Name (Optional)");
        bizEt.setText(act.currentUser.businessName);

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
        Button saveBtn = UiHelper.primaryButton(act, "Save Profile");

        box.addView(UiHelper.labelText(act, "Full Name"), UiHelper.marginBottom(act, 4));
        box.addView(nameEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Phone"), UiHelper.marginBottom(act, 4));
        box.addView(phoneEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "WhatsApp"), UiHelper.marginBottom(act, 4));
        box.addView(waEt, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "District"), UiHelper.marginBottom(act, 4));
        box.addView(distSp, UiHelper.marginBottom(act, 10));
        box.addView(UiHelper.labelText(act, "Business Name"), UiHelper.marginBottom(act, 4));
        box.addView(bizEt, UiHelper.marginBottom(act, 12));
        box.addView(fb, UiHelper.marginBottom(act, 10));
        box.addView(saveBtn, UiHelper.fullWidthParams());
        col.addView(box, UiHelper.fullWidthParams());

        saveBtn.setOnClickListener(v -> {
            String nm = nameEt.getText().toString().trim();
            if (nm.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Full name cannot be empty.", true);
                return;
            }
            act.currentUser.name = nm;
            act.currentUser.phone = JjumaPayClient.normalizeUgandaPhone(phoneEt.getText().toString());
            act.currentUser.whatsapp = JjumaPayClient.normalizeUgandaPhone(waEt.getText().toString());
            act.currentUser.district = (String) distSp.getSelectedItem();
            act.currentUser.businessName = bizEt.getText().toString().trim();

            saveBtn.setEnabled(false);
            UiHelper.showFeedback(act, fb, "Saving profile...", false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.updateUserProfile(act, act.currentUser);
                    MAIN.post(() -> {
                        saveBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, "Profile updated successfully.", false);
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        saveBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, e.getMessage(), true);
                    });
                }
            }).start();
        });
    }
}
