package ug.kumpimarket.app;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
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
import java.util.List;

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

        // Multi-photo gallery
        HorizontalScrollView galleryHsv = new HorizontalScrollView(act);
        galleryHsv.setHorizontalScrollBarEnabled(false);
        LinearLayout galleryRow = new LinearLayout(act);
        galleryRow.setOrientation(LinearLayout.HORIZONTAL);
        List<String> imgs = (ad.images == null || ad.images.isEmpty())
                ? java.util.Collections.singletonList("")
                : ad.images;
        int screenW = act.getResources().getDisplayMetrics().widthPixels;
        int singleW = Math.min(UiHelper.dp(act, 300), Math.max(UiHelper.dp(act, 220), (int) (screenW * 0.72f)));
        int multiW = Math.min(UiHelper.dp(act, 240), Math.max(UiHelper.dp(act, 180), (int) (screenW * 0.58f)));
        for (int i = 0; i < imgs.size(); i++) {
            ImageView iv = new ImageView(act);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            iv.setBackground(UiHelper.roundedBg(act, UiHelper.SLATE_100, 12));
            int w = imgs.size() == 1 ? singleW : multiW;
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w, UiHelper.dp(act, 210));
            lp.rightMargin = UiHelper.dp(act, 8);
            iv.setLayoutParams(lp);
            ImageLoader.load(imgs.get(i), iv);
            galleryRow.addView(iv);
        }
        galleryHsv.addView(galleryRow);
        body.addView(galleryHsv, UiHelper.marginBottom(act, 12));

        // Price + Badges row
        LinearLayout badgeRow = new LinearLayout(act);
        badgeRow.setOrientation(LinearLayout.HORIZONTAL);
        if (ad.isPromoted) {
            String pkgBadge = Models.nonEmpty(ad.packageId, "featured").toUpperCase();
            badgeRow.addView(UiHelper.badgeTv(act, pkgBadge, UiHelper.AMBER_BG, UiHelper.AMBER));
            View sp = new View(act);
            sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 6), 1));
            badgeRow.addView(sp);
        }
        badgeRow.addView(UiHelper.badgeTv(act, Models.formatConditionLabel(ad.condition), UiHelper.SLATE_100, UiHelper.SLATE_900));
        View sp2 = new View(act);
        sp2.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(act, 6), 1));
        badgeRow.addView(sp2);
        badgeRow.addView(UiHelper.badgeTv(act, Models.formatPriceTypeLabel(ad.priceType), UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK));
        body.addView(badgeRow, UiHelper.marginBottom(act, 8));

        String titleStr = Models.nonEmpty(ad.title, "Marketplace Listing");
        String distStr = Models.nonEmpty(ad.district, "Uganda");
        String catStr = Models.nonEmpty(ad.categoryName, "Marketplace");
        String sellerStr = Models.nonEmpty(ad.sellerName, "Verified Seller");
        String descStr = Models.nonEmpty(ad.description, "Contact the seller directly for more details.");

        TextView priceTv = new TextView(act);
        priceTv.setText(Models.formatUgx(ad.price));
        priceTv.setTextColor(UiHelper.EMERALD);
        priceTv.setTextSize(21);
        priceTv.setTypeface(null, Typeface.BOLD);
        body.addView(priceTv, UiHelper.marginBottom(act, 4));

        TextView titleTv = new TextView(act);
        titleTv.setText(titleStr);
        titleTv.setTextColor(UiHelper.SLATE_900);
        titleTv.setTextSize(17);
        titleTv.setTypeface(null, Typeface.BOLD);
        body.addView(titleTv, UiHelper.marginBottom(act, 6));

        TextView metaTv = new TextView(act);
        String cleanSub = Models.nonEmpty(ad.subcategory, "");
        String subCat = !cleanSub.isEmpty() ? (" • " + cleanSub) : "";
        metaTv.setText("Location: " + distStr + "\nCategory: " + catStr + subCat
                + "\nSeller: " + sellerStr + (ad.sellerVerified ? " (Verified)" : ""));
        metaTv.setTextColor(UiHelper.SLATE_600);
        metaTv.setTextSize(13);
        body.addView(metaTv, UiHelper.marginBottom(act, 8));

        TextView metricsTv = new TextView(act);
        metricsTv.setText("Views: " + ad.viewsCount + "  •  Calls: " + ad.phoneClicksCount
                + "  •  WhatsApp: " + ad.whatsappClicksCount + "  •  Saves: " + ad.favoritesCount);
        metricsTv.setTextColor(UiHelper.SLATE_600);
        metricsTv.setTextSize(11);
        metricsTv.setBackground(UiHelper.roundedBg(act, UiHelper.SLATE_100, 8));
        metricsTv.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 6), UiHelper.dp(act, 10), UiHelper.dp(act, 6));
        body.addView(metricsTv, UiHelper.marginBottom(act, 10));

        TextView descTv = new TextView(act);
        descTv.setText(descStr);
        descTv.setTextColor(UiHelper.SLATE_900);
        descTv.setTextSize(14);
        body.addView(descTv, UiHelper.marginBottom(act, 14));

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
        waBtn.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_LIGHT, UiHelper.EMERALD, 10));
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
        chatBtn.setBackground(UiHelper.outlinedBg(act, UiHelper.BLUE_BG, UiHelper.BLUE, 10));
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

        boolean canDelete = act.canDeleteListing(ad);
        Button deleteBtn = null;
        if (canDelete) {
            deleteBtn = UiHelper.secondaryButton(act, act.currentUser != null && act.currentUser.isAdmin() ? "Admin: Delete Listing" : "Delete My Listing");
            deleteBtn.setTextColor(Color.WHITE);
            deleteBtn.setBackground(UiHelper.roundedBg(act, UiHelper.RED, 10));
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
                Toast.makeText(act, "Complete your one-time registration & National ID upload first.", Toast.LENGTH_LONG).show();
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
            chatBtn.setEnabled(false);
            chatBtn.setText("Opening...");
            new Thread(() -> {
                try {
                    Models.Conversation conv = FirebaseRestClient.startOrGetConversation(ad, act.currentUser);
                    MAIN.post(() -> {
                        dlg.dismiss();
                        showConversationDialog(act, conv);
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        chatBtn.setEnabled(true);
                        chatBtn.setText("Chat In-App");
                        Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                    });
                }
            }).start();
        });

        favBtn.setOnClickListener(v -> {
            boolean added = act.toggleFavorite(ad);
            favBtn.setText(added ? "Saved" : "Save");
        });

        shareBtn.setOnClickListener(v -> act.shareListing(ad));

        reportBtn.setOnClickListener(v -> showReportDialog(act, ad));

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

    public static void showConversationDialog(final MainActivity act, final Models.Conversation conv) {
        LinearLayout root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 14);
        root.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, Models.nonEmpty(conv.listingTitle, "Listing Inquiry"));
        root.addView(head);
        TextView sub = new TextView(act);
        sub.setText(Models.formatUgx(conv.listingPrice) + " • Buyer: " + Models.nonEmpty(conv.buyerName, "Buyer") + " • Seller: " + Models.nonEmpty(conv.sellerName, "Seller"));
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12);
        root.addView(sub, UiHelper.marginBottom(act, 10));

        ScrollView msgScroll = new ScrollView(act);
        LinearLayout.LayoutParams scLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(act, 250));
        scLp.bottomMargin = UiHelper.dp(act, 10);
        msgScroll.setLayoutParams(scLp);
        msgScroll.setBackground(UiHelper.outlinedBg(act, UiHelper.SLATE_100, UiHelper.SLATE_200, 10));

        LinearLayout msgList = new LinearLayout(act);
        msgList.setOrientation(LinearLayout.VERTICAL);
        msgList.setPadding(UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10), UiHelper.dp(act, 10));
        msgScroll.addView(msgList);
        root.addView(msgScroll);

        Runnable renderMessages = () -> {
            msgList.removeAllViews();
            if (conv.messages.isEmpty()) {
                TextView empty = new TextView(act);
                empty.setText("No messages yet. Say hello to start the negotiation!");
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

                    TextView who = new TextView(act);
                    who.setText(Models.nonEmpty(m.senderName, "User"));
                    who.setTextColor(isMe ? Color.parseColor("#D1FAE5") : UiHelper.SLATE_600);
                    who.setTextSize(10);
                    who.setTypeface(null, Typeface.BOLD);
                    bubble.addView(who);

                    TextView txt = new TextView(act);
                    txt.setText(Models.nonEmpty(m.text, ""));
                    txt.setTextColor(isMe ? Color.WHITE : UiHelper.SLATE_900);
                    txt.setTextSize(13);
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
            sendBtn.setEnabled(false);
            new Thread(() -> {
                try {
                    FirebaseRestClient.sendMessage(conv, act.currentUser, txt);
                    MAIN.post(() -> {
                        msgInput.setText("");
                        sendBtn.setEnabled(true);
                        renderMessages.run();
                        if (!act.userConversations.contains(conv)) {
                            act.userConversations.add(0, conv);
                        }
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        sendBtn.setEnabled(true);
                        Toast.makeText(act, FirebaseRestClient.formatNetworkError(e, null), Toast.LENGTH_LONG).show();
                    });
                }
            }).start();
        });

        new AlertDialog.Builder(act)
                .setView(root)
                .setNegativeButton("Close", null)
                .show();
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

        final long fee = act.settings.freeRenewalEnabled ? 0L : act.settings.renewalFeeUgx;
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
                    if (fee == 0) {
                        FirebaseRestClient.renewExpiredListing(ad, 0L, act.settings.standardDurationDays, mPhone, true);
                        MAIN.post(() -> {
                            dlg.dismiss();
                            act.renderCurrentTab();
                        });
                        return;
                    }
                    String email = act.currentUser != null ? act.currentUser.email : "seller@kumpimarketuganda.com";
                    String name = act.currentUser != null ? act.currentUser.name : ad.sellerName;
                    JjumaPayClient.CreateResult cr = JjumaPayClient.createSession(fee, name, mPhone, email, "Renew Ad: " + ad.title);
                    if (!cr.success) throw new Exception(cr.error);

                    JjumaPayClient.QuoteResult qt = JjumaPayClient.getQuote(cr.transactionId, fee);
                    long tot = qt.totalToPay > 0 ? qt.totalToPay : fee;
                    JjumaPayClient.PayResult pr = JjumaPayClient.initiateMobileMoneyPrompt(cr.transactionId, name, mPhone, email, fee, tot);
                    if (!pr.success) throw new Exception(pr.error);

                    boolean verified = pr.verified;
                    if (!verified) {
                        MAIN.post(() -> UiHelper.showFeedback(act, fb, "Approve Mobile Money PIN on your phone...", false));
                        for (int i = 0; i < 12; i++) {
                            Thread.sleep(3500L);
                            JjumaPayClient.StatusResult st = JjumaPayClient.checkPaymentStatus(cr.transactionId, pr.referenceCode, pr.clientRequestId);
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
                    FirebaseRestClient.renewExpiredListing(ad, fee, act.settings.standardDurationDays, mPhone, false);
                    MAIN.post(() -> {
                        dlg.dismiss();
                        act.renderCurrentTab();
                    });
                } catch (Exception e) {
                    MAIN.post(() -> {
                        payBtn.setEnabled(true);
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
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
            Toast.makeText(act, "Complete your one-time registration & National ID upload first.", Toast.LENGTH_LONG).show();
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
                        UiHelper.showFeedback(act, fb, FirebaseRestClient.formatNetworkError(e, null), true);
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
        EditText emailEt = UiHelper.makeInput(act, "Account Email Address");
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
            if (em.isEmpty()) {
                UiHelper.showFeedback(act, fb, "Enter your email address.", true);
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
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 16);
        box.setPadding(p, p, p, p);

        TextView head = UiHelper.sectionHeader(act, "Advertisement Visibility & Packages");
        head.setTextSize(17);
        box.addView(head);
        TextView sub = new TextView(act);
        sub.setText("All 6 Dynamic Packages (UGX) • MTN MoMo & Airtel Money • 0% Commission");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12);
        box.addView(sub, UiHelper.marginBottom(act, 12));

        boolean freePost = act.settings.freePostingEnabled;
        boolean freeRenew = act.settings.freeRenewalEnabled;
        if (freePost) {
            TextView banner = new TextView(act);
            banner.setText("Free Ad Posting is currently ACTIVE! Publish any new ad for FREE (UGX 0).");
            banner.setTextColor(UiHelper.EMERALD_DEEP);
            banner.setTextSize(12);
            banner.setTypeface(null, Typeface.BOLD);
            banner.setBackground(UiHelper.outlinedBg(act, UiHelper.EMERALD_LIGHT, UiHelper.EMERALD, 10));
            banner.setPadding(UiHelper.dp(act, 12), UiHelper.dp(act, 10), UiHelper.dp(act, 12), UiHelper.dp(act, 10));
            box.addView(banner, UiHelper.marginBottom(act, 10));
        }

        final String[] ids = new String[]{"standard", "featured", "boosted", "urgent", "business", "renew"};
        final String[] names = new String[]{
                "Standard Ad", "Featured Ad", "Boosted Ad", "Urgent Ad", "Business Pro Pack", "Ad Re-subscription"
        };
        final String[] badges = new String[]{
                "Starter", "Most Popular", "Fast Discovery", "Urgent Deal", "Business Pro", "Reactivate"
        };
        final String[] taglines = new String[]{
                "30 days public search visibility & direct buyer contact",
                "Priority homepage spotlight & top category placement",
                "Accelerated search discovery & similar listing boost",
                "Prominent Urgent badge for fast cash deals",
                "45 days prolonged visibility & verified business showcase",
                "Make your expired ad visible again for 30 days"
        };
        final int[] days = new int[]{
                act.settings.standardDurationDays, 30, 14, 14, 45, act.settings.standardDurationDays
        };
        final long[] fees = new long[]{
                act.settings.standardListingFeeUgx,
                act.settings.featuredListingFeeUgx,
                act.settings.boostedListingFeeUgx,
                act.settings.urgentListingFeeUgx,
                act.settings.businessListingFeeUgx,
                act.settings.renewalFeeUgx
        };
        final int[] bgColors = new int[]{
                Color.WHITE,
                Color.parseColor("#FFFBEB"),
                Color.parseColor("#EEF2FF"),
                Color.parseColor("#FFF1F2"),
                Color.parseColor("#ECFDF5"),
                Color.parseColor("#F0FDFA")
        };
        final int[] strokeColors = new int[]{
                UiHelper.SLATE_300,
                Color.parseColor("#FBBF24"),
                Color.parseColor("#818CF8"),
                Color.parseColor("#FB7185"),
                UiHelper.EMERALD,
                Color.parseColor("#14B8A6")
        };
        final int[] btnColors = new int[]{
                UiHelper.SLATE_900,
                Color.parseColor("#F59E0B"),
                Color.parseColor("#4F46E5"),
                Color.parseColor("#E11D48"),
                UiHelper.EMERALD_DARK,
                Color.parseColor("#0F766E")
        };

        final AlertDialog[] holder = new AlertDialog[1];

        for (int i = 0; i < ids.length; i++) {
            final int idx = i;
            boolean isRenew = "renew".equals(ids[i]);
            boolean isZero = (!isRenew && freePost) || (isRenew && freeRenew);

            LinearLayout card = new LinearLayout(act);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setBackground(UiHelper.outlinedBg(act, bgColors[i], strokeColors[i], 12));
            card.setPadding(UiHelper.dp(act, 14), UiHelper.dp(act, 12), UiHelper.dp(act, 14), UiHelper.dp(act, 12));

            LinearLayout top = new LinearLayout(act);
            top.setOrientation(LinearLayout.HORIZONTAL);
            top.setGravity(Gravity.CENTER_VERTICAL);
            TextView nm = new TextView(act);
            nm.setText(names[i]);
            nm.setTextColor(UiHelper.SLATE_900);
            nm.setTextSize(14.5f);
            nm.setTypeface(null, Typeface.BOLD);
            nm.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            top.addView(nm);
            top.addView(UiHelper.badgeTv(act, badges[i].toUpperCase(), btnColors[i], Color.WHITE));
            card.addView(top);

            TextView tl = new TextView(act);
            tl.setText(taglines[i]);
            tl.setTextColor(UiHelper.SLATE_600);
            tl.setTextSize(12);
            tl.setPadding(0, UiHelper.dp(act, 4), 0, UiHelper.dp(act, 6));
            card.addView(tl);

            TextView priceTv = new TextView(act);
            priceTv.setText((isZero ? "FREE (UGX 0)" : Models.formatUgx(fees[i])) + " • " + days[i] + " Days • 0% Comm.");
            priceTv.setTextColor(UiHelper.EMERALD_DARK);
            priceTv.setTextSize(13);
            priceTv.setTypeface(null, Typeface.BOLD);
            card.addView(priceTv, UiHelper.marginBottom(act, 8));

            Button chooseBtn = UiHelper.primaryButton(act,
                    isRenew ? "Renew Expired Ad" : ("Choose " + names[i]));
            chooseBtn.setBackground(UiHelper.roundedBg(act, btnColors[i], 10));
            chooseBtn.setTextSize(13f);
            chooseBtn.setMinHeight(UiHelper.dp(act, 42));
            chooseBtn.setMinimumHeight(UiHelper.dp(act, 42));
            chooseBtn.setOnClickListener(v -> {
                if (holder[0] != null) holder[0].dismiss();
                if (isRenew) {
                    act.dashboardSubTab = 0;
                    act.switchTab(4);
                } else {
                    act.selectedPackageForPost = ids[idx];
                    act.switchTab(2);
                }
            });
            card.addView(chooseBtn, UiHelper.fullWidthParams());
            box.addView(card, UiHelper.marginBottom(act, 10));
        }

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
        box.addView(mailRow, UiHelper.marginBottom(act, 12));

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
                    Models.Advertisement supportPseudoAd = new Models.Advertisement();
                    supportPseudoAd.id = "support-inquiry";
                    supportPseudoAd.title = subjEt.getText().toString().trim().isEmpty()
                            ? "Support Desk Inquiry"
                            : subjEt.getText().toString().trim();
                    Models.UserProfile sender = act.currentUser != null ? act.currentUser : new Models.UserProfile();
                    if (act.currentUser == null) {
                        sender.id = "support-guest";
                        sender.name = cnt;
                    }
                    FirebaseRestClient.createReport(supportPseudoAd, sender, "support_inquiry",
                            "From: " + cnt + "\n" + msg);
                } catch (Exception ignored) {}
                MAIN.post(() -> {
                    dlg.dismiss();
                    Toast.makeText(act, "Message received by Official Support (" + SUPPORT_EMAIL + ").", Toast.LENGTH_LONG).show();
                });
            }).start();
        });
        dlg.show();
    }
}
