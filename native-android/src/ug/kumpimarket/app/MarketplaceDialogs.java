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
import android.widget.EditText;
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
                ? java.util.Collections.singletonList("https://www.kumpimarketuganda.com/pwa-512x512.png")
                : ad.images;
        for (int i = 0; i < imgs.size(); i++) {
            ImageView iv = new ImageView(act);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            iv.setBackground(UiHelper.roundedBg(act, UiHelper.SLATE_100, 12));
            int w = imgs.size() == 1 ? UiHelper.dp(act, 290) : UiHelper.dp(act, 230);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w, UiHelper.dp(act, 200));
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
            badgeRow.addView(UiHelper.badgeTv(act, ad.packageId.toUpperCase(), UiHelper.AMBER_BG, UiHelper.AMBER));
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

        TextView priceTv = new TextView(act);
        priceTv.setText(Models.formatUgx(ad.price));
        priceTv.setTextColor(UiHelper.EMERALD);
        priceTv.setTextSize(21);
        priceTv.setTypeface(null, Typeface.BOLD);
        body.addView(priceTv, UiHelper.marginBottom(act, 4));

        TextView titleTv = new TextView(act);
        titleTv.setText(ad.title);
        titleTv.setTextColor(UiHelper.SLATE_900);
        titleTv.setTextSize(17);
        titleTv.setTypeface(null, Typeface.BOLD);
        body.addView(titleTv, UiHelper.marginBottom(act, 6));

        TextView metaTv = new TextView(act);
        String subCat = (ad.subcategory != null && !ad.subcategory.isEmpty()) ? (" • " + ad.subcategory) : "";
        metaTv.setText("Location: " + ad.district + "\nCategory: " + ad.categoryName + subCat
                + "\nSeller: " + ad.sellerName + (ad.sellerVerified ? " (Verified)" : ""));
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
        descTv.setText(ad.description);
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
            act.dialPhone(ad.sellerPhone);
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
            String waNum = (ad.sellerWhatsapp != null && !ad.sellerWhatsapp.isEmpty()) ? ad.sellerWhatsapp : ad.sellerPhone;
            act.openWhatsApp(waNum, "Hello " + ad.sellerName + ", I saw your listing \"" + ad.title + "\" on Kumpi Market Uganda.");
        });
        actions.addView(waBtn);
        body.addView(actions, UiHelper.marginBottom(act, 8));

        // Second row: In-App Chat, Favorite, Report
        LinearLayout extraActions = new LinearLayout(act);
        extraActions.setOrientation(LinearLayout.HORIZONTAL);

        Button chatBtn = UiHelper.secondaryButton(act, "Chat In-App");
        chatBtn.setTextColor(UiHelper.BLUE);
        chatBtn.setBackground(UiHelper.outlinedBg(act, UiHelper.BLUE_BG, UiHelper.BLUE, 10));
        chatBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        boolean isFav = act.favoriteIds.contains(ad.id);
        Button favBtn = UiHelper.secondaryButton(act, isFav ? "Saved" : "Save");
        LinearLayout.LayoutParams favLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.8f);
        favLp.leftMargin = UiHelper.dp(act, 6);
        favBtn.setLayoutParams(favLp);

        Button reportBtn = UiHelper.secondaryButton(act, "Report");
        reportBtn.setTextColor(UiHelper.RED);
        LinearLayout.LayoutParams repLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.7f);
        repLp.leftMargin = UiHelper.dp(act, 6);
        reportBtn.setLayoutParams(repLp);

        extraActions.addView(chatBtn);
        extraActions.addView(favBtn);
        extraActions.addView(reportBtn);
        body.addView(extraActions);

        sv.addView(body);

        final AlertDialog dlg = new AlertDialog.Builder(act)
                .setView(sv)
                .setNegativeButton("Close", null)
                .create();

        chatBtn.setOnClickListener(v -> {
            if (act.currentUser == null) {
                dlg.dismiss();
                Toast.makeText(act, "Sign in on Dashboard to chat in-app with sellers.", Toast.LENGTH_LONG).show();
                act.switchTab(4);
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
                        Toast.makeText(act, e.getMessage(), Toast.LENGTH_SHORT).show();
                    });
                }
            }).start();
        });

        favBtn.setOnClickListener(v -> {
            boolean added = act.toggleFavorite(ad);
            favBtn.setText(added ? "Saved" : "Save");
        });

        reportBtn.setOnClickListener(v -> showReportDialog(act, ad));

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
        reasonSp.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 10));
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
                        UiHelper.showFeedback(act, fb, e.getMessage(), true);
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

        TextView head = UiHelper.sectionHeader(act, conv.listingTitle);
        root.addView(head);
        TextView sub = new TextView(act);
        sub.setText(Models.formatUgx(conv.listingPrice) + " • Buyer: " + conv.buyerName + " • Seller: " + conv.sellerName);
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
                    who.setText(m.senderName);
                    who.setTextColor(isMe ? Color.parseColor("#D1FAE5") : UiHelper.SLATE_600);
                    who.setTextSize(10);
                    who.setTypeface(null, Typeface.BOLD);
                    bubble.addView(who);

                    TextView txt = new TextView(act);
                    txt.setText(m.text);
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
                        Toast.makeText(act, e.getMessage(), Toast.LENGTH_SHORT).show();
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
        ScrollView sv = new ScrollView(act);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Edit Listing"), UiHelper.marginBottom(act, 10));

        EditText titleEt = UiHelper.makeInput(act, "Title *");
        titleEt.setText(ad.title);
        box.addView(titleEt, UiHelper.marginBottom(act, 8));

        EditText priceEt = UiHelper.makeInput(act, "Price (UGX) *");
        priceEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        priceEt.setText(String.valueOf(ad.price));
        box.addView(priceEt, UiHelper.marginBottom(act, 8));

        final String[] statuses = new String[]{"active", "paused", "sold"};
        Spinner statusSp = new Spinner(act);
        statusSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Active (Visible)", "Paused (Hidden)", "Sold"}));
        statusSp.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 10));
        int sIdx = "paused".equals(ad.status) ? 1 : ("sold".equals(ad.status) ? 2 : 0);
        statusSp.setSelection(sIdx);
        box.addView(statusSp, UiHelper.marginBottom(act, 8));

        EditText descEt = UiHelper.makeInput(act, "Description *");
        descEt.setMinLines(3);
        descEt.setText(ad.description);
        box.addView(descEt, UiHelper.marginBottom(act, 10));

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        box.addView(fb, UiHelper.marginBottom(act, 8));

        Button saveBtn = UiHelper.primaryButton(act, "Save Changes");
        box.addView(saveBtn);
        sv.addView(box);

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
                        UiHelper.showFeedback(act, fb, e.getMessage(), true);
                    });
                }
            }).start();
        });
        dlg.show();
    }

    public static void showRenewalDialog(final MainActivity act, final Models.Advertisement ad) {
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
                        UiHelper.showFeedback(act, fb, e.getMessage() != null ? e.getMessage() : "Renewal error.", true);
                    });
                }
            }).start();
        });

        dlg.show();
    }

    public static void showPostWantedDialog(final MainActivity act) {
        ScrollView sv = new ScrollView(act);
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(act, 18);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(act, "Post Buyer Wanted Request"), UiHelper.marginBottom(act, 4));
        TextView hint = new TextView(act);
        hint.setText("Tell verified Uganda sellers what you want to buy and your budget.");
        hint.setTextColor(UiHelper.SLATE_600);
        hint.setTextSize(12);
        box.addView(hint, UiHelper.marginBottom(act, 10));

        EditText titleEt = UiHelper.makeInput(act, "What are you looking for? *");
        EditText budgetEt = UiHelper.makeInput(act, "Estimated Budget in UGX (Optional)");
        budgetEt.setInputType(InputType.TYPE_CLASS_NUMBER);

        List<Models.CategoryOption> catOpts = new ArrayList<>();
        for (Models.CategoryOption c : act.categories) {
            if (!"all".equals(c.id)) catOpts.add(c);
        }
        Spinner catSp = new Spinner(act);
        catSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, catOpts));
        catSp.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 10));

        Spinner distSp = new Spinner(act);
        distSp.setAdapter(new ArrayAdapter<>(act, android.R.layout.simple_spinner_dropdown_item, Models.UGANDA_DISTRICTS));
        distSp.setBackground(UiHelper.outlinedBg(act, Color.WHITE, UiHelper.SLATE_300, 10));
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

        TextView fb = new TextView(act);
        fb.setVisibility(View.GONE);
        Button postBtn = UiHelper.primaryButton(act, "Publish Wanted Request");

        box.addView(titleEt, UiHelper.marginBottom(act, 8));
        box.addView(budgetEt, UiHelper.marginBottom(act, 8));
        box.addView(catSp, UiHelper.marginBottom(act, 8));
        box.addView(distSp, UiHelper.marginBottom(act, 8));
        box.addView(phoneEt, UiHelper.marginBottom(act, 8));
        box.addView(descEt, UiHelper.marginBottom(act, 10));
        box.addView(fb, UiHelper.marginBottom(act, 8));
        box.addView(postBtn);
        sv.addView(box);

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
                        UiHelper.showFeedback(act, fb, e.getMessage(), true);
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
        box.addView(fb, UiHelper.marginBottom(act, 8));

        Button sendBtn = UiHelper.primaryButton(act, "Send Reset Email");
        box.addView(sendBtn);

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
}
