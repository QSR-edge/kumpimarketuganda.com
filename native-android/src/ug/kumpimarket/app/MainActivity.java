package ug.kumpimarket.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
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
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class MainActivity extends Activity {

    private static final int REQ_PICK_IMAGES = 4011;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public int activeTab = 0; // 0=Home, 1=Browse, 2=PostAd, 3=Wanted, 4=Dashboard, 5=RecentAds
    public int dashboardSubTab = 0; // 0=MyAds, 1=BuyerHub, 2=Admin, 3=Profile
    private String recentTimeRange = "all"; // all | 24h | 7d | 30d

    public Models.UserProfile currentUser = null;
    public List<Models.Advertisement> allListings = new ArrayList<>();
    public List<Models.CategoryOption> categories = new ArrayList<>(Models.DEFAULT_CATEGORIES);
    public List<Models.WantedRequest> wantedRequests = new ArrayList<>();
    public List<Models.ListingReport> allReports = new ArrayList<>();
    public List<Models.Conversation> userConversations = new ArrayList<>();
    public Set<String> favoriteIds = new HashSet<>();
    public List<Models.SavedSearch> savedSearches = new ArrayList<>();
    public Models.PlatformSettings settings = new Models.PlatformSettings();

    private boolean isLoading = true;
    private String loadError = null;

    // Filters
    public String searchQuery = "";
    public String selectedCategoryId = "all";
    public String selectedDistrict = "All Districts";
    public String browseSort = "newest"; // newest | price_asc | price_desc
    private String wantedDistrictFilter = "All Districts";
    private String wantedCategoryFilter = "all";

    // Post Ad Form Persistent State (survives gallery picker roundtrip)
    private final List<String> postPickedImages = new ArrayList<>();
    private String draftTitle = "";
    private String draftPrice = "";
    private String draftPhone = "";
    private String draftDesc = "";
    private String draftMomo = "";
    private String pendingPaymentSlug = null;
    private String pendingPaymentRef = "";
    private String pendingPaymentCid = "";
    private boolean isAuthRegisterMode = false;

    private FrameLayout contentContainer;
    private Button topAuthBtn;
    private final LinearLayout[] navButtons = new LinearLayout[5];
    private final TextView[] navLabels = new TextView[5];
    private final ImageView[] navIcons = new ImageView[5];
    private final String[] navIconKinds = new String[]{"home", "browse", "plus", "wanted", "dashboard"};

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(UiHelper.BG_PAGE);
        root.setClipChildren(false);
        root.setClipToPadding(false);
        root.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        root.addView(buildTopBar());

        contentContainer = new FrameLayout(this);
        contentContainer.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(contentContainer);

        root.addView(buildBottomNav());

        // Paint native orange header, hero banner, and bottom nav on frame 1 (zero white screen)
        setContentView(root);
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        savedSearches = FirebaseRestClient.getSavedSearches(this);
        renderCurrentTab();

        refreshAllData(true);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PICK_IMAGES && resultCode == RESULT_OK && data != null) {
            final List<Uri> uris = new ArrayList<>();
            ClipData clip = data.getClipData();
            if (clip != null) {
                for (int i = 0; i < clip.getItemCount(); i++) {
                    uris.add(clip.getItemAt(i).getUri());
                }
            } else if (data.getData() != null) {
                uris.add(data.getData());
            }
            if (uris.isEmpty()) return;

            Toast.makeText(this, "Compressing selected photo(s)...", Toast.LENGTH_SHORT).show();
            new Thread(() -> {
                int added = 0;
                for (Uri uri : uris) {
                    if (postPickedImages.size() >= 4) break;
                    String encoded = ImageLoader.compressGalleryUriToDataUri(MainActivity.this, uri);
                    if (encoded != null) {
                        postPickedImages.add(encoded);
                        added++;
                    }
                }
                final int finalAdded = added;
                mainHandler.post(() -> {
                    if (finalAdded > 0) {
                        Toast.makeText(MainActivity.this, "Added " + finalAdded + " photo(s).", Toast.LENGTH_SHORT).show();
                    } else {
                        Toast.makeText(MainActivity.this, "Could not read selected image.", Toast.LENGTH_SHORT).show();
                    }
                    renderCurrentTab();
                });
            }).start();
        }
    }

    private View buildTopBar() {
        LinearLayout wrapper = new LinearLayout(this);
        wrapper.setOrientation(LinearLayout.VERTICAL);
        wrapper.setBackgroundColor(UiHelper.ORANGE);
        wrapper.setElevation(UiHelper.dp(this, 4));

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setBackgroundColor(UiHelper.ORANGE);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 9), UiHelper.dp(this, 12), UiHelper.dp(this, 9));

        // Left: White rounded square logo + "Kumpi Market"
        LinearLayout brandGroup = new LinearLayout(this);
        brandGroup.setOrientation(LinearLayout.HORIZONTAL);
        brandGroup.setGravity(Gravity.CENTER_VERTICAL);
        brandGroup.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        brandGroup.setOnClickListener(v -> {
            searchQuery = "";
            selectedCategoryId = "all";
            selectedDistrict = "All Districts";
            switchTab(0);
        });

        FrameLayout logoBox = new FrameLayout(this);
        logoBox.setBackground(UiHelper.roundedBg(this, Color.WHITE, 8));
        logoBox.setPadding(UiHelper.dp(this, 2), UiHelper.dp(this, 2), UiHelper.dp(this, 2), UiHelper.dp(this, 2));
        LinearLayout.LayoutParams logoBoxLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 34), UiHelper.dp(this, 34));
        logoBoxLp.rightMargin = UiHelper.dp(this, 9);
        logoBox.setLayoutParams(logoBoxLp);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.app_logo_square);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        logo.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        logoBox.addView(logo);
        brandGroup.addView(logoBox);

        TextView title = new TextView(this);
        title.setText("Kumpi Market");
        title.setTextColor(Color.WHITE);
        title.setTextSize(17);
        title.setTypeface(null, Typeface.BOLD);
        title.setSingleLine(true);
        brandGroup.addView(title);
        bar.addView(brandGroup);

        // Right: Log In / User button + Bordered Hamburger Menu button
        topAuthBtn = new Button(this);
        topAuthBtn.setAllCaps(false);
        topAuthBtn.setTextColor(Color.WHITE);
        topAuthBtn.setTextSize(13);
        topAuthBtn.setTypeface(null, Typeface.BOLD);
        topAuthBtn.setBackgroundColor(Color.TRANSPARENT);
        topAuthBtn.setPadding(UiHelper.dp(this, 8), UiHelper.dp(this, 4), UiHelper.dp(this, 10), UiHelper.dp(this, 4));
        topAuthBtn.setCompoundDrawablePadding(UiHelper.dp(this, 5));
        topAuthBtn.setMinHeight(0);
        topAuthBtn.setMinimumHeight(0);
        topAuthBtn.setOnClickListener(v -> switchTab(4));
        bar.addView(topAuthBtn);

        FrameLayout menuBtn = new FrameLayout(this);
        menuBtn.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#1AFFFFFF"), Color.parseColor("#66FFFFFF"), 8));
        LinearLayout.LayoutParams menuLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 36), UiHelper.dp(this, 36));
        menuLp.leftMargin = UiHelper.dp(this, 4);
        menuBtn.setLayoutParams(menuLp);
        ImageView menuIcon = new ImageView(this);
        menuIcon.setImageBitmap(UiHelper.drawVectorIcon(this, "menu", Color.WHITE, 20));
        FrameLayout.LayoutParams miLp = new FrameLayout.LayoutParams(UiHelper.dp(this, 20), UiHelper.dp(this, 20), Gravity.CENTER);
        menuIcon.setLayoutParams(miLp);
        menuBtn.addView(menuIcon);
        menuBtn.setOnClickListener(v -> showQuickMenuDialog());
        bar.addView(menuBtn);

        wrapper.addView(bar);

        View divider = new View(this);
        divider.setBackgroundColor(UiHelper.ORANGE_DARK);
        divider.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(this, 1)));
        wrapper.addView(divider);

        refreshHeaderUi();
        return wrapper;
    }

    private void refreshHeaderUi() {
        if (topAuthBtn == null) return;
        if (currentUser != null && !currentUser.name.isEmpty()) {
            String first = currentUser.name.trim().split("\\s+")[0];
            if (first.length() > 11) first = first.substring(0, 11);
            topAuthBtn.setText(first);
            topAuthBtn.setCompoundDrawables(null, null, null, null);
        } else {
            topAuthBtn.setText("Log In");
            android.graphics.drawable.BitmapDrawable d = new android.graphics.drawable.BitmapDrawable(
                    getResources(), UiHelper.drawVectorIcon(this, "login", Color.WHITE, 16));
            d.setBounds(0, 0, UiHelper.dp(this, 16), UiHelper.dp(this, 16));
            topAuthBtn.setCompoundDrawables(d, null, null, null);
        }
    }

    private void showQuickMenuDialog() {
        List<String> items = new ArrayList<>();
        items.add("Home Marketplace");
        items.add("Recent Ads");
        items.add("Browse All Listings");
        items.add("+ Post an Advertisement");
        items.add("Buyer Wanted Requests");
        items.add(currentUser == null ? "Sign In / Create Account" : "My Dashboard (" + currentUser.name + ")");
        items.add("Saved Ads & Alerts (" + favoriteIds.size() + ")");
        if (currentUser != null && currentUser.isAdmin()) {
            items.add("Platform Admin Console");
        }
        items.add("Listing Packages & Fees");
        items.add("Refresh Live Data");

        new AlertDialog.Builder(this)
                .setTitle("Kumpi Market Uganda")
                .setItems(items.toArray(new String[0]), (dialog, which) -> {
                    String choice = items.get(which);
                    if (choice.startsWith("Home")) switchTab(0);
                    else if (choice.startsWith("Recent Ads")) switchTab(5);
                    else if (choice.startsWith("Browse")) switchTab(1);
                    else if (choice.startsWith("+ Post")) switchTab(2);
                    else if (choice.startsWith("Buyer Wanted")) switchTab(3);
                    else if (choice.startsWith("Sign In") || choice.startsWith("My Dashboard")) {
                        dashboardSubTab = 0;
                        switchTab(4);
                    } else if (choice.startsWith("Saved Ads")) {
                        dashboardSubTab = 1;
                        switchTab(4);
                    } else if (choice.startsWith("Platform Admin")) {
                        dashboardSubTab = 2;
                        switchTab(4);
                    } else if (choice.startsWith("Listing Packages")) {
                        new AlertDialog.Builder(this)
                                .setTitle("Listing Packages & Validity")
                                .setMessage("• Standard Ad (" + settings.standardDurationDays + " Days): " + (settings.freePostingEnabled ? "FREE" : Models.formatUgx(settings.standardListingFeeUgx))
                                        + "\n• Urgent Deal (14 Days): " + Models.formatUgx(settings.urgentListingFeeUgx)
                                        + "\n• Boosted Rank (14 Days): " + Models.formatUgx(settings.boostedListingFeeUgx)
                                        + "\n• Featured Top Placement (30 Days): " + Models.formatUgx(settings.featuredListingFeeUgx)
                                        + "\n• Business Pro Pack (45 Days): " + Models.formatUgx(settings.businessListingFeeUgx)
                                        + "\n\nExpired ads have a 3-day renewal grace window (" + (settings.freeRenewalEnabled ? "FREE" : Models.formatUgx(settings.renewalFeeUgx)) + "). Zero commission on all sales.")
                                .setPositiveButton("OK", null)
                                .show();
                    } else if (choice.startsWith("Refresh")) {
                        refreshAllData();
                    }
                })
                .setNegativeButton("Close", null)
                .show();
    }

    private View buildBottomNav() {
        LinearLayout wrapper = new LinearLayout(this);
        wrapper.setOrientation(LinearLayout.VERTICAL);
        wrapper.setBackgroundColor(Color.WHITE);
        wrapper.setClipChildren(false);
        wrapper.setClipToPadding(false);
        wrapper.setElevation(UiHelper.dp(this, 10));

        View topBorder = new View(this);
        topBorder.setBackgroundColor(UiHelper.SLATE_300);
        topBorder.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(this, 1)));
        wrapper.addView(topBorder);

        LinearLayout nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setBackgroundColor(Color.WHITE);
        nav.setClipChildren(false);
        nav.setClipToPadding(false);
        nav.setGravity(Gravity.BOTTOM);
        nav.setPadding(UiHelper.dp(this, 4), UiHelper.dp(this, 4), UiHelper.dp(this, 4), UiHelper.dp(this, 6));

        String[] labels = new String[]{"Home", "Browse", "Post", "Wanted", "Dashboard"};

        for (int i = 0; i < 5; i++) {
            final int tabIndex = i;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER_HORIZONTAL | Gravity.BOTTOM);
            item.setClipChildren(false);
            item.setClipToPadding(false);
            item.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            item.setPadding(UiHelper.dp(this, 2), UiHelper.dp(this, 2), UiHelper.dp(this, 2), UiHelper.dp(this, 2));

            ImageView ico = new ImageView(this);
            if (i == 2) {
                // Raised circular emerald "+ Post" button matching screenshot
                FrameLayout circle = new FrameLayout(this);
                circle.setBackground(UiHelper.circleBg(this, UiHelper.EMERALD, Color.WHITE, 2));
                circle.setElevation(UiHelper.dp(this, 6));
                LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 44), UiHelper.dp(this, 44));
                cLp.topMargin = UiHelper.dp(this, -16);
                circle.setLayoutParams(cLp);

                ico.setImageBitmap(UiHelper.drawVectorIcon(this, "plus", Color.WHITE, 22));
                ico.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 22), UiHelper.dp(this, 22), Gravity.CENTER));
                circle.addView(ico);
                item.addView(circle);
            } else {
                LinearLayout.LayoutParams icoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 22), UiHelper.dp(this, 22));
                icoLp.bottomMargin = UiHelper.dp(this, 2);
                ico.setLayoutParams(icoLp);
                item.addView(ico);
            }

            TextView lbl = new TextView(this);
            lbl.setText(labels[i]);
            lbl.setTextSize(10.5f);
            lbl.setTypeface(null, Typeface.BOLD);
            lbl.setGravity(Gravity.CENTER);
            lbl.setSingleLine(true);
            if (i == 2) {
                lbl.setPadding(0, UiHelper.dp(this, 2), 0, 0);
            }
            item.addView(lbl);
            item.setOnClickListener(v -> switchTab(tabIndex));

            navButtons[i] = item;
            navIcons[i] = ico;
            navLabels[i] = lbl;
            nav.addView(item);
        }
        wrapper.addView(nav);
        updateNavHighlight();
        return wrapper;
    }

    private void updateNavHighlight() {
        for (int i = 0; i < 5; i++) {
            boolean sel = (i == activeTab);
            if (i == 2) {
                navIcons[i].setImageBitmap(UiHelper.drawVectorIcon(this, "plus", Color.WHITE, 22));
                navLabels[i].setTextColor(UiHelper.EMERALD_DARK);
            } else {
                int color = sel ? UiHelper.ORANGE : UiHelper.SLATE_900;
                navIcons[i].setImageBitmap(UiHelper.drawVectorIcon(this, navIconKinds[i], color, 21));
                navLabels[i].setTextColor(color);
            }
        }
    }

    public void switchTab(int idx) {
        activeTab = idx;
        updateNavHighlight();
        renderCurrentTab();
    }

    public void refreshAllData() {
        refreshAllData(false);
    }

    public void refreshAllData(final boolean isInitialLaunch) {
        boolean shouldRedrawLoading = !isInitialLaunch && allListings.isEmpty();
        if (allListings.isEmpty()) {
            isLoading = true;
        }
        loadError = null;
        if (shouldRedrawLoading) {
            renderCurrentTab();
        }
        new Thread(() -> {
            try {
                if (isInitialLaunch && allListings.isEmpty()) {
                    final List<Models.Advertisement> cached = FirebaseRestClient.loadCachedListings(MainActivity.this);
                    if (!cached.isEmpty()) {
                        mainHandler.post(() -> {
                            if (allListings.isEmpty()) {
                                allListings = cached;
                                isLoading = false;
                                renderCurrentTab();
                            }
                        });
                    }
                }

                // Fetch listings first so marketplace cards appear immediately without waiting for secondary endpoints
                List<Models.Advertisement> loadedAds = FirebaseRestClient.fetchListingsAndCache(MainActivity.this);
                Models.PlatformSettings loadedSettings = FirebaseRestClient.fetchPlatformSettings();
                List<Models.CategoryOption> loadedCats = FirebaseRestClient.fetchCategories();

                mainHandler.post(() -> {
                    allListings = loadedAds;
                    settings = loadedSettings;
                    categories = loadedCats;
                    isLoading = false;
                    renderCurrentTab();
                });

                boolean userChanged = false;
                if (currentUser == null && FirebaseRestClient.getSavedUid(MainActivity.this) != null) {
                    Models.UserProfile restored = FirebaseRestClient.restoreSavedSession(MainActivity.this);
                    if (restored != null) {
                        currentUser = restored;
                        userChanged = true;
                    }
                }
                final boolean didRestoreUser = userChanged;
                List<Models.WantedRequest> loadedWanted = FirebaseRestClient.fetchWantedRequests();
                List<Models.Conversation> loadedConvs = currentUser != null
                        ? FirebaseRestClient.fetchConversationsForUser(currentUser.id)
                        : new ArrayList<>();
                List<Models.ListingReport> loadedReports = (currentUser != null && currentUser.isAdmin())
                        ? FirebaseRestClient.fetchReports()
                        : new ArrayList<>();

                mainHandler.post(() -> {
                    wantedRequests = loadedWanted;
                    userConversations = loadedConvs;
                    allReports = loadedReports;
                    if (didRestoreUser || activeTab == 3 || activeTab == 4) {
                        renderCurrentTab();
                    } else {
                        refreshHeaderUi();
                    }
                });
            } catch (Exception e) {
                mainHandler.post(() -> {
                    isLoading = false;
                    if (allListings.isEmpty()) {
                        loadError = e.getMessage() != null ? e.getMessage() : "Unable to load marketplace data.";
                    }
                    renderCurrentTab();
                });
            }
        }).start();
    }

    private List<Models.Advertisement> getActiveAds() {
        List<Models.Advertisement> out = new ArrayList<>();
        for (Models.Advertisement ad : allListings) {
            if ("active".equals(ad.status) && !Models.isExpiredAd(ad)) {
                out.add(ad);
            }
        }
        return out;
    }

    public void renderCurrentTab() {
        try {
            refreshHeaderUi();
            contentContainer.removeAllViews();
            if (activeTab == 0) {
                contentContainer.addView(buildHomeView());
            } else if (activeTab == 1) {
                contentContainer.addView(buildBrowseView());
            } else if (activeTab == 2) {
                contentContainer.addView(buildPostAdView());
            } else if (activeTab == 3) {
                contentContainer.addView(buildWantedView());
            } else if (activeTab == 5) {
                contentContainer.addView(buildRecentAdsView());
            } else {
                contentContainer.addView(currentUser == null ? buildAuthView() : DashboardViews.buildDashboard(this));
            }
        } catch (Throwable err) {
            contentContainer.removeAllViews();
            LinearLayout fallback = new LinearLayout(this);
            fallback.setOrientation(LinearLayout.VERTICAL);
            fallback.setPadding(UiHelper.dp(this, 20), UiHelper.dp(this, 36), UiHelper.dp(this, 20), UiHelper.dp(this, 24));
            fallback.addView(UiHelper.errorBox(
                    this,
                    "Screen refresh needed. Tap Retry to reload marketplace.",
                    this::refreshAllData
            ));
            contentContainer.addView(fallback);
        }
    }

    public ScrollView makeScrollablePage(LinearLayout inner) {
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        inner.setOrientation(LinearLayout.VERTICAL);
        int pad = UiHelper.dp(this, 14);
        inner.setPadding(pad, pad, pad, UiHelper.dp(this, 24));
        sv.addView(inner);
        return sv;
    }

    // ==================== TAB 0: HOME (MATCHING SCREENSHOT) ====================

    private View buildHomeView() {
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);

        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(0, 0, 0, UiHelper.dp(this, 26));

        List<Models.Advertisement> activeAds = getActiveAds();

        // 1. Flush Full-Width Forest Emerald Hero Banner matching screenshot
        LinearLayout hero = new LinearLayout(this);
        hero.setOrientation(LinearLayout.VERTICAL);
        hero.setGravity(Gravity.CENTER_HORIZONTAL);
        hero.setBackground(UiHelper.heroGradientBg());
        hero.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 18));

        // Official Pill Badge
        LinearLayout pill = new LinearLayout(this);
        pill.setOrientation(LinearLayout.HORIZONTAL);
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#E6022C22"), Color.parseColor("#8834D399"), 18));
        pill.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 4), UiHelper.dp(this, 12), UiHelper.dp(this, 4));
        LinearLayout.LayoutParams pillLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pillLp.bottomMargin = UiHelper.dp(this, 10);
        pill.setLayoutParams(pillLp);

        ImageView miniLogo = new ImageView(this);
        miniLogo.setImageResource(R.drawable.app_logo_square);
        miniLogo.setBackground(UiHelper.roundedBg(this, Color.WHITE, 4));
        LinearLayout.LayoutParams mlLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 16), UiHelper.dp(this, 16));
        mlLp.rightMargin = UiHelper.dp(this, 6);
        miniLogo.setLayoutParams(mlLp);
        pill.addView(miniLogo);

        TextView pillTxt = new TextView(this);
        pillTxt.setText("Kumpi Market Uganda \u2022 Buy & Sell");
        pillTxt.setTextColor(Color.parseColor("#D1FAE5"));
        pillTxt.setTextSize(11);
        pillTxt.setTypeface(null, Typeface.BOLD);
        pill.addView(pillTxt);
        hero.addView(pill);

        // Hero Headline & Subtitle
        TextView hTitle = new TextView(this);
        hTitle.setText("Buy & Sell. Connect. Grow.");
        hTitle.setTextColor(Color.WHITE);
        hTitle.setTextSize(21);
        hTitle.setTypeface(null, Typeface.BOLD);
        hTitle.setGravity(Gravity.CENTER);
        hero.addView(hTitle);

        TextView hSub = new TextView(this);
        hSub.setText("Anyone can post \u2022 Connect directly with buyers & sellers across Uganda with zero commission.");
        hSub.setTextColor(Color.parseColor("#D1FAE5"));
        hSub.setTextSize(12.5f);
        hSub.setGravity(Gravity.CENTER);
        hSub.setPadding(UiHelper.dp(this, 6), UiHelper.dp(this, 5), UiHelper.dp(this, 6), UiHelper.dp(this, 14));
        hero.addView(hSub);

        // White Rounded Search Card
        LinearLayout searchCard = new LinearLayout(this);
        searchCard.setOrientation(LinearLayout.VERTICAL);
        searchCard.setBackground(UiHelper.roundedBg(this, Color.WHITE, 14));
        searchCard.setElevation(UiHelper.dp(this, 6));
        searchCard.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

        // Field 1: Search Input
        LinearLayout kwBox = new LinearLayout(this);
        kwBox.setOrientation(LinearLayout.HORIZONTAL);
        kwBox.setGravity(Gravity.CENTER_VERTICAL);
        kwBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#F8FAFC"), UiHelper.SLATE_300, 9));
        kwBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 2), UiHelper.dp(this, 10), UiHelper.dp(this, 2));

        ImageView sIco = new ImageView(this);
        sIco.setImageBitmap(UiHelper.drawVectorIcon(this, "search", UiHelper.EMERALD_DARK, 16));
        LinearLayout.LayoutParams sIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 16), UiHelper.dp(this, 16));
        sIcoLp.rightMargin = UiHelper.dp(this, 8);
        sIco.setLayoutParams(sIcoLp);
        kwBox.addView(sIco);

        EditText searchInput = new EditText(this);
        searchInput.setHint("Search items (e.g. Laptop, Cow, Plot)...");
        searchInput.setHintTextColor(Color.parseColor("#64748B"));
        searchInput.setTextColor(UiHelper.SLATE_900);
        searchInput.setTextSize(13.5f);
        searchInput.setBackgroundColor(Color.TRANSPARENT);
        searchInput.setPadding(0, UiHelper.dp(this, 8), 0, UiHelper.dp(this, 8));
        searchInput.setSingleLine(true);
        searchInput.setText(searchQuery);
        searchInput.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        kwBox.addView(searchInput);
        searchCard.addView(kwBox, UiHelper.marginBottom(this, 7));

        // Field 2: Category Spinner
        LinearLayout catBox = new LinearLayout(this);
        catBox.setOrientation(LinearLayout.HORIZONTAL);
        catBox.setGravity(Gravity.CENTER_VERTICAL);
        catBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#F8FAFC"), UiHelper.SLATE_300, 9));
        catBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 1), UiHelper.dp(this, 6), UiHelper.dp(this, 1));

        ImageView tagIco = new ImageView(this);
        tagIco.setImageBitmap(UiHelper.drawVectorIcon(this, "tag", UiHelper.EMERALD_DARK, 16));
        LinearLayout.LayoutParams tIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 16), UiHelper.dp(this, 16));
        tIcoLp.rightMargin = UiHelper.dp(this, 6);
        tagIco.setLayoutParams(tIcoLp);
        catBox.addView(tagIco);

        Spinner heroCatSp = new Spinner(this);
        heroCatSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, categories));
        int catSelIdx = 0;
        for (int i = 0; i < categories.size(); i++) {
            if (categories.get(i).id.equals(selectedCategoryId)) catSelIdx = i;
        }
        heroCatSp.setSelection(catSelIdx);
        heroCatSp.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 40), 1f));
        catBox.addView(heroCatSp);
        searchCard.addView(catBox, UiHelper.marginBottom(this, 7));

        // Field 3: District Spinner ("All Uganda" first)
        LinearLayout distBox = new LinearLayout(this);
        distBox.setOrientation(LinearLayout.HORIZONTAL);
        distBox.setGravity(Gravity.CENTER_VERTICAL);
        distBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#F8FAFC"), UiHelper.SLATE_300, 9));
        distBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 1), UiHelper.dp(this, 6), UiHelper.dp(this, 1));

        ImageView pinIco = new ImageView(this);
        pinIco.setImageBitmap(UiHelper.drawVectorIcon(this, "pin", UiHelper.EMERALD_DARK, 16));
        LinearLayout.LayoutParams pIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 16), UiHelper.dp(this, 16));
        pIcoLp.rightMargin = UiHelper.dp(this, 6);
        pinIco.setLayoutParams(pIcoLp);
        distBox.addView(pinIco);

        final List<String> heroDistOpts = new ArrayList<>();
        heroDistOpts.add("All Uganda");
        Collections.addAll(heroDistOpts, Models.UGANDA_DISTRICTS);
        Spinner heroDistSp = new Spinner(this);
        heroDistSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, heroDistOpts));
        int distSelIdx = "All Districts".equals(selectedDistrict) ? 0 : Math.max(0, heroDistOpts.indexOf(selectedDistrict));
        heroDistSp.setSelection(distSelIdx);
        heroDistSp.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 40), 1f));
        distBox.addView(heroDistSp);
        searchCard.addView(distBox, UiHelper.marginBottom(this, 8));

        // Field 4: Green Search Button
        Button goBtn = UiHelper.primaryButton(this, "Search   \u2192");
        goBtn.setTextSize(14.5f);
        goBtn.setBackground(UiHelper.roundedBg(this, UiHelper.EMERALD, 9));
        goBtn.setPadding(0, UiHelper.dp(this, 11), 0, UiHelper.dp(this, 11));
        goBtn.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        goBtn.setOnClickListener(v -> {
            searchQuery = searchInput.getText().toString();
            Models.CategoryOption pickedCat = (Models.CategoryOption) heroCatSp.getSelectedItem();
            selectedCategoryId = pickedCat != null ? pickedCat.id : "all";
            String pickedDist = (String) heroDistSp.getSelectedItem();
            selectedDistrict = (pickedDist == null || "All Uganda".equals(pickedDist)) ? "All Districts" : pickedDist;
            switchTab(1);
        });
        searchCard.addView(goBtn);
        hero.addView(searchCard, UiHelper.marginBottom(this, 12));

        // Quick Filter Chips matching screenshot (scroll-safe on narrow screens)
        HorizontalScrollView qHsv1 = new HorizontalScrollView(this);
        qHsv1.setHorizontalScrollBarEnabled(false);
        qHsv1.setFillViewport(true);
        LinearLayout quickRow1 = new LinearLayout(this);
        quickRow1.setOrientation(LinearLayout.HORIZONTAL);
        quickRow1.setGravity(Gravity.CENTER);
        TextView quickLbl = new TextView(this);
        quickLbl.setText("Quick:  ");
        quickLbl.setTextColor(Color.parseColor("#A7F3D0"));
        quickLbl.setTextSize(11);
        quickLbl.setTypeface(null, Typeface.BOLD);
        quickRow1.addView(quickLbl);

        quickRow1.addView(makeQuickChip("\uD83D\uDCCD Kampala: MacBook", false, () -> {
            searchQuery = "MacBook";
            selectedCategoryId = "cat_electronics";
            selectedDistrict = "Kampala Capital City";
            switchTab(1);
        }));
        quickRow1.addView(makeQuickChip("\uD83D\uDCCD Lira: Tractor", true, () -> {
            searchQuery = "Tractor";
            selectedCategoryId = "cat_vehicles";
            selectedDistrict = "Lira";
            switchTab(1);
        }));
        qHsv1.addView(quickRow1);
        hero.addView(qHsv1, UiHelper.marginBottom(this, 6));

        HorizontalScrollView qHsv2 = new HorizontalScrollView(this);
        qHsv2.setHorizontalScrollBarEnabled(false);
        qHsv2.setFillViewport(true);
        LinearLayout quickRow2 = new LinearLayout(this);
        quickRow2.setOrientation(LinearLayout.HORIZONTAL);
        quickRow2.setGravity(Gravity.CENTER);
        quickRow2.addView(makeQuickChip("\uD83D\uDCCD Lira: Sunflower", false, () -> {
            searchQuery = "Sunflower";
            selectedCategoryId = "cat_agriculture";
            selectedDistrict = "Lira";
            switchTab(1);
        }));
        quickRow2.addView(makeQuickChip("\uD83D\uDCCD Kampala: RAV4", false, () -> {
            searchQuery = "Toyota RAV4";
            selectedCategoryId = "cat_vehicles";
            selectedDistrict = "Kampala Capital City";
            switchTab(1);
        }));
        quickRow2.addView(makeQuickChip("Coffee", false, () -> {
            searchQuery = "Coffee";
            selectedCategoryId = "cat_agriculture";
            selectedDistrict = "All Districts";
            switchTab(1);
        }));
        qHsv2.addView(quickRow2);
        hero.addView(qHsv2);

        page.addView(hero);

        // 2. Content Body Below Hero
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        int bp = UiHelper.dp(this, 12);
        body.setPadding(bp, bp, bp, 0);

        if (loadError != null) {
            body.addView(UiHelper.errorBox(this, loadError, this::refreshAllData), UiHelper.marginBottom(this, 12));
        }

        if (isLoading) {
            body.addView(UiHelper.loadingSpinner(this, "Loading Uganda marketplace..."));
            page.addView(body);
            sv.addView(page);
            return sv;
        }

        if (activeAds.isEmpty()) {
            body.addView(UiHelper.emptyCard(this, "No active listings yet",
                    "Be the first seller to post a verified ad across Uganda.",
                    "Post First Ad", () -> switchTab(2)));
        } else {
            // Featured Products Card Container
            List<Models.Advertisement> featured = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (ad.isPromoted || "featured".equalsIgnoreCase(ad.packageId)) featured.add(ad);
            }
            if (!featured.isEmpty()) {
                LinearLayout featBox = new LinearLayout(this);
                featBox.setOrientation(LinearLayout.VERTICAL);
                featBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#FFFBEB"), Color.parseColor("#FCD34D"), 14));
                featBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

                LinearLayout fHdr = new LinearLayout(this);
                fHdr.setOrientation(LinearLayout.HORIZONTAL);
                fHdr.setGravity(Gravity.CENTER_VERTICAL);
                TextView fTitle = UiHelper.sectionHeader(this, "Featured Products (" + featured.size() + ")");
                fTitle.setTextColor(Color.parseColor("#451A03"));
                fTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                fHdr.addView(fTitle);

                Button fMore = UiHelper.smallPillButton(this, "Browse All \u2192", Color.WHITE, Color.parseColor("#78350F"));
                fMore.setOnClickListener(v -> switchTab(1));
                fHdr.addView(fMore);
                featBox.addView(fHdr, UiHelper.marginBottom(this, 8));

                addTwoColumnGrid(featBox, featured, 6);
                body.addView(featBox, UiHelper.marginBottom(this, 12));
            }

            // Nearest to You Emerald Card Container
            String myDist = (currentUser != null && !currentUser.district.isEmpty())
                    ? currentUser.district : "Kampala Capital City";
            List<Models.Advertisement> nearby = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (myDist.equalsIgnoreCase(ad.district)) nearby.add(ad);
            }
            if (!nearby.isEmpty()) {
                LinearLayout nearBox = new LinearLayout(this);
                nearBox.setOrientation(LinearLayout.VERTICAL);
                nearBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#ECFDF5"), Color.parseColor("#A7F3D0"), 14));
                nearBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

                LinearLayout nHdr = new LinearLayout(this);
                nHdr.setOrientation(LinearLayout.HORIZONTAL);
                nHdr.setGravity(Gravity.CENTER_VERTICAL);
                TextView nTitle = UiHelper.sectionHeader(this, "Nearest to You in " + myDist);
                nTitle.setTextColor(UiHelper.EMERALD_DEEP);
                nTitle.setTextSize(14);
                nTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                nHdr.addView(nTitle);

                Button nMore = UiHelper.smallPillButton(this, "View All \u2192", Color.WHITE, UiHelper.EMERALD_DARK);
                nMore.setOnClickListener(v -> {
                    selectedDistrict = myDist;
                    switchTab(1);
                });
                nHdr.addView(nMore);
                nearBox.addView(nHdr, UiHelper.marginBottom(this, 8));

                addTwoColumnGrid(nearBox, nearby, 6);
                body.addView(nearBox, UiHelper.marginBottom(this, 12));
            }

            // Dedicated Recent Ads Banner (moved off Home feed to its own screen matching Web)
            LinearLayout recentPromo = new LinearLayout(this);
            recentPromo.setOrientation(LinearLayout.HORIZONTAL);
            recentPromo.setGravity(Gravity.CENTER_VERTICAL);
            recentPromo.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 12));
            recentPromo.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 10), UiHelper.dp(this, 12), UiHelper.dp(this, 10));

            LinearLayout recInfo = new LinearLayout(this);
            recInfo.setOrientation(LinearLayout.VERTICAL);
            recInfo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            TextView rTitle = UiHelper.sectionHeader(this, "Recent Ads (" + activeAds.size() + ")");
            recInfo.addView(rTitle);
            TextView rSub = new TextView(this);
            rSub.setText("Browse newest listings posted across all districts");
            rSub.setTextColor(UiHelper.SLATE_600);
            rSub.setTextSize(11.5f);
            recInfo.addView(rSub);
            recentPromo.addView(recInfo);

            Button rOpenBtn = UiHelper.smallPillButton(this, "Open Recent Ads \u2192", UiHelper.ORANGE, Color.WHITE);
            rOpenBtn.setOnClickListener(v -> switchTab(5));
            recentPromo.addView(rOpenBtn);
            body.addView(recentPromo, UiHelper.marginBottom(this, 12));
        }

        // Browse Categories Chips
        body.addView(UiHelper.sectionHeader(this, "Browse Categories"), UiHelper.marginBottom(this, 6));
        body.addView(buildCategoryChipsRow(false), UiHelper.marginBottom(this, 12));

        // District Explorer Quick Row
        body.addView(UiHelper.sectionHeader(this, "Explore by District (137 Districts)"), UiHelper.marginBottom(this, 6));
        HorizontalScrollView dHsv = new HorizontalScrollView(this);
        dHsv.setHorizontalScrollBarEnabled(false);
        LinearLayout dRow = new LinearLayout(this);
        dRow.setOrientation(LinearLayout.HORIZONTAL);
        int dLim = Math.min(Models.UGANDA_DISTRICTS.length, 24);
        for (int i = 0; i < dLim; i++) {
            final String dist = Models.UGANDA_DISTRICTS[i];
            Button dBtn = UiHelper.smallPillButton(this, dist, Color.WHITE, UiHelper.SLATE_900);
            dBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 16));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(this, 6);
            dBtn.setLayoutParams(lp);
            dBtn.setOnClickListener(v -> {
                selectedDistrict = dist;
                switchTab(1);
            });
            dRow.addView(dBtn);
        }
        dHsv.addView(dRow);
        body.addView(dHsv, UiHelper.marginBottom(this, 10));

        page.addView(body);
        sv.addView(page);
        return sv;
    }

    private Button makeQuickChip(String text, boolean highlighted, Runnable onClick) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextSize(10.5f);
        b.setMinHeight(0);
        b.setMinimumHeight(0);
        b.setPadding(UiHelper.dp(this, 9), UiHelper.dp(this, 4), UiHelper.dp(this, 9), UiHelper.dp(this, 4));
        if (highlighted) {
            b.setTextColor(Color.parseColor("#A7F3D0"));
            b.setTypeface(null, Typeface.BOLD);
            b.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#4410B981"), Color.parseColor("#9934D399"), 6));
        } else {
            b.setTextColor(Color.WHITE);
            b.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#2BFFFFFF"), Color.parseColor("#47FFFFFF"), 6));
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.rightMargin = UiHelper.dp(this, 5);
        b.setLayoutParams(lp);
        b.setOnClickListener(v -> onClick.run());
        return b;
    }

    private void addTwoColumnGrid(LinearLayout parent, List<Models.Advertisement> ads, int maxCount) {
        int lim = Math.min(ads.size(), maxCount);
        for (int i = 0; i < lim; i += 2) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);

            View leftCard = buildGridListingCard(ads.get(i));
            LinearLayout.LayoutParams leftLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f);
            leftLp.rightMargin = UiHelper.dp(this, 4);
            leftCard.setLayoutParams(leftLp);
            row.addView(leftCard);

            if (i + 1 < lim) {
                View rightCard = buildGridListingCard(ads.get(i + 1));
                LinearLayout.LayoutParams rightLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f);
                rightLp.leftMargin = UiHelper.dp(this, 4);
                rightCard.setLayoutParams(rightLp);
                row.addView(rightCard);
            } else {
                View spacer = new View(this);
                LinearLayout.LayoutParams spLp = new LinearLayout.LayoutParams(0, 1, 1f);
                spLp.leftMargin = UiHelper.dp(this, 4);
                spacer.setLayoutParams(spLp);
                row.addView(spacer);
            }
            parent.addView(row, UiHelper.marginBottom(this, 8));
        }
    }

    private View buildGridListingCard(final Models.Advertisement ad) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        card.setElevation(UiHelper.dp(this, 1));

        FrameLayout imgWrap = new FrameLayout(this);
        ImageView thumb = new ImageView(this);
        thumb.setScaleType(ImageView.ScaleType.CENTER_CROP);
        thumb.setBackgroundColor(UiHelper.SLATE_100);
        thumb.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(this, 106)));
        ImageLoader.load(ad.images.isEmpty() ? null : ad.images.get(0), thumb);
        imgWrap.addView(thumb);

        if (ad.isPromoted) {
            String badgeName = (ad.packageId != null && !ad.packageId.isEmpty()) ? ad.packageId.toUpperCase() : "FEATURED";
            TextView badge = UiHelper.badgeTv(this, badgeName, Color.parseColor("#FBBF24"), Color.parseColor("#451A03"));
            badge.setTextSize(8.5f);
            FrameLayout.LayoutParams bLp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
            bLp.leftMargin = UiHelper.dp(this, 5);
            bLp.topMargin = UiHelper.dp(this, 5);
            imgWrap.addView(badge, bLp);
        }
        card.addView(imgWrap);

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setPadding(UiHelper.dp(this, 7), UiHelper.dp(this, 6), UiHelper.dp(this, 7), UiHelper.dp(this, 7));

        TextView distTv = new TextView(this);
        distTv.setText(ad.district);
        distTv.setTextColor(UiHelper.SLATE_600);
        distTv.setTextSize(9.5f);
        distTv.setSingleLine(true);
        distTv.setEllipsize(TextUtils.TruncateAt.END);
        info.addView(distTv);

        TextView tTv = new TextView(this);
        tTv.setText(ad.title);
        tTv.setTextColor(UiHelper.SLATE_900);
        tTv.setTextSize(12);
        tTv.setTypeface(null, Typeface.BOLD);
        tTv.setMaxLines(2);
        tTv.setEllipsize(TextUtils.TruncateAt.END);
        info.addView(tTv);

        TextView pTv = new TextView(this);
        pTv.setText(Models.formatUgx(ad.price));
        pTv.setTextColor(UiHelper.EMERALD_DARK);
        pTv.setTextSize(12.5f);
        pTv.setTypeface(null, Typeface.BOLD);
        pTv.setPadding(0, UiHelper.dp(this, 3), 0, 0);
        pTv.setSingleLine(true);
        pTv.setEllipsize(TextUtils.TruncateAt.END);
        info.addView(pTv);

        card.addView(info);
        card.setOnClickListener(v -> MarketplaceDialogs.showListingDetail(this, ad));
        return card;
    }

    // ==================== TAB 1: BROWSE ====================

    private View buildBrowseView() {
        LinearLayout col = new LinearLayout(this);
        List<Models.Advertisement> activeAds = getActiveAds();

        EditText searchBox = UiHelper.makeInput(this, "Search items, districts, categories...");
        searchBox.setText(searchQuery);
        col.addView(searchBox, UiHelper.marginBottom(this, 8));

        col.addView(buildCategoryChipsRow(true), UiHelper.marginBottom(this, 8));

        // District + Sort row
        LinearLayout filterRow = new LinearLayout(this);
        filterRow.setOrientation(LinearLayout.HORIZONTAL);
        filterRow.setGravity(Gravity.CENTER_VERTICAL);

        Spinner districtSpinner = new Spinner(this);
        final List<String> distOptions = new ArrayList<>();
        distOptions.add("All Districts");
        Collections.addAll(distOptions, Models.UGANDA_DISTRICTS);
        districtSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, distOptions));
        districtSpinner.setSelection(Math.max(0, distOptions.indexOf(selectedDistrict)));
        districtSpinner.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        districtSpinner.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 42), 1.3f));
        filterRow.addView(districtSpinner);

        Spinner sortSpinner = new Spinner(this);
        final String[] sortKeys = new String[]{"newest", "price_asc", "price_desc"};
        sortSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Newest", "Price: Low–High", "Price: High–Low"}));
        sortSpinner.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        int sIdx = "price_asc".equals(browseSort) ? 1 : ("price_desc".equals(browseSort) ? 2 : 0);
        sortSpinner.setSelection(sIdx);
        LinearLayout.LayoutParams spLp = new LinearLayout.LayoutParams(0, UiHelper.dp(this, 42), 1f);
        spLp.leftMargin = UiHelper.dp(this, 6);
        sortSpinner.setLayoutParams(spLp);
        filterRow.addView(sortSpinner);
        col.addView(filterRow, UiHelper.marginBottom(this, 8));

        LinearLayout metaRow = new LinearLayout(this);
        metaRow.setOrientation(LinearLayout.HORIZONTAL);
        metaRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView countLabel = new TextView(this);
        countLabel.setTextColor(UiHelper.SLATE_600);
        countLabel.setTextSize(13);
        countLabel.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        metaRow.addView(countLabel);

        Button saveAlertBtn = UiHelper.smallPillButton(this, "+ Save Alert", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        saveAlertBtn.setOnClickListener(v -> {
            FirebaseRestClient.addSavedSearch(MainActivity.this, searchQuery, selectedCategoryId, selectedDistrict);
            savedSearches = FirebaseRestClient.getSavedSearches(MainActivity.this);
            Toast.makeText(MainActivity.this, "Search alert saved to Buyer Hub.", Toast.LENGTH_SHORT).show();
        });
        metaRow.addView(saveAlertBtn);
        col.addView(metaRow, UiHelper.marginBottom(this, 10));

        LinearLayout resultsContainer = new LinearLayout(this);
        resultsContainer.setOrientation(LinearLayout.VERTICAL);
        col.addView(resultsContainer);

        Runnable applyFilter = () -> {
            resultsContainer.removeAllViews();
            String q = searchQuery.trim().toLowerCase();
            List<Models.Advertisement> matches = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                boolean matchQ = q.isEmpty()
                        || ad.title.toLowerCase().contains(q)
                        || ad.description.toLowerCase().contains(q)
                        || ad.categoryName.toLowerCase().contains(q)
                        || (ad.subcategory != null && ad.subcategory.toLowerCase().contains(q))
                        || ad.district.toLowerCase().contains(q);
                boolean matchCat = "all".equals(selectedCategoryId) || selectedCategoryId.equals(ad.categoryId);
                boolean matchDist = "All Districts".equals(selectedDistrict) || selectedDistrict.equalsIgnoreCase(ad.district);
                if (matchQ && matchCat && matchDist) {
                    matches.add(ad);
                }
            }

            if ("price_asc".equals(browseSort)) {
                Collections.sort(matches, (a, b) -> Long.compare(a.price, b.price));
            } else if ("price_desc".equals(browseSort)) {
                Collections.sort(matches, (a, b) -> Long.compare(b.price, a.price));
            }

            countLabel.setText(matches.size() + " matching ads");

            if (isLoading) {
                resultsContainer.addView(UiHelper.loadingSpinner(MainActivity.this, "Loading listings..."));
            } else if (matches.isEmpty()) {
                resultsContainer.addView(UiHelper.emptyCard(MainActivity.this, "No matching ads found",
                        "Try clearing your search or selecting All Districts.",
                        "Reset Filters", () -> {
                            searchQuery = "";
                            selectedCategoryId = "all";
                            selectedDistrict = "All Districts";
                            browseSort = "newest";
                            renderCurrentTab();
                        }));
            } else {
                for (Models.Advertisement ad : matches) {
                    resultsContainer.addView(buildListingCard(ad, false), UiHelper.marginBottom(MainActivity.this, 8));
                }
            }
        };

        searchBox.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                searchQuery = s.toString();
                applyFilter.run();
            }
            @Override public void afterTextChanged(Editable s) {}
        });

        districtSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String chosen = distOptions.get(pos);
                if (!chosen.equals(selectedDistrict)) {
                    selectedDistrict = chosen;
                    applyFilter.run();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        sortSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String k = sortKeys[pos];
                if (!k.equals(browseSort)) {
                    browseSort = k;
                    applyFilter.run();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        applyFilter.run();
        return makeScrollablePage(col);
    }

    // ==================== TAB 5: RECENT ADS ====================

    private View buildRecentAdsView() {
        LinearLayout col = new LinearLayout(this);
        List<Models.Advertisement> activeAds = getActiveAds();

        // Header Banner
        LinearLayout headerCard = new LinearLayout(this);
        headerCard.setOrientation(LinearLayout.HORIZONTAL);
        headerCard.setGravity(Gravity.CENTER_VERTICAL);
        headerCard.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 14));
        headerCard.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));

        LinearLayout hInfo = new LinearLayout(this);
        hInfo.setOrientation(LinearLayout.VERTICAL);
        hInfo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView hTitle = UiHelper.sectionHeader(this, "Recent Ads");
        hTitle.setTextSize(18);
        hInfo.addView(hTitle);
        TextView hSub = new TextView(this);
        hSub.setText("Newest listings across Uganda, ordered from most recent");
        hSub.setTextColor(UiHelper.SLATE_600);
        hSub.setTextSize(11.5f);
        hInfo.addView(hSub);
        headerCard.addView(hInfo);

        Button refreshBtn = UiHelper.smallPillButton(this, "Refresh", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        refreshBtn.setOnClickListener(v -> refreshAllData());
        headerCard.addView(refreshBtn);
        col.addView(headerCard, UiHelper.marginBottom(this, 10));

        // Time range filter chips
        HorizontalScrollView tHsv = new HorizontalScrollView(this);
        tHsv.setHorizontalScrollBarEnabled(false);
        LinearLayout tRow = new LinearLayout(this);
        tRow.setOrientation(LinearLayout.HORIZONTAL);
        final String[][] ranges = new String[][]{
                {"all", "All Recent"},
                {"24h", "Last 24 Hours"},
                {"7d", "This Week"},
                {"30d", "This Month"}
        };
        for (final String[] r : ranges) {
            boolean active = r[0].equals(recentTimeRange);
            Button b = UiHelper.smallPillButton(
                    this,
                    r[1],
                    active ? UiHelper.ORANGE : Color.WHITE,
                    active ? Color.WHITE : UiHelper.SLATE_900
            );
            if (!active) {
                b.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 16));
            }
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(this, 6);
            b.setLayoutParams(lp);
            b.setOnClickListener(v -> {
                recentTimeRange = r[0];
                renderCurrentTab();
            });
            tRow.addView(b);
        }
        tHsv.addView(tRow);
        col.addView(tHsv, UiHelper.marginBottom(this, 10));

        // Sort strictly newest-first by createdAt
        List<Models.Advertisement> sorted = new ArrayList<>(activeAds);
        Collections.sort(sorted, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));

        long now = System.currentTimeMillis();
        long cutoff = 0L;
        if ("24h".equals(recentTimeRange)) cutoff = now - 24L * 3600L * 1000L;
        else if ("7d".equals(recentTimeRange)) cutoff = now - 7L * 24L * 3600L * 1000L;
        else if ("30d".equals(recentTimeRange)) cutoff = now - 30L * 24L * 3600L * 1000L;

        List<Models.Advertisement> filtered = new ArrayList<>();
        for (Models.Advertisement ad : sorted) {
            if (cutoff > 0L && Models.parseIsoMillis(ad.createdAt) < cutoff) continue;
            filtered.add(ad);
        }

        if (isLoading && filtered.isEmpty()) {
            col.addView(UiHelper.loadingSpinner(this, "Loading recent ads..."));
        } else if (filtered.isEmpty()) {
            col.addView(UiHelper.emptyCard(
                    this,
                    "No recent ads in this timeframe",
                    "Switch back to All Recent or post a new listing.",
                    "Show All Recent",
                    () -> {
                        recentTimeRange = "all";
                        renderCurrentTab();
                    }
            ));
        } else {
            for (Models.Advertisement ad : filtered) {
                col.addView(buildListingCard(ad, false), UiHelper.marginBottom(this, 8));
            }
        }
        return makeScrollablePage(col);
    }

    // ==================== TAB 2: POST AD (WITH GALLERY PHOTOS & PACKAGES) ====================

    private View buildPostAdView() {
        LinearLayout col = new LinearLayout(this);

        TextView heading = UiHelper.sectionHeader(this, "Post a New Advertisement");
        heading.setTextSize(19);
        col.addView(heading, UiHelper.marginBottom(this, 4));

        TextView sub = new TextView(this);
        sub.setText("Add up to 4 real photos, pick your district & package, and publish via MTN MoMo or Airtel Money.");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12);
        col.addView(sub, UiHelper.marginBottom(this, 10));

        if (currentUser == null) {
            LinearLayout tip = new LinearLayout(this);
            tip.setOrientation(LinearLayout.HORIZONTAL);
            tip.setBackground(UiHelper.roundedBg(this, UiHelper.AMBER_BG, 10));
            tip.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));
            tip.setGravity(Gravity.CENTER_VERTICAL);
            TextView tipTxt = new TextView(this);
            tipTxt.setText("Sign in on Dashboard to manage your ads later.");
            tipTxt.setTextColor(UiHelper.AMBER);
            tipTxt.setTextSize(12);
            tipTxt.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            tip.addView(tipTxt);

            Button signBtn = UiHelper.secondaryButton(this, "Sign In");
            signBtn.setOnClickListener(v -> switchTab(4));
            tip.addView(signBtn);
            col.addView(tip, UiHelper.marginBottom(this, 10));
        }

        // Photo Picker Strip
        col.addView(UiHelper.sectionHeader(this, "Product Photos (" + postPickedImages.size() + "/4)"), UiHelper.marginBottom(this, 6));
        LinearLayout photoBox = new LinearLayout(this);
        photoBox.setOrientation(LinearLayout.VERTICAL);
        photoBox.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 12));
        photoBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

        if (!postPickedImages.isEmpty()) {
            HorizontalScrollView pHsv = new HorizontalScrollView(this);
            LinearLayout pRow = new LinearLayout(this);
            pRow.setOrientation(LinearLayout.HORIZONTAL);
            for (int i = 0; i < postPickedImages.size(); i++) {
                final int idx = i;
                LinearLayout cell = new LinearLayout(this);
                cell.setOrientation(LinearLayout.VERTICAL);
                cell.setGravity(Gravity.CENTER_HORIZONTAL);
                LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 82), ViewGroup.LayoutParams.WRAP_CONTENT);
                cLp.rightMargin = UiHelper.dp(this, 8);
                cell.setLayoutParams(cLp);

                ImageView iv = new ImageView(this);
                iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
                iv.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 78), UiHelper.dp(this, 78)));
                iv.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_100, 8));
                Bitmap bmp = ImageLoader.decodeDataUriBitmap(postPickedImages.get(idx));
                if (bmp != null) iv.setImageBitmap(bmp);
                cell.addView(iv);

                Button rmBtn = UiHelper.smallPillButton(this, "Remove", UiHelper.RED_BG, UiHelper.RED);
                LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                rLp.topMargin = UiHelper.dp(this, 4);
                rmBtn.setLayoutParams(rLp);
                rmBtn.setOnClickListener(v -> {
                    postPickedImages.remove(idx);
                    renderCurrentTab();
                });
                cell.addView(rmBtn);
                pRow.addView(cell);
            }
            pHsv.addView(pRow);
            photoBox.addView(pHsv, UiHelper.marginBottom(this, 8));
        }

        Button pickPhotoBtn = UiHelper.secondaryButton(this, "+ Choose Photos from Phone Gallery");
        photoBox.addView(pickPhotoBtn);
        col.addView(photoBox, UiHelper.marginBottom(this, 10));

        EditText titleInput = UiHelper.makeInput(this, "Item / Service Title *");
        titleInput.setText(draftTitle);
        EditText priceInput = UiHelper.makeInput(this, "Price (UGX) *");
        priceInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        priceInput.setText(draftPrice);

        // Price Type & Condition Spinners
        final String[] priceTypes = new String[]{"negotiable", "fixed", "contact_for_price"};
        Spinner priceTypeSp = new Spinner(this);
        priceTypeSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Negotiable", "Fixed Price", "Contact for Price"}));
        priceTypeSp.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));

        final String[] condKeys = new String[]{"used_good", "new", "used_like_new", "used_fair", "not_applicable"};
        Spinner condSp = new Spinner(this);
        condSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Used - Good", "Brand New", "Used - Like New", "Used - Fair", "N/A"}));
        condSp.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));

        // Category & Cascading Subcategory
        final List<Models.CategoryOption> postCats = new ArrayList<>();
        for (Models.CategoryOption c : categories) {
            if (!"all".equals(c.id)) postCats.add(c);
        }
        Spinner catSpinner = new Spinner(this);
        catSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, postCats));
        catSpinner.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));

        Spinner subCatSpinner = new Spinner(this);
        subCatSpinner.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        catSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                Models.CategoryOption sel = postCats.get(pos);
                List<String> subs = (sel.subcategories != null && !sel.subcategories.isEmpty())
                        ? sel.subcategories : Collections.singletonList("General");
                subCatSpinner.setAdapter(new ArrayAdapter<>(MainActivity.this, android.R.layout.simple_spinner_dropdown_item, subs));
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        // District Spinner
        Spinner distSpinner = new Spinner(this);
        distSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, Models.UGANDA_DISTRICTS));
        distSpinner.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        if (currentUser != null) {
            for (int i = 0; i < Models.UGANDA_DISTRICTS.length; i++) {
                if (Models.UGANDA_DISTRICTS[i].equalsIgnoreCase(currentUser.district)) {
                    distSpinner.setSelection(i);
                    break;
                }
            }
        }

        EditText phoneInput = UiHelper.makeInput(this, "Seller Contact / WhatsApp Phone (e.g. 0772123456) *");
        phoneInput.setInputType(InputType.TYPE_CLASS_PHONE);
        if (!draftPhone.isEmpty()) phoneInput.setText(draftPhone);
        else if (currentUser != null && !currentUser.phone.isEmpty()) phoneInput.setText(currentUser.phone);

        EditText descInput = UiHelper.makeInput(this, "Detailed Description *");
        descInput.setMinLines(3);
        descInput.setGravity(Gravity.TOP | Gravity.START);
        descInput.setText(draftDesc);

        // Packages Radio Group (All 5 Packages)
        final String[] pkgIds = new String[]{"standard", "urgent", "boosted", "featured", "business"};
        final int[] pkgDays = new int[]{settings.standardDurationDays, 14, 14, 30, 45};
        final long[] pkgFees = new long[]{
                settings.freePostingEnabled ? 0L : settings.standardListingFeeUgx,
                settings.freePostingEnabled ? 0L : settings.urgentListingFeeUgx,
                settings.freePostingEnabled ? 0L : settings.boostedListingFeeUgx,
                settings.freePostingEnabled ? 0L : settings.featuredListingFeeUgx,
                settings.freePostingEnabled ? 0L : settings.businessListingFeeUgx
        };
        String[] pkgNames = new String[]{"Standard Ad (30 Days)", "Urgent Deal Badge (14 Days)",
                "Boosted Rank (14 Days)", "Featured Top Placement (30 Days)", "Business Pro Pack (45 Days)"};

        RadioGroup pkgGroup = new RadioGroup(this);
        pkgGroup.setOrientation(LinearLayout.VERTICAL);
        final RadioButton[] pkgRbs = new RadioButton[5];
        for (int i = 0; i < 5; i++) {
            pkgRbs[i] = new RadioButton(this);
            pkgRbs[i].setId(View.generateViewId());
            pkgRbs[i].setText(pkgNames[i] + " — " + (pkgFees[i] == 0 ? "FREE" : Models.formatUgx(pkgFees[i])));
            pkgRbs[i].setTextSize(13);
            if (i == 0) pkgRbs[i].setChecked(true);
            pkgGroup.addView(pkgRbs[i]);
        }

        EditText momoInput = UiHelper.makeInput(this, "MTN MoMo or Airtel Money Number to Pay *");
        momoInput.setInputType(InputType.TYPE_CLASS_PHONE);
        if (!draftMomo.isEmpty()) momoInput.setText(draftMomo);
        else if (currentUser != null && !currentUser.phone.isEmpty()) momoInput.setText(currentUser.phone);
        if (settings.freePostingEnabled) momoInput.setVisibility(View.GONE);

        bindDraftSync(titleInput, s -> draftTitle = s);
        bindDraftSync(priceInput, s -> draftPrice = s);
        bindDraftSync(phoneInput, s -> draftPhone = s);
        bindDraftSync(descInput, s -> draftDesc = s);
        bindDraftSync(momoInput, s -> draftMomo = s);

        TextView feedbackTv = new TextView(this);
        feedbackTv.setVisibility(View.GONE);
        feedbackTv.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 10), UiHelper.dp(this, 12), UiHelper.dp(this, 10));
        feedbackTv.setTextSize(13);

        Button verifyManualBtn = UiHelper.secondaryButton(this, "I Entered My PIN — Verify Payment");
        verifyManualBtn.setVisibility(pendingPaymentSlug != null ? View.VISIBLE : View.GONE);

        Button submitBtn = UiHelper.primaryButton(this, settings.freePostingEnabled ? "Publish Ad Free" : "Pay & Publish Ad");

        pickPhotoBtn.setOnClickListener(v -> {
            draftTitle = titleInput.getText().toString();
            draftPrice = priceInput.getText().toString();
            draftPhone = phoneInput.getText().toString();
            draftDesc = descInput.getText().toString();
            draftMomo = momoInput.getText().toString();
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            startActivityForResult(Intent.createChooser(intent, "Select Product Photos (up to 4)"), REQ_PICK_IMAGES);
        });

        col.addView(titleInput, UiHelper.marginBottom(this, 8));
        col.addView(priceInput, UiHelper.marginBottom(this, 8));
        col.addView(priceTypeSp, UiHelper.marginBottom(this, 8));
        col.addView(condSp, UiHelper.marginBottom(this, 8));
        col.addView(UiHelper.sectionHeader(this, "Category, Subcategory & District"), UiHelper.marginBottom(this, 6));
        col.addView(catSpinner, UiHelper.marginBottom(this, 8));
        col.addView(subCatSpinner, UiHelper.marginBottom(this, 8));
        col.addView(distSpinner, UiHelper.marginBottom(this, 8));
        col.addView(phoneInput, UiHelper.marginBottom(this, 8));
        col.addView(descInput, UiHelper.marginBottom(this, 10));
        col.addView(UiHelper.sectionHeader(this, "Listing Package"), UiHelper.marginBottom(this, 4));
        col.addView(pkgGroup, UiHelper.marginBottom(this, 8));
        col.addView(momoInput, UiHelper.marginBottom(this, 8));
        col.addView(feedbackTv, UiHelper.marginBottom(this, 8));
        col.addView(verifyManualBtn, UiHelper.marginBottom(this, 8));
        col.addView(submitBtn, UiHelper.marginBottom(this, 16));

        verifyManualBtn.setOnClickListener(v -> {
            if (pendingPaymentSlug == null) return;
            verifyManualBtn.setEnabled(false);
            UiHelper.showFeedback(this, feedbackTv, "Checking Mobile Money confirmation...", false);
            int pkgIdx = 0;
            for (int i = 0; i < 5; i++) if (pkgRbs[i].isChecked()) pkgIdx = i;
            final String pId = pkgIds[pkgIdx];
            final long fee = pkgFees[pkgIdx];
            final int dur = pkgDays[pkgIdx];
            final Models.CategoryOption cat = (Models.CategoryOption) catSpinner.getSelectedItem();
            final String subCat = subCatSpinner.getSelectedItem() != null ? subCatSpinner.getSelectedItem().toString() : "General";
            final String dist = (String) distSpinner.getSelectedItem();
            final String pType = priceTypes[Math.max(0, priceTypeSp.getSelectedItemPosition())];
            final String cond = condKeys[Math.max(0, condSp.getSelectedItemPosition())];
            final long priceVal = parseLongSafe(priceInput.getText().toString());
            final String titleTxt = titleInput.getText().toString().trim();
            final String descTxt = descInput.getText().toString().trim();
            final String sPhone = phoneInput.getText().toString().trim();
            final String mPhone = momoInput.getText().toString().trim();
            final List<String> imgsSnapshot = new ArrayList<>(postPickedImages);

            new Thread(() -> {
                JjumaPayClient.StatusResult st = JjumaPayClient.checkPaymentStatus(pendingPaymentSlug, pendingPaymentRef, pendingPaymentCid);
                if (st.verified) {
                    try {
                        Models.Advertisement newAd = FirebaseRestClient.publishVerifiedListing(
                                currentUser, titleTxt, descTxt, priceVal, pType, cond,
                                cat, subCat, dist, sPhone, imgsSnapshot, pId, fee, dur, mPhone, false
                        );
                        mainHandler.post(() -> {
                            pendingPaymentSlug = null;
                            clearPostDrafts();
                            allListings.add(0, newAd);
                            switchTab(4);
                        });
                    } catch (Exception e) {
                        mainHandler.post(() -> {
                            verifyManualBtn.setEnabled(true);
                            UiHelper.showFeedback(MainActivity.this, feedbackTv, e.getMessage(), true);
                        });
                    }
                } else {
                    mainHandler.post(() -> {
                        verifyManualBtn.setEnabled(true);
                        UiHelper.showFeedback(MainActivity.this, feedbackTv,
                                st.message.isEmpty() ? "Still awaiting PIN confirmation." : st.message, false);
                    });
                }
            }).start();
        });

        submitBtn.setOnClickListener(v -> {
            final String titleTxt = titleInput.getText().toString().trim();
            final long priceVal = parseLongSafe(priceInput.getText().toString());
            final String sPhone = phoneInput.getText().toString().trim();
            final String descTxt = descInput.getText().toString().trim();
            final String mPhone = momoInput.getText().toString().trim();
            final Models.CategoryOption cat = (Models.CategoryOption) catSpinner.getSelectedItem();
            final String subCat = subCatSpinner.getSelectedItem() != null ? subCatSpinner.getSelectedItem().toString() : "General";
            final String dist = (String) distSpinner.getSelectedItem();
            final String pType = priceTypes[Math.max(0, priceTypeSp.getSelectedItemPosition())];
            final String cond = condKeys[Math.max(0, condSp.getSelectedItemPosition())];
            int pkgIdx = 0;
            for (int i = 0; i < 5; i++) if (pkgRbs[i].isChecked()) pkgIdx = i;
            final String pId = pkgIds[pkgIdx];
            final long fee = pkgFees[pkgIdx];
            final int dur = pkgDays[pkgIdx];
            final List<String> imgsSnapshot = new ArrayList<>(postPickedImages);

            if (titleTxt.isEmpty() || priceVal <= 0 || sPhone.isEmpty() || descTxt.isEmpty()) {
                UiHelper.showFeedback(this, feedbackTv, "Please fill in Title, Price, Contact Phone, and Description.", true);
                return;
            }
            if (fee > 0 && mPhone.replaceAll("\\D", "").length() < 9) {
                UiHelper.showFeedback(this, feedbackTv, "Enter a valid MTN MoMo or Airtel Money phone number.", true);
                return;
            }

            submitBtn.setEnabled(false);
            UiHelper.showFeedback(this, feedbackTv, fee == 0 ? "Publishing ad..." : "Starting Mobile Money checkout...", false);

            new Thread(() -> {
                try {
                    if (fee == 0) {
                        Models.Advertisement newAd = FirebaseRestClient.publishVerifiedListing(
                                currentUser, titleTxt, descTxt, priceVal, pType, cond,
                                cat, subCat, dist, sPhone, imgsSnapshot, pId, 0L, dur, sPhone, true
                        );
                        mainHandler.post(() -> {
                            clearPostDrafts();
                            allListings.add(0, newAd);
                            switchTab(4);
                        });
                        return;
                    }

                    String email = (currentUser != null && !currentUser.email.isEmpty()) ? currentUser.email : "seller@kumpimarketuganda.com";
                    String name = (currentUser != null && !currentUser.name.isEmpty()) ? currentUser.name : "Kumpi Seller";
                    JjumaPayClient.CreateResult created = JjumaPayClient.createSession(fee, name, mPhone, email, "Kumpi Market Ad: " + titleTxt);
                    if (!created.success || created.transactionId.isEmpty()) {
                        mainHandler.post(() -> {
                            submitBtn.setEnabled(true);
                            UiHelper.showFeedback(MainActivity.this, feedbackTv, created.error, true);
                        });
                        return;
                    }

                    JjumaPayClient.QuoteResult quote = JjumaPayClient.getQuote(created.transactionId, fee);
                    long totalToPay = quote.totalToPay > 0 ? quote.totalToPay : fee;

                    mainHandler.post(() -> UiHelper.showFeedback(MainActivity.this, feedbackTv,
                            "Sending PIN prompt to " + mPhone + " (" + Models.formatUgx(totalToPay) + ")...", false));

                    JjumaPayClient.PayResult payRes = JjumaPayClient.initiateMobileMoneyPrompt(
                            created.transactionId, name, mPhone, email, fee, totalToPay
                    );
                    if (!payRes.success) {
                        mainHandler.post(() -> {
                            submitBtn.setEnabled(true);
                            UiHelper.showFeedback(MainActivity.this, feedbackTv, payRes.error, true);
                        });
                        return;
                    }

                    boolean verified = payRes.verified;
                    if (!verified) {
                        pendingPaymentSlug = created.transactionId;
                        pendingPaymentRef = payRes.referenceCode;
                        pendingPaymentCid = payRes.clientRequestId;
                        mainHandler.post(() -> {
                            verifyManualBtn.setVisibility(View.VISIBLE);
                            UiHelper.showFeedback(MainActivity.this, feedbackTv,
                                    "Enter your Mobile Money PIN on your phone. Checking confirmation...", false);
                        });

                        for (int attempt = 0; attempt < 12; attempt++) {
                            Thread.sleep(3500L);
                            JjumaPayClient.StatusResult st = JjumaPayClient.checkPaymentStatus(pendingPaymentSlug, pendingPaymentRef, pendingPaymentCid);
                            if (st.verified) {
                                verified = true;
                                break;
                            }
                            if ("failed".equals(st.status) || "cancelled".equals(st.status) || "canceled".equals(st.status)
                                    || "rejected".equals(st.status) || "expired".equals(st.status)) {
                                final String failMsg = st.message.isEmpty() ? ("Payment was " + st.status) : st.message;
                                mainHandler.post(() -> {
                                    submitBtn.setEnabled(true);
                                    UiHelper.showFeedback(MainActivity.this, feedbackTv, failMsg, true);
                                });
                                return;
                            }
                        }
                    }

                    if (verified) {
                        Models.Advertisement newAd = FirebaseRestClient.publishVerifiedListing(
                                currentUser, titleTxt, descTxt, priceVal, pType, cond,
                                cat, subCat, dist, sPhone, imgsSnapshot, pId, fee, dur, mPhone, false
                        );
                        mainHandler.post(() -> {
                            pendingPaymentSlug = null;
                            clearPostDrafts();
                            allListings.add(0, newAd);
                            switchTab(4);
                        });
                    } else {
                        mainHandler.post(() -> {
                            submitBtn.setEnabled(true);
                            UiHelper.showFeedback(MainActivity.this, feedbackTv,
                                    "Still waiting for confirmation. Tap 'I Entered My PIN — Verify Payment' after approving.", false);
                        });
                    }
                } catch (Exception e) {
                    mainHandler.post(() -> {
                        submitBtn.setEnabled(true);
                        UiHelper.showFeedback(MainActivity.this, feedbackTv,
                                e.getMessage() != null ? e.getMessage() : "Error publishing listing.", true);
                    });
                }
            }).start();
        });

        return makeScrollablePage(col);
    }

    private void clearPostDrafts() {
        postPickedImages.clear();
        draftTitle = "";
        draftPrice = "";
        draftDesc = "";
    }

    // ==================== TAB 3: WANTED BUYER REQUESTS ====================

    private View buildWantedView() {
        LinearLayout col = new LinearLayout(this);

        LinearLayout hdrRow = new LinearLayout(this);
        hdrRow.setOrientation(LinearLayout.HORIZONTAL);
        hdrRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView hdr = UiHelper.sectionHeader(this, "Buyer Wanted Requests");
        hdr.setTextSize(18);
        hdr.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        hdrRow.addView(hdr);

        Button postReqBtn = UiHelper.primaryButton(this, "+ Post Request");
        postReqBtn.setOnClickListener(v -> MarketplaceDialogs.showPostWantedDialog(this));
        hdrRow.addView(postReqBtn);
        col.addView(hdrRow, UiHelper.marginBottom(this, 6));

        TextView sub = new TextView(this);
        sub.setText("Real Uganda buyers looking for products or services. Call or WhatsApp them directly with your offer.");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12);
        col.addView(sub, UiHelper.marginBottom(this, 10));

        // Filter spinners
        LinearLayout fRow = new LinearLayout(this);
        fRow.setOrientation(LinearLayout.HORIZONTAL);
        Spinner catSp = new Spinner(this);
        catSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, categories));
        catSp.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        int cPos = 0;
        for (int i = 0; i < categories.size(); i++) if (categories.get(i).id.equals(wantedCategoryFilter)) cPos = i;
        catSp.setSelection(cPos);
        catSp.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 42), 1f));
        fRow.addView(catSp);

        final List<String> distOpts = new ArrayList<>();
        distOpts.add("All Districts");
        Collections.addAll(distOpts, Models.UGANDA_DISTRICTS);
        Spinner distSp = new Spinner(this);
        distSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, distOpts));
        distSp.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        distSp.setSelection(Math.max(0, distOpts.indexOf(wantedDistrictFilter)));
        LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(0, UiHelper.dp(this, 42), 1f);
        dLp.leftMargin = UiHelper.dp(this, 8);
        distSp.setLayoutParams(dLp);
        fRow.addView(distSp);
        col.addView(fRow, UiHelper.marginBottom(this, 12));

        catSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String cid = categories.get(pos).id;
                if (!cid.equals(wantedCategoryFilter)) {
                    wantedCategoryFilter = cid;
                    renderCurrentTab();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        distSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String d = distOpts.get(pos);
                if (!d.equals(wantedDistrictFilter)) {
                    wantedDistrictFilter = d;
                    renderCurrentTab();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        List<Models.WantedRequest> filtered = new ArrayList<>();
        for (Models.WantedRequest wr : wantedRequests) {
            boolean matchCat = "all".equals(wantedCategoryFilter) || wantedCategoryFilter.equals(wr.categoryId);
            boolean matchDist = "All Districts".equals(wantedDistrictFilter) || wantedDistrictFilter.equalsIgnoreCase(wr.district);
            if (matchCat && matchDist) filtered.add(wr);
        }

        if (isLoading) {
            col.addView(UiHelper.loadingSpinner(this, "Loading buyer requests..."));
        } else if (filtered.isEmpty()) {
            col.addView(UiHelper.emptyCard(this, "No wanted requests match your filter",
                    "Post what you want to buy so sellers across Uganda can call you directly.",
                    "Post Wanted Request", () -> MarketplaceDialogs.showPostWantedDialog(this)));
        } else {
            for (final Models.WantedRequest wr : filtered) {
                col.addView(buildWantedCard(wr), UiHelper.marginBottom(this, 10));
            }
        }
        return makeScrollablePage(col);
    }

    private View buildWantedCard(final Models.WantedRequest wr) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_200, 14));
        card.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.addView(UiHelper.badgeTv(this, "fulfilled".equals(wr.status) ? "FULFILLED" : "ACTIVE LEAD",
                "fulfilled".equals(wr.status) ? UiHelper.SLATE_100 : UiHelper.EMERALD_LIGHT,
                "fulfilled".equals(wr.status) ? UiHelper.SLATE_600 : UiHelper.EMERALD_DARK));
        if (wr.budgetUgx > 0) {
            View sp = new View(this);
            sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 6), 1));
            top.addView(sp);
            top.addView(UiHelper.badgeTv(this, "Budget: " + Models.formatUgx(wr.budgetUgx), UiHelper.AMBER_BG, UiHelper.AMBER));
        }
        card.addView(top, UiHelper.marginBottom(this, 6));

        TextView t = new TextView(this);
        t.setText(wr.title);
        t.setTextColor(UiHelper.SLATE_900);
        t.setTextSize(15);
        t.setTypeface(null, Typeface.BOLD);
        card.addView(t);

        TextView desc = new TextView(this);
        desc.setText(wr.description);
        desc.setTextColor(UiHelper.SLATE_600);
        desc.setTextSize(13);
        desc.setPadding(0, UiHelper.dp(this, 4), 0, UiHelper.dp(this, 6));
        card.addView(desc);

        TextView meta = new TextView(this);
        meta.setText(wr.buyerName + " • " + wr.district + " • " + wr.categoryName);
        meta.setTextColor(UiHelper.SLATE_600);
        meta.setTextSize(11);
        card.addView(meta, UiHelper.marginBottom(this, 8));

        LinearLayout btns = new LinearLayout(this);
        btns.setOrientation(LinearLayout.HORIZONTAL);

        Button callBtn = UiHelper.smallPillButton(this, "Call Buyer", UiHelper.EMERALD, Color.WHITE);
        callBtn.setOnClickListener(v -> dialPhone(wr.buyerPhone));
        btns.addView(callBtn);

        Button waBtn = UiHelper.smallPillButton(this, "WhatsApp", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        LinearLayout.LayoutParams wLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wLp.leftMargin = UiHelper.dp(this, 6);
        waBtn.setLayoutParams(wLp);
        waBtn.setOnClickListener(v -> openWhatsApp(wr.buyerWhatsapp != null && !wr.buyerWhatsapp.isEmpty() ? wr.buyerWhatsapp : wr.buyerPhone,
                "Hello " + wr.buyerName + ", I saw your Wanted Request \"" + wr.title + "\" on Kumpi Market Uganda."));
        btns.addView(waBtn);

        boolean isOwner = currentUser != null && (currentUser.id.equals(wr.buyerId) || currentUser.isAdmin());
        if (isOwner) {
            Button delBtn = UiHelper.smallPillButton(this, "Delete", UiHelper.RED_BG, UiHelper.RED);
            LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dLp.leftMargin = UiHelper.dp(this, 6);
            delBtn.setLayoutParams(dLp);
            delBtn.setOnClickListener(v -> new Thread(() -> {
                try {
                    FirebaseRestClient.deleteWantedRequest(wr.id);
                    wantedRequests.remove(wr);
                    mainHandler.post(this::renderCurrentTab);
                } catch (Exception ignored) {}
            }).start());
            btns.addView(delBtn);
        }

        card.addView(btns);
        return card;
    }

    // ==================== AUTH VIEW ====================

    private View buildAuthView() {
        LinearLayout col = new LinearLayout(this);
        col.addView(UiHelper.sectionHeader(this, "Seller & Buyer Account"), UiHelper.marginBottom(this, 4));
        TextView sub = new TextView(this);
        sub.setText("Sign in once — your account stays logged in automatically.");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(13);
        col.addView(sub, UiHelper.marginBottom(this, 12));

        LinearLayout tabsRow = new LinearLayout(this);
        tabsRow.setOrientation(LinearLayout.HORIZONTAL);
        Button signInTab = isAuthRegisterMode ? UiHelper.secondaryButton(this, "Sign In") : UiHelper.primaryButton(this, "Sign In");
        Button regTab = isAuthRegisterMode ? UiHelper.primaryButton(this, "Create Account") : UiHelper.secondaryButton(this, "Create Account");
        signInTab.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams regLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        regLp.leftMargin = UiHelper.dp(this, 8);
        regTab.setLayoutParams(regLp);
        signInTab.setOnClickListener(v -> { isAuthRegisterMode = false; renderCurrentTab(); });
        regTab.setOnClickListener(v -> { isAuthRegisterMode = true; renderCurrentTab(); });
        tabsRow.addView(signInTab);
        tabsRow.addView(regTab);
        col.addView(tabsRow, UiHelper.marginBottom(this, 14));

        EditText nameInput = UiHelper.makeInput(this, "Full Name *");
        EditText phoneInput = UiHelper.makeInput(this, "Phone Number (e.g. 0772123456) *");
        phoneInput.setInputType(InputType.TYPE_CLASS_PHONE);
        Spinner distSpinner = new Spinner(this);
        distSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, Models.UGANDA_DISTRICTS));
        distSpinner.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));

        RadioGroup roleGroup = new RadioGroup(this);
        roleGroup.setOrientation(LinearLayout.HORIZONTAL);
        RadioButton rbSeller = new RadioButton(this);
        rbSeller.setId(View.generateViewId());
        rbSeller.setText("Seller");
        rbSeller.setChecked(true);
        RadioButton rbBuyer = new RadioButton(this);
        rbBuyer.setId(View.generateViewId());
        rbBuyer.setText("Buyer");
        roleGroup.addView(rbSeller);
        roleGroup.addView(rbBuyer);

        if (isAuthRegisterMode) {
            col.addView(nameInput, UiHelper.marginBottom(this, 10));
            col.addView(phoneInput, UiHelper.marginBottom(this, 10));
            col.addView(distSpinner, UiHelper.marginBottom(this, 10));
            col.addView(roleGroup, UiHelper.marginBottom(this, 10));
        }

        EditText emailInput = UiHelper.makeInput(this, "Email Address *");
        emailInput.setInputType(InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText passInput = UiHelper.makeInput(this, "Password *");
        passInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);

        TextView errTv = new TextView(this);
        errTv.setVisibility(View.GONE);
        errTv.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 10), UiHelper.dp(this, 12), UiHelper.dp(this, 10));

        Button submitBtn = UiHelper.primaryButton(this, isAuthRegisterMode ? "Create Account" : "Sign In");

        col.addView(emailInput, UiHelper.marginBottom(this, 10));
        col.addView(passInput, UiHelper.marginBottom(this, 12));
        col.addView(errTv, UiHelper.marginBottom(this, 10));
        col.addView(submitBtn, UiHelper.marginBottom(this, 10));

        if (!isAuthRegisterMode) {
            Button forgotBtn = UiHelper.secondaryButton(this, "Forgot Password?");
            forgotBtn.setOnClickListener(v -> MarketplaceDialogs.showForgotPasswordDialog(this, emailInput.getText().toString()));
            col.addView(forgotBtn);
        }

        submitBtn.setOnClickListener(v -> {
            String em = emailInput.getText().toString().trim();
            String pw = passInput.getText().toString();
            if (em.isEmpty() || pw.length() < 6) {
                UiHelper.showFeedback(this, errTv, "Enter a valid email and password (at least 6 characters).", true);
                return;
            }
            submitBtn.setEnabled(false);
            UiHelper.showFeedback(this, errTv, isAuthRegisterMode ? "Creating account..." : "Signing in...", false);

            final String nm = nameInput.getText().toString().trim();
            final String ph = phoneInput.getText().toString().trim();
            final String ds = (String) distSpinner.getSelectedItem();
            final String rl = rbSeller.isChecked() ? "seller" : "buyer";

            new Thread(() -> {
                try {
                    Models.UserProfile prof;
                    if (isAuthRegisterMode) {
                        if (nm.isEmpty()) throw new Exception("Full name is required.");
                        prof = FirebaseRestClient.register(MainActivity.this, nm, em, pw, ph, ds, rl);
                    } else {
                        prof = FirebaseRestClient.signIn(MainActivity.this, em, pw);
                    }
                    mainHandler.post(() -> {
                        currentUser = prof;
                        refreshAllData();
                    });
                } catch (Exception e) {
                    mainHandler.post(() -> {
                        submitBtn.setEnabled(true);
                        UiHelper.showFeedback(MainActivity.this, errTv,
                                e.getMessage() != null ? e.getMessage() : "Authentication failed.", true);
                    });
                }
            }).start();
        });

        return makeScrollablePage(col);
    }

    // ==================== SHARED CARDS & HELPERS ====================

    private View buildCategoryChipsRow(boolean switchToBrowse) {
        HorizontalScrollView hsv = new HorizontalScrollView(this);
        hsv.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);

        for (final Models.CategoryOption cat : categories) {
            boolean selected = cat.id.equals(selectedCategoryId);
            Button chip = new Button(this);
            chip.setText(cat.name);
            chip.setAllCaps(false);
            chip.setTextSize(12);
            chip.setMinHeight(0);
            chip.setMinimumHeight(0);
            chip.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 6), UiHelper.dp(this, 12), UiHelper.dp(this, 6));
            chip.setTextColor(selected ? UiHelper.EMERALD : UiHelper.SLATE_900);
            chip.setBackground(selected
                    ? UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, UiHelper.EMERALD, 18)
                    : UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 18));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(this, 8);
            chip.setLayoutParams(lp);
            chip.setOnClickListener(v -> {
                selectedCategoryId = cat.id;
                if (!switchToBrowse) switchTab(1);
                else renderCurrentTab();
            });
            row.addView(chip);
        }
        hsv.addView(row);
        return hsv;
    }

    public View buildListingCard(final Models.Advertisement ad, boolean dashboardMode) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_200, 14));
        card.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));
        card.setElevation(UiHelper.dp(this, 2));

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        ImageView thumb = new ImageView(this);
        thumb.setScaleType(ImageView.ScaleType.CENTER_CROP);
        thumb.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_100, 10));
        LinearLayout.LayoutParams thumbLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 82), UiHelper.dp(this, 82));
        thumbLp.rightMargin = UiHelper.dp(this, 12);
        thumb.setLayoutParams(thumbLp);
        ImageLoader.load(ad.images.isEmpty() ? null : ad.images.get(0), thumb);
        topRow.addView(thumb);

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        if (ad.isPromoted) {
            LinearLayout.LayoutParams fbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            fbLp.bottomMargin = UiHelper.dp(this, 3);
            String badgeName = (ad.packageId != null && !ad.packageId.isEmpty()) ? ad.packageId.toUpperCase() : "FEATURED";
            info.addView(UiHelper.badgeTv(this, badgeName, UiHelper.AMBER_BG, UiHelper.AMBER), fbLp);
        }

        TextView tTv = new TextView(this);
        tTv.setText(ad.title);
        tTv.setTextColor(UiHelper.SLATE_900);
        tTv.setTextSize(15);
        tTv.setTypeface(null, Typeface.BOLD);
        tTv.setMaxLines(2);
        tTv.setEllipsize(TextUtils.TruncateAt.END);
        info.addView(tTv);

        TextView pTv = new TextView(this);
        pTv.setText(Models.formatUgx(ad.price));
        pTv.setTextColor(UiHelper.EMERALD);
        pTv.setTextSize(15);
        pTv.setTypeface(null, Typeface.BOLD);
        pTv.setPadding(0, UiHelper.dp(this, 2), 0, UiHelper.dp(this, 2));
        info.addView(pTv);

        TextView metaTv = new TextView(this);
        metaTv.setText(ad.district + " • " + ad.categoryName);
        metaTv.setTextColor(UiHelper.SLATE_600);
        metaTv.setTextSize(12);
        metaTv.setMaxLines(1);
        metaTv.setEllipsize(TextUtils.TruncateAt.END);
        info.addView(metaTv);

        topRow.addView(info);

        if (!dashboardMode) {
            boolean fav = favoriteIds.contains(ad.id);
            Button favBtn = UiHelper.smallPillButton(this, fav ? "Saved" : "Save",
                    fav ? UiHelper.EMERALD_LIGHT : UiHelper.SLATE_100,
                    fav ? UiHelper.EMERALD_DARK : UiHelper.SLATE_600);
            favBtn.setOnClickListener(v -> {
                toggleFavorite(ad);
                renderCurrentTab();
            });
            topRow.addView(favBtn);
        }

        card.addView(topRow);

        if (dashboardMode) {
            boolean expired = Models.isExpiredAd(ad);
            int daysLeft = Models.computeDaysRemaining(ad.expiresAt);
            int graceHours = Models.computeGraceHoursRemaining(ad.expiresAt);

            TextView cycleTv = new TextView(this);
            cycleTv.setTextSize(11);
            cycleTv.setTypeface(null, Typeface.BOLD);
            cycleTv.setPadding(UiHelper.dp(this, 8), UiHelper.dp(this, 4), UiHelper.dp(this, 8), UiHelper.dp(this, 4));
            if (expired) {
                cycleTv.setText("Expired (" + graceHours + "h grace left) • Views: " + ad.viewsCount + " • Calls: " + ad.phoneClicksCount);
                cycleTv.setTextColor(UiHelper.RED);
                cycleTv.setBackground(UiHelper.roundedBg(this, UiHelper.RED_BG, 6));
            } else {
                cycleTv.setText(ad.status.toUpperCase() + " • " + daysLeft + " days left • Views: " + ad.viewsCount + " • Calls: " + ad.phoneClicksCount);
                cycleTv.setTextColor(UiHelper.EMERALD_DARK);
                cycleTv.setBackground(UiHelper.roundedBg(this, UiHelper.EMERALD_LIGHT, 6));
            }
            LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            cLp.topMargin = UiHelper.dp(this, 8);
            card.addView(cycleTv, cLp);

            LinearLayout dashBtns = new LinearLayout(this);
            dashBtns.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams dbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dbLp.topMargin = UiHelper.dp(this, 8);

            Button editBtn = UiHelper.smallPillButton(this, "Edit", UiHelper.SLATE_100, UiHelper.SLATE_900);
            editBtn.setOnClickListener(v -> MarketplaceDialogs.showEditListingDialog(this, ad));
            dashBtns.addView(editBtn);

            if (expired) {
                Button renBtn = UiHelper.smallPillButton(this,
                        settings.freeRenewalEnabled ? "Renew Free" : ("Renew (" + Models.formatUgx(settings.renewalFeeUgx) + ")"),
                        UiHelper.EMERALD, Color.WHITE);
                LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                rLp.leftMargin = UiHelper.dp(this, 6);
                renBtn.setLayoutParams(rLp);
                renBtn.setOnClickListener(v -> MarketplaceDialogs.showRenewalDialog(this, ad));
                dashBtns.addView(renBtn);
            }

            Button delBtn = UiHelper.smallPillButton(this, "Delete", UiHelper.RED_BG, UiHelper.RED);
            LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dLp.leftMargin = UiHelper.dp(this, 6);
            delBtn.setLayoutParams(dLp);
            delBtn.setOnClickListener(v -> confirmDeleteAd(ad));
            dashBtns.addView(delBtn);

            card.addView(dashBtns, dbLp);
        }

        card.setOnClickListener(v -> MarketplaceDialogs.showListingDetail(this, ad));
        return card;
    }

    public boolean toggleFavorite(Models.Advertisement ad) {
        boolean added = FirebaseRestClient.toggleFavorite(this, ad.id);
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        long nextFav = Math.max(0L, ad.favoritesCount + (added ? 1L : -1L));
        ad.favoritesCount = nextFav;
        FirebaseRestClient.incrementListingMetric(ad.id, "favoritesCount", nextFav);
        Toast.makeText(this, added ? "Saved to Favorites." : "Removed from Favorites.", Toast.LENGTH_SHORT).show();
        return added;
    }

    private void confirmDeleteAd(final Models.Advertisement ad) {
        new AlertDialog.Builder(this)
                .setTitle("Delete Advertisement")
                .setMessage("Permanently remove \"" + ad.title + "\" from Kumpi Market Uganda?")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Delete", (d, w) -> new Thread(() -> {
                    try {
                        FirebaseRestClient.deleteListing(ad.id);
                        allListings.remove(ad);
                        mainHandler.post(this::renderCurrentTab);
                    } catch (Exception ignored) {}
                }).start())
                .show();
    }

    public void dialPhone(String phone) {
        if (phone == null || phone.trim().isEmpty()) return;
        try {
            startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + phone.trim())));
        } catch (Exception ignored) {}
    }

    public void openWhatsApp(String phone, String message) {
        if (phone == null) return;
        String digits = phone.replaceAll("\\D", "");
        if (digits.startsWith("0")) digits = "256" + digits.substring(1);
        try {
            String url = "https://wa.me/" + digits + "?text=" + Uri.encode(message);
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception ignored) {}
    }

    public long parseLongSafe(String raw) {
        try {
            String cleaned = raw.replaceAll("[^0-9]", "");
            return cleaned.isEmpty() ? 0L : Long.parseLong(cleaned);
        } catch (Exception e) {
            return 0L;
        }
    }

    private interface DraftConsumer {
        void accept(String value);
    }

    private void bindDraftSync(EditText et, final DraftConsumer consumer) {
        et.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                consumer.accept(s.toString());
            }
            @Override public void afterTextChanged(Editable s) {}
        });
    }
}
