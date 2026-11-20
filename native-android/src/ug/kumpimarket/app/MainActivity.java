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

    public int activeTab = 0; // 0=Home, 1=Browse, 2=PostAd, 3=Wanted, 4=Dashboard
    public int dashboardSubTab = 0; // 0=MyAds, 1=BuyerHub, 2=Admin, 3=Profile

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
    private final LinearLayout[] navButtons = new LinearLayout[5];
    private final TextView[] navLabels = new TextView[5];
    private final TextView[] navIcons = new TextView[5];

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        savedSearches = FirebaseRestClient.getSavedSearches(this);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(UiHelper.BG_PAGE);
        root.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        root.addView(buildTopBar());

        contentContainer = new FrameLayout(this);
        contentContainer.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(contentContainer);

        root.addView(buildBottomNav());

        setContentView(root);
        renderCurrentTab();
        refreshAllData();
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
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setBackgroundColor(UiHelper.SLATE_900);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 11), UiHelper.dp(this, 12), UiHelper.dp(this, 11));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher_round);
        LinearLayout.LayoutParams logoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 34), UiHelper.dp(this, 34));
        logoLp.rightMargin = UiHelper.dp(this, 10);
        logo.setLayoutParams(logoLp);
        bar.addView(logo);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView title = new TextView(this);
        title.setText("Kumpi Market Uganda");
        title.setTextColor(Color.WHITE);
        title.setTextSize(16);
        title.setTypeface(null, Typeface.BOLD);
        titleCol.addView(title);

        TextView sub = new TextView(this);
        sub.setText("All 137 Districts • Direct Deals");
        sub.setTextColor(Color.parseColor("#94A3B8"));
        sub.setTextSize(11);
        titleCol.addView(sub);
        bar.addView(titleCol);

        Button refreshBtn = new Button(this);
        refreshBtn.setText("Refresh");
        refreshBtn.setAllCaps(false);
        refreshBtn.setTextColor(Color.WHITE);
        refreshBtn.setTextSize(12);
        refreshBtn.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#1E293B"), Color.parseColor("#334155"), 8));
        refreshBtn.setPadding(UiHelper.dp(this, 11), UiHelper.dp(this, 5), UiHelper.dp(this, 11), UiHelper.dp(this, 5));
        refreshBtn.setMinHeight(0);
        refreshBtn.setMinimumHeight(0);
        refreshBtn.setOnClickListener(v -> refreshAllData());
        bar.addView(refreshBtn);

        return bar;
    }

    private View buildBottomNav() {
        LinearLayout nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setBackgroundColor(Color.WHITE);
        nav.setElevation(UiHelper.dp(this, 8));
        nav.setPadding(0, UiHelper.dp(this, 5), 0, UiHelper.dp(this, 7));

        String[] labels = new String[]{"Home", "Browse", "Post Ad", "Wanted", "Dashboard"};
        String[] icons = new String[]{"\u2302", "\uD83D\uDD0D", "+", "\uD83D\uDCE2", "\uD83D\uDC64"};

        for (int i = 0; i < 5; i++) {
            final int tabIndex = i;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER);
            item.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            item.setPadding(UiHelper.dp(this, 2), UiHelper.dp(this, 4), UiHelper.dp(this, 2), UiHelper.dp(this, 4));

            TextView ico = new TextView(this);
            ico.setText(icons[i]);
            ico.setTextSize(16);
            ico.setGravity(Gravity.CENTER);

            TextView lbl = new TextView(this);
            lbl.setText(labels[i]);
            lbl.setTextSize(10);
            lbl.setTypeface(null, Typeface.BOLD);
            lbl.setGravity(Gravity.CENTER);

            item.addView(ico);
            item.addView(lbl);
            item.setOnClickListener(v -> switchTab(tabIndex));

            navButtons[i] = item;
            navIcons[i] = ico;
            navLabels[i] = lbl;
            nav.addView(item);
        }
        updateNavHighlight();
        return nav;
    }

    private void updateNavHighlight() {
        for (int i = 0; i < 5; i++) {
            boolean sel = (i == activeTab);
            navIcons[i].setTextColor(sel ? UiHelper.EMERALD : UiHelper.SLATE_600);
            navLabels[i].setTextColor(sel ? UiHelper.EMERALD : UiHelper.SLATE_600);
            navButtons[i].setBackground(sel ? UiHelper.roundedBg(this, UiHelper.EMERALD_LIGHT, 10) : null);
        }
    }

    public void switchTab(int idx) {
        activeTab = idx;
        updateNavHighlight();
        renderCurrentTab();
    }

    public void refreshAllData() {
        isLoading = true;
        loadError = null;
        renderCurrentTab();
        new Thread(() -> {
            try {
                if (currentUser == null && FirebaseRestClient.getSavedUid(MainActivity.this) != null) {
                    currentUser = FirebaseRestClient.restoreSavedSession(MainActivity.this);
                }
                Models.PlatformSettings loadedSettings = FirebaseRestClient.fetchPlatformSettings();
                List<Models.CategoryOption> loadedCats = FirebaseRestClient.fetchCategories();
                List<Models.Advertisement> loadedAds = FirebaseRestClient.fetchListings();
                List<Models.WantedRequest> loadedWanted = FirebaseRestClient.fetchWantedRequests();
                List<Models.Conversation> loadedConvs = currentUser != null
                        ? FirebaseRestClient.fetchConversationsForUser(currentUser.id)
                        : new ArrayList<>();
                List<Models.ListingReport> loadedReports = (currentUser != null && currentUser.isAdmin())
                        ? FirebaseRestClient.fetchReports()
                        : new ArrayList<>();

                mainHandler.post(() -> {
                    settings = loadedSettings;
                    categories = loadedCats;
                    allListings = loadedAds;
                    wantedRequests = loadedWanted;
                    userConversations = loadedConvs;
                    allReports = loadedReports;
                    isLoading = false;
                    renderCurrentTab();
                });
            } catch (Exception e) {
                mainHandler.post(() -> {
                    isLoading = false;
                    loadError = e.getMessage() != null ? e.getMessage() : "Unable to load marketplace data.";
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
        contentContainer.removeAllViews();
        if (activeTab == 0) {
            contentContainer.addView(buildHomeView());
        } else if (activeTab == 1) {
            contentContainer.addView(buildBrowseView());
        } else if (activeTab == 2) {
            contentContainer.addView(buildPostAdView());
        } else if (activeTab == 3) {
            contentContainer.addView(buildWantedView());
        } else {
            contentContainer.addView(currentUser == null ? buildAuthView() : DashboardViews.buildDashboard(this));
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

    // ==================== TAB 0: HOME ====================

    private View buildHomeView() {
        LinearLayout col = new LinearLayout(this);
        List<Models.Advertisement> activeAds = getActiveAds();

        // Hero Banner
        LinearLayout hero = new LinearLayout(this);
        hero.setOrientation(LinearLayout.VERTICAL);
        hero.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_900, 16));
        int hp = UiHelper.dp(this, 16);
        hero.setPadding(hp, hp, hp, hp);

        TextView hTitle = new TextView(this);
        hTitle.setText("Buy & Sell Across Uganda");
        hTitle.setTextColor(Color.WHITE);
        hTitle.setTextSize(19);
        hTitle.setTypeface(null, Typeface.BOLD);
        hero.addView(hTitle);

        TextView hSub = new TextView(this);
        hSub.setText(settings.heroNotice);
        hSub.setTextColor(Color.parseColor("#CBD5E1"));
        hSub.setTextSize(12);
        hSub.setPadding(0, UiHelper.dp(this, 5), 0, UiHelper.dp(this, 12));
        hero.addView(hSub);

        LinearLayout heroBtns = new LinearLayout(this);
        heroBtns.setOrientation(LinearLayout.HORIZONTAL);

        Button postBtn = UiHelper.primaryButton(this, "+ Post an Ad");
        postBtn.setOnClickListener(v -> switchTab(2));
        heroBtns.addView(postBtn);

        View sp = new View(this);
        sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 8), 1));
        heroBtns.addView(sp);

        Button wantedBtn = UiHelper.secondaryButton(this, "Post Wanted");
        wantedBtn.setTextColor(Color.WHITE);
        wantedBtn.setBackground(UiHelper.outlinedBg(this, Color.TRANSPARENT, Color.parseColor("#475569"), 10));
        wantedBtn.setOnClickListener(v -> switchTab(3));
        heroBtns.addView(wantedBtn);

        hero.addView(heroBtns);
        col.addView(hero, UiHelper.marginBottom(this, 12));

        // Search row
        EditText searchInput = UiHelper.makeInput(this, "Search laptops, phones, boda, land, Kampala...");
        searchInput.setText(searchQuery);
        LinearLayout searchRow = new LinearLayout(this);
        searchRow.setOrientation(LinearLayout.HORIZONTAL);
        searchRow.setGravity(Gravity.CENTER_VERTICAL);
        searchInput.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        searchRow.addView(searchInput);

        Button goBtn = UiHelper.primaryButton(this, "Search");
        LinearLayout.LayoutParams goLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        goLp.leftMargin = UiHelper.dp(this, 8);
        goBtn.setLayoutParams(goLp);
        goBtn.setOnClickListener(v -> {
            searchQuery = searchInput.getText().toString();
            switchTab(1);
        });
        searchRow.addView(goBtn);
        col.addView(searchRow, UiHelper.marginBottom(this, 12));

        // Category Chips
        col.addView(UiHelper.sectionHeader(this, "Browse Categories"), UiHelper.marginBottom(this, 6));
        col.addView(buildCategoryChipsRow(false), UiHelper.marginBottom(this, 12));

        if (loadError != null) {
            col.addView(UiHelper.errorBox(this, loadError, this::refreshAllData), UiHelper.marginBottom(this, 12));
        }

        if (isLoading) {
            col.addView(UiHelper.loadingSpinner(this, "Loading Uganda marketplace..."));
            return makeScrollablePage(col);
        }

        if (activeAds.isEmpty()) {
            col.addView(UiHelper.emptyCard(this, "No active listings yet",
                    "Be the first seller to post a verified ad across Uganda.",
                    "Post First Ad", () -> switchTab(2)));
        } else {
            // Featured Products Section
            List<Models.Advertisement> featured = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (ad.isPromoted) featured.add(ad);
            }
            if (!featured.isEmpty()) {
                col.addView(UiHelper.sectionHeader(this, "Featured & Boosted Deals (" + featured.size() + ")"), UiHelper.marginBottom(this, 6));
                int fLim = Math.min(featured.size(), 5);
                for (int i = 0; i < fLim; i++) {
                    col.addView(buildListingCard(featured.get(i), false), UiHelper.marginBottom(this, 8));
                }
            }

            // Nearest to You (District) Section
            String myDist = (currentUser != null && !currentUser.district.isEmpty())
                    ? currentUser.district : "Kampala Capital City";
            List<Models.Advertisement> nearby = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (myDist.equalsIgnoreCase(ad.district)) nearby.add(ad);
            }
            if (!nearby.isEmpty()) {
                col.addView(UiHelper.sectionHeader(this, "Nearest to You (" + myDist + ")"), UiHelper.marginBottom(this, 6));
                int nLim = Math.min(nearby.size(), 5);
                for (int i = 0; i < nLim; i++) {
                    col.addView(buildListingCard(nearby.get(i), false), UiHelper.marginBottom(this, 8));
                }
            }

            // Recent Ads
            col.addView(UiHelper.sectionHeader(this, "Recent Verified Ads (" + activeAds.size() + ")"), UiHelper.marginBottom(this, 6));
            int limit = Math.min(activeAds.size(), 25);
            for (int i = 0; i < limit; i++) {
                col.addView(buildListingCard(activeAds.get(i), false), UiHelper.marginBottom(this, 8));
            }
        }

        // District Explorer Quick Row
        col.addView(UiHelper.sectionHeader(this, "Explore by District (137 Districts)"), UiHelper.marginBottom(this, 6));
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
        col.addView(dHsv, UiHelper.marginBottom(this, 10));

        return makeScrollablePage(col);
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
