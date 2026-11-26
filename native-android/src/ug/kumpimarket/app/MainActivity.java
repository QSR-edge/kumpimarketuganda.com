package ug.kumpimarket.app;

import android.Manifest;
import android.app.Activity;
import com.kumpimarketuganda.app.R;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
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
import android.widget.CheckBox;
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
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class MainActivity extends Activity {

    private static final int REQ_PICK_IMAGES = 4011;
    private static final int REQ_PICK_AVATAR = 4012;
    private static final int REQ_PICK_NATIONAL_ID = 4013;
    private static final int REQ_LOCATION_PERM = 4022;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public int activeTab = 0; // 0=Home, 1=Browse, 2=PostAd, 3=Wanted, 4=Dashboard, 5=RecentAds
    public int dashboardSubTab = 0; // 0=MyAds, 1=BuyerHub, 2=Admin, 3=Profile, 4=Payments
    private String recentTimeRange = "all"; // all | 24h | 7d | 30d

    public Models.UserProfile currentUser = null;
    public List<Models.Advertisement> allListings = new ArrayList<>();
    public List<Models.CategoryOption> categories = new ArrayList<>(Models.DEFAULT_CATEGORIES);
    public List<Models.WantedRequest> wantedRequests = new ArrayList<>();
    public List<Models.ListingReport> allReports = new ArrayList<>();
    public List<Models.Conversation> userConversations = new ArrayList<>();
    public List<Models.PaymentRecord> userPayments = new ArrayList<>();
    public List<Models.UserProfile> adminUsers = new ArrayList<>();
    public List<Models.PrivacyRequest> privacyRequests = new ArrayList<>();
    public String adminUserFilter = "all";
    public String adminUserSearch = "";
    public String profileDraftAvatarDataUri = "";
    public String verifyNationalIdDataUri = "";
    public Set<String> favoriteIds = new HashSet<>();
    public List<Models.SavedSearch> savedSearches = new ArrayList<>();
    public Models.PlatformSettings settings = new Models.PlatformSettings();

    // Device Location State
    public String userLocation = "Kampala Capital City";
    public String locationSource = "default";
    private boolean isDetectingLocation = false;

    private boolean isLoading = true;
    private String loadError = null;

    // Filters
    public String searchQuery = "";
    public String selectedCategoryId = "all";
    public String selectedDistrict = "All Districts";
    public String browseSort = "newest"; // newest | price_asc | price_desc
    private String wantedDistrictFilter = "All Districts";
    private String wantedCategoryFilter = "all";
    private String districtFilterSelection = "Kampala Capital City";
    private int districtExplorerPage = 1;

    // Post Ad Form Persistent State (survives gallery picker roundtrip)
    public String selectedPackageForPost = "standard";
    private final List<String> postPickedImages = new ArrayList<>();
    private String draftTitle = "";
    private String draftPrice = "";
    private String draftPhone = "";
    private String draftDesc = "";
    private String draftMomo = "";
    private String pendingPaymentSlug = null;
    private String pendingPaymentRef = "";
    private String pendingPaymentCid = "";

    // Registration, Onboarding & Photo Picker Persistent State
    private boolean isAuthRegisterMode = false;
    private int authStep = 1; // 1=Google/Email form with inline location chip
    private int loginStage = 0; // 0=identify, 1=password
    private String matchedLoginName = "";
    private String authNoticeMsg = "";
    private String prefillLoginIdentifier = "";
    private String prefillRegName = "";
    private String prefillRegEmail = "";

    private String avatarPickTarget = "profile"; // profile | register | onboarding
    private String nidPickTarget = "verify"; // verify

    private String regAccountType = "regular"; // regular | business
    private String regBizName = "";
    private String regOwnerName = "";
    private String regFullName = "";
    private String regPhone = "";
    private String regWa = "";
    private boolean regSameWa = true;
    private String regRegion = "Cities";
    private String regDistrict = "";
    private String regLocationDetails = "";
    private String regAvatarDataUri = "";

    private String onboardingAccountType = "regular";
    private String onboardingBizName = "";
    private String onboardingOwnerName = "";
    private String onboardingFullName = "";
    private String onboardingPhone = "";
    private String onboardingWa = "";
    private boolean onboardingSameWa = true;
    private String onboardingRegion = "Cities";
    private String onboardingDistrict = "";
    private String onboardingLocationDetails = "";
    private String onboardingAvatarDataUri = "";

    private FrameLayout contentContainer;
    private LinearLayout headerWrapper;
    private LinearLayout topBarRow;
    private Button topAuthBtn;
    private final LinearLayout[] navButtons = new LinearLayout[5];
    private final TextView[] navLabels = new TextView[5];
    private final ImageView[] navIcons = new ImageView[5];
    private final String[] navIconKinds = new String[]{"home", "browse", "plus", "wanted", "dashboard"};

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        FirebaseRestClient.initFirebaseConfig(this);

        userLocation = LocationHelper.loadSavedDistrict(this);
        locationSource = LocationHelper.loadSavedSource(this);
        districtFilterSelection = userLocation;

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

        setContentView(root);
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        savedSearches = FirebaseRestClient.getSavedSearches(this);
        currentUser = FirebaseRestClient.restoreSavedSessionSync(this);

        handleIncomingIntent(getIntent(), false);
        renderCurrentTab();

        refreshAllData(true);
        if (currentUser != null) {
            loadUserBackgroundData();
        }
        requestLocationPermissionIfNeeded();
        runAutoDeviceLocation(false, false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent, true);
    }

    private void handleIncomingIntent(Intent intent, boolean renderAfter) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null && "kumpimarket".equals(data.getScheme()) && "auth-callback".equals(data.getHost())) {
            FirebaseRestClient.GoogleCallbackResult g =
                    FirebaseRestClient.completeGoogleAuthCallback(this, data, userLocation);
            if (g.cancelled) {
                Toast.makeText(this, "Google sign-in was cancelled.", Toast.LENGTH_SHORT).show();
            } else if (g.notRegistered) {
                isAuthRegisterMode = true;
                authStep = 1;
                prefillRegName = g.prefillName;
                prefillRegEmail = g.prefillEmail;
                authNoticeMsg = "Google account (" + g.prefillEmail + ") is not registered yet. Complete your account below.";
                activeTab = 4;
                updateNavHighlight();
            } else if (g.user != null) {
                currentUser = g.user;
                favoriteIds = FirebaseRestClient.getFavoriteIds(this);
                savedSearches = FirebaseRestClient.getSavedSearches(this);
                if (!g.needsOnboarding && !g.user.needsOnboarding()) {
                    if (!Models.nonEmpty(g.user.district, "").isEmpty()) {
                        userLocation = g.user.district;
                        districtFilterSelection = userLocation;
                    }
                    Toast.makeText(this, "Welcome back, " + g.user.displayLabel() + "!", Toast.LENGTH_SHORT).show();
                } else {
                    onboardingAccountType = g.user.isBusinessAccount() ? "business" : "regular";
                    onboardingFullName = Models.nonEmpty(g.user.name, "");
                    onboardingOwnerName = Models.nonEmpty(g.user.ownerFullName, g.user.name);
                    onboardingPhone = Models.nonEmpty(g.user.phone, "");
                    onboardingDistrict = Models.nonEmpty(g.user.district, userLocation);
                    onboardingRegion = Models.nonEmpty(g.user.region, Models.inferRegionFromDistrict(onboardingDistrict));
                    Toast.makeText(this, "Signed in with Google! Complete your quick profile details to activate.", Toast.LENGTH_LONG).show();
                }
                authStep = 1;
                loginStage = 0;
                authNoticeMsg = "";
                activeTab = 4;
                dashboardSubTab = 0;
                updateNavHighlight();
                loadUserBackgroundData();
            } else if (!g.error.isEmpty()) {
                authNoticeMsg = g.error;
                Toast.makeText(this, g.error, Toast.LENGTH_LONG).show();
            }
            intent.setData(null);
            if (renderAfter) {
                renderCurrentTab();
            }
        }
    }

    private void requestLocationPermissionIfNeeded() {
        if (!LocationHelper.hasLocationPermission(this) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                requestPermissions(
                        new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION},
                        REQ_LOCATION_PERM
                );
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_LOCATION_PERM) {
            boolean granted = false;
            if (grantResults != null) {
                for (int r : grantResults) {
                    if (r == PackageManager.PERMISSION_GRANTED) {
                        granted = true;
                        break;
                    }
                }
            }
            if (granted) {
                runAutoDeviceLocation(false, true);
            }
        }
    }

    public void runAutoDeviceLocation(final boolean showToast, final boolean refreshUi) {
        isDetectingLocation = true;
        if (refreshUi && activeTab == 4 && currentUser == null) {
            renderCurrentTab();
        }
        new Thread(() -> {
            LocationHelper.DetectionResult r = LocationHelper.detectDeviceLocationAuto(MainActivity.this);
            mainHandler.post(() -> {
                isDetectingLocation = false;
                userLocation = r.district;
                locationSource = r.source;
                if (districtFilterSelection == null || districtFilterSelection.trim().isEmpty()
                        || "Kampala Capital City".equals(districtFilterSelection)) {
                    districtFilterSelection = r.district;
                }
                if (showToast) {
                    Toast.makeText(MainActivity.this,
                            "gps".equals(r.source) ? ("Device GPS updated: " + r.district) : ("Device location updated: " + r.district),
                            Toast.LENGTH_SHORT).show();
                }
                if (activeTab == 0 || activeTab == 1 || (activeTab == 4 && currentUser == null)) {
                    renderCurrentTab();
                }
            });
        }).start();
    }

    public void openAuthFromPrompt(boolean registerMode) {
        isAuthRegisterMode = registerMode;
        authStep = 1;
        loginStage = 0;
        authNoticeMsg = "";
        switchTab(4);
    }

    public boolean isAuthError(Throwable e) {
        if (e == null) return false;
        if (e instanceof FirebaseRestClient.AuthRequiredException) return true;
        String m = e.getMessage();
        if (m == null) return false;
        String low = m.toLowerCase(java.util.Locale.US);
        return low.contains("authentication required")
                || low.contains("session expired")
                || low.contains("missing a security token")
                || low.contains("sign in with google again");
    }

    public void showAuthExpiredDialog(String customMessage) {
        String msg = (customMessage != null && !customMessage.trim().isEmpty())
                ? customMessage
                : "Your Google sign-in session needs to be refreshed before posting. Your ad details and photos will remain saved.";
        new AlertDialog.Builder(this)
                .setTitle("Refresh Google Sign-In")
                .setMessage(msg)
                .setPositiveButton("Sign In with Google", (d, w) -> openAuthFromPrompt(false))
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void loadUserBackgroundData() {
        if (currentUser == null) return;
        final String uid = currentUser.id;
        final boolean admin = currentUser.isAdmin();
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        savedSearches = FirebaseRestClient.getSavedSearches(this);
        new Thread(() -> {
            List<Models.Conversation> convs = FirebaseRestClient.fetchConversationsForUser(uid);
            List<Models.PaymentRecord> pays = FirebaseRestClient.fetchMyPayments(MainActivity.this);
            List<Models.ListingReport> reps = admin ? FirebaseRestClient.fetchReports() : new ArrayList<>();
            List<Models.UserProfile> users = new ArrayList<>();
            if (admin) {
                try {
                    users = FirebaseRestClient.fetchAllUsersForAdmin(MainActivity.this);
                } catch (Exception ignored) {
                }
            }
            List<Models.PrivacyRequest> privReqs = admin
                    ? FirebaseRestClient.fetchPrivacyRequests(MainActivity.this, true)
                    : new ArrayList<>();
            final List<Models.UserProfile> finalUsers = users;
            final List<Models.PrivacyRequest> finalPrivReqs = privReqs;
            mainHandler.post(() -> {
                userConversations = convs;
                userPayments = pays;
                allReports = reps;
                adminUsers = finalUsers;
                privacyRequests = finalPrivReqs;
                if (activeTab == 4) {
                    renderCurrentTab();
                }
            });
        }).start();
    }

    public void performSignOut() {
        FirebaseRestClient.signOut(this);
        currentUser = null;
        userConversations.clear();
        userPayments.clear();
        allReports.clear();
        adminUsers.clear();
        privacyRequests.clear();
        profileDraftAvatarDataUri = "";
        verifyNationalIdDataUri = "";
        onboardingAvatarDataUri = "";
        regAvatarDataUri = "";
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        savedSearches = FirebaseRestClient.getSavedSearches(this);
        authStep = 1;
        loginStage = 0;
        authNoticeMsg = "";
        renderCurrentTab();
    }

    public void pickProfileAvatarForEdit() {
        avatarPickTarget = "profile";
        launchSingleImagePicker("Select Profile Photo (1080×810)", REQ_PICK_AVATAR);
    }

    public void pickVerificationDocument() {
        nidPickTarget = "verify";
        launchSingleImagePicker("Select National ID Photo for Seller Verification (1080×810)", REQ_PICK_NATIONAL_ID);
    }

    private void launchSingleImagePicker(String chooserTitle, int reqCode) {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.setType("image/*");
        startActivityForResult(Intent.createChooser(intent, chooserTitle), reqCode);
    }

    public void showServerSettingsDialog() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int p = UiHelper.dp(this, 18);
        box.setPadding(p, p, p, p);

        box.addView(UiHelper.sectionHeader(this, "Server Connection Settings"), UiHelper.marginBottom(this, 6));
        TextView info = new TextView(this);
        info.setText("Active URL: " + FirebaseRestClient.getPrimaryWebBase(this)
                + "\n\nIf kumpimarketuganda.com DNS is not configured yet, enter an active deployment URL (for example your *.pages.dev URL) below.");
        info.setTextColor(UiHelper.SLATE_600);
        info.setTextSize(12);
        box.addView(info, UiHelper.marginBottom(this, 10));

        EditText urlEt = UiHelper.makeInput(this, "https://www.kumpimarketuganda.com");
        urlEt.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        urlEt.setText(FirebaseRestClient.getCustomWebBase(this));
        box.addView(urlEt, UiHelper.marginBottom(this, 12));

        new AlertDialog.Builder(this)
                .setView(box)
                .setPositiveButton("Save & Retry", (d, w) -> {
                    FirebaseRestClient.setCustomWebBase(MainActivity.this, urlEt.getText().toString());
                    Toast.makeText(MainActivity.this,
                            "Connecting to " + FirebaseRestClient.getPrimaryWebBase(MainActivity.this),
                            Toast.LENGTH_SHORT).show();
                    refreshAllData();
                })
                .setNeutralButton("Reset Default", (d, w) -> {
                    FirebaseRestClient.setCustomWebBase(MainActivity.this, "");
                    refreshAllData();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null) return;

        if (requestCode == REQ_PICK_IMAGES) {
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

            Toast.makeText(this, "Scanning & standardizing photos (1080×810 JPEG)...", Toast.LENGTH_SHORT).show();
            new Thread(() -> {
                int added = 0;
                String lastErr = "";
                for (Uri uri : uris) {
                    if (postPickedImages.size() >= 4) break;
                    ImageLoader.StandardizeResult sr = ImageLoader.scanAndStandardizeUri(MainActivity.this, uri);
                    if (sr.dataUri != null) {
                        postPickedImages.add(sr.dataUri);
                        added++;
                    } else if (!sr.error.isEmpty()) {
                        lastErr = sr.error;
                    }
                }
                final int finalAdded = added;
                final String finalErr = lastErr;
                mainHandler.post(() -> {
                    if (finalAdded > 0) {
                        Toast.makeText(MainActivity.this, "Added " + finalAdded + " verified 1080×810 photo(s).", Toast.LENGTH_SHORT).show();
                    } else {
                        Toast.makeText(MainActivity.this,
                                finalErr.isEmpty() ? "Could not read selected image." : finalErr,
                                Toast.LENGTH_LONG).show();
                    }
                    renderCurrentTab();
                });
            }).start();
        } else if (requestCode == REQ_PICK_AVATAR || requestCode == REQ_PICK_NATIONAL_ID) {
            final Uri picked = data.getData();
            if (picked == null) return;
            Toast.makeText(this, "Scanning & converting photo to 1080×810 JPEG...", Toast.LENGTH_SHORT).show();
            new Thread(() -> {
                ImageLoader.StandardizeResult sr = ImageLoader.scanAndStandardizeUri(MainActivity.this, picked);
                mainHandler.post(() -> {
                    if (sr.dataUri == null) {
                        Toast.makeText(MainActivity.this,
                                sr.error.isEmpty() ? "Invalid or unreadable image file." : sr.error,
                                Toast.LENGTH_LONG).show();
                        return;
                    }
                    if (requestCode == REQ_PICK_AVATAR) {
                        if ("profile".equals(avatarPickTarget)) {
                            profileDraftAvatarDataUri = sr.dataUri;
                        } else if ("onboarding".equals(avatarPickTarget)) {
                            onboardingAvatarDataUri = sr.dataUri;
                        } else {
                            regAvatarDataUri = sr.dataUri;
                        }
                        Toast.makeText(MainActivity.this, "Profile photo scanned & standardized (1080×810).", Toast.LENGTH_SHORT).show();
                    } else {
                        verifyNationalIdDataUri = sr.dataUri;
                        Toast.makeText(MainActivity.this, "National ID scanned & ready for optional seller verification.", Toast.LENGTH_SHORT).show();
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
        LinearLayout.LayoutParams logoBoxLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 36), UiHelper.dp(this, 36));
        logoBoxLp.rightMargin = UiHelper.dp(this, 10);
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
        title.setTextSize(17.5f);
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
        topAuthBtn.setSingleLine(true);
        topAuthBtn.setBackgroundColor(Color.TRANSPARENT);
        topAuthBtn.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 7), UiHelper.dp(this, 12), UiHelper.dp(this, 7));
        topAuthBtn.setCompoundDrawablePadding(UiHelper.dp(this, 6));
        topAuthBtn.setMinHeight(UiHelper.dp(this, 38));
        topAuthBtn.setMinimumHeight(UiHelper.dp(this, 38));
        topAuthBtn.setOnClickListener(v -> switchTab(4));
        bar.addView(topAuthBtn);

        FrameLayout menuBtn = new FrameLayout(this);
        menuBtn.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#1AFFFFFF"), Color.parseColor("#66FFFFFF"), 8));
        LinearLayout.LayoutParams menuLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 42), UiHelper.dp(this, 42));
        menuLp.leftMargin = UiHelper.dp(this, 6);
        menuBtn.setLayoutParams(menuLp);
        ImageView menuIcon = new ImageView(this);
        menuIcon.setImageBitmap(UiHelper.drawVectorIcon(this, "menu", Color.WHITE, 22));
        FrameLayout.LayoutParams miLp = new FrameLayout.LayoutParams(UiHelper.dp(this, 22), UiHelper.dp(this, 22), Gravity.CENTER);
        menuIcon.setLayoutParams(miLp);
        menuBtn.addView(menuIcon);
        menuBtn.setOnClickListener(v -> showQuickMenuDialog());
        bar.addView(menuBtn);

        headerWrapper = wrapper;
        topBarRow = bar;
        wrapper.addView(bar);

        View divider = new View(this);
        divider.setBackgroundColor(UiHelper.ORANGE_DARK);
        divider.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(this, 1)));
        wrapper.addView(divider);

        refreshHeaderUi();
        return wrapper;
    }

    private void refreshHeaderUi() {
        int hdrColor = (activeTab == 1) ? Color.parseColor("#F97316") : UiHelper.ORANGE;
        if (headerWrapper != null) headerWrapper.setBackgroundColor(hdrColor);
        if (topBarRow != null) topBarRow.setBackgroundColor(hdrColor);

        if (topAuthBtn == null) return;
        if (currentUser != null) {
            topAuthBtn.setText("My Dashboard");
            topAuthBtn.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#26FFFFFF"), Color.parseColor("#66FFFFFF"), 8));
            topAuthBtn.setCompoundDrawables(null, null, null, null);
            topAuthBtn.setOnClickListener(v -> {
                dashboardSubTab = 0;
                switchTab(4);
            });
        } else {
            topAuthBtn.setText("Log In");
            topAuthBtn.setBackgroundColor(Color.TRANSPARENT);
            android.graphics.drawable.BitmapDrawable d = new android.graphics.drawable.BitmapDrawable(
                    getResources(), UiHelper.drawVectorIcon(this, "login", Color.WHITE, 16));
            d.setBounds(0, 0, UiHelper.dp(this, 16), UiHelper.dp(this, 16));
            topAuthBtn.setCompoundDrawables(d, null, null, null);
            topAuthBtn.setOnClickListener(v -> openAuthFromPrompt(false));
        }
    }

    private void showQuickMenuDialog() {
        List<String> items = new ArrayList<>();
        items.add("Home Marketplace");
        items.add("Recent Ads");
        items.add("Browse All Listings");
        items.add("+ Post an Advertisement");
        items.add("Buyer Wanted Requests");
        items.add(currentUser == null ? "Sign In / Create Account" : "My Dashboard (" + Models.nonEmpty(currentUser.name, "Account") + ")");
        items.add("Saved Ads & Alerts (" + favoriteIds.size() + ")");
        if (currentUser != null && currentUser.isAdmin()) {
            items.add("Platform Admin Console");
        }
        items.add("How It Works");
        items.add("Listing Packages & Fees");
        items.add("Privacy, Terms & Data");
        items.add("Contact Official Support");
        items.add("Server Connection Settings");
        items.add("Refresh Location (" + userLocation + ")");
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
                        if (currentUser == null) openAuthFromPrompt(false);
                        else {
                            dashboardSubTab = 0;
                            switchTab(4);
                        }
                    } else if (choice.startsWith("Saved Ads")) {
                        dashboardSubTab = 1;
                        switchTab(4);
                    } else if (choice.startsWith("Platform Admin")) {
                        dashboardSubTab = 2;
                        switchTab(4);
                    } else if (choice.startsWith("How It Works")) {
                        MarketplaceDialogs.showHowItWorksDialog(this);
                    } else if (choice.startsWith("Listing Packages")) {
                        MarketplaceDialogs.showPricingPackagesDialog(this);
                    } else if (choice.startsWith("Privacy, Terms")) {
                        MarketplaceDialogs.showPrivacySafetyDialog(this, 0);
                    } else if (choice.startsWith("Contact Official")) {
                        MarketplaceDialogs.showSupportDialog(this);
                    } else if (choice.startsWith("Server Connection")) {
                        showServerSettingsDialog();
                    } else if (choice.startsWith("Refresh Location")) {
                        requestLocationPermissionIfNeeded();
                        runAutoDeviceLocation(true, true);
                    } else if (choice.startsWith("Refresh Live")) {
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
        nav.setMinimumHeight(UiHelper.dp(this, 60));
        nav.setPadding(UiHelper.dp(this, 4), UiHelper.dp(this, 6), UiHelper.dp(this, 4), UiHelper.dp(this, 8));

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
                LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 48), UiHelper.dp(this, 48));
                cLp.topMargin = UiHelper.dp(this, -18);
                circle.setLayoutParams(cLp);

                ico.setImageBitmap(UiHelper.drawVectorIcon(this, "plus", Color.WHITE, 24));
                ico.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 24), UiHelper.dp(this, 24), Gravity.CENTER));
                circle.addView(ico);
                item.addView(circle);
            } else {
                LinearLayout.LayoutParams icoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 22), UiHelper.dp(this, 22));
                icoLp.bottomMargin = UiHelper.dp(this, 3);
                ico.setLayoutParams(icoLp);
                item.addView(ico);
            }

            TextView lbl = new TextView(this);
            lbl.setText(labels[i]);
            lbl.setTextSize(11f);
            lbl.setTypeface(null, Typeface.BOLD);
            lbl.setGravity(Gravity.CENTER);
            lbl.setSingleLine(true);
            if (i == 2) {
                lbl.setPadding(0, UiHelper.dp(this, 3), 0, 0);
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
                if (FirebaseRestClient.getSavedUid(MainActivity.this) != null) {
                    Models.UserProfile restored = FirebaseRestClient.restoreSavedSession(MainActivity.this);
                    if (restored != null) {
                        currentUser = restored;
                        favoriteIds = FirebaseRestClient.getFavoriteIds(MainActivity.this);
                        savedSearches = FirebaseRestClient.getSavedSearches(MainActivity.this);
                        userChanged = true;
                    }
                }
                final boolean didRestoreUser = userChanged;
                List<Models.WantedRequest> loadedWanted = FirebaseRestClient.fetchWantedRequests();
                List<Models.Conversation> loadedConvs = currentUser != null
                        ? FirebaseRestClient.fetchConversationsForUser(currentUser.id)
                        : new ArrayList<>();
                List<Models.PaymentRecord> loadedPays = currentUser != null
                        ? FirebaseRestClient.fetchMyPayments(MainActivity.this)
                        : new ArrayList<>();
                List<Models.ListingReport> loadedReports = (currentUser != null && currentUser.isAdmin())
                        ? FirebaseRestClient.fetchReports()
                        : new ArrayList<>();
                List<Models.UserProfile> loadedAdminUsers = new ArrayList<>();
                if (currentUser != null && currentUser.isAdmin()) {
                    try {
                        loadedAdminUsers = FirebaseRestClient.fetchAllUsersForAdmin(MainActivity.this);
                    } catch (Exception ignored) {
                    }
                }
                List<Models.PrivacyRequest> loadedPrivacyReqs = (currentUser != null && currentUser.isAdmin())
                        ? FirebaseRestClient.fetchPrivacyRequests(MainActivity.this, true)
                        : new ArrayList<>();
                final List<Models.UserProfile> finalAdminUsers = loadedAdminUsers;
                final List<Models.PrivacyRequest> finalPrivacyReqs = loadedPrivacyReqs;

                mainHandler.post(() -> {
                    wantedRequests = loadedWanted;
                    userConversations = loadedConvs;
                    userPayments = loadedPays;
                    allReports = loadedReports;
                    adminUsers = finalAdminUsers;
                    privacyRequests = finalPrivacyReqs;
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
                        String msg = FirebaseRestClient.formatNetworkError(e, FirebaseRestClient.getPrimaryWebBase(MainActivity.this));
                        String low = msg.toLowerCase();
                        if (low.contains("<!doctype") || low.contains("<html")) {
                            msg = "Marketplace API returned an unexpected web page. Tap Retry.";
                        }
                        loadError = msg;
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
                if (currentUser != null && currentUser.needsOnboarding()) {
                    contentContainer.addView(buildOnboardingView());
                } else {
                    contentContainer.addView(buildPostAdView());
                }
            } else if (activeTab == 3) {
                contentContainer.addView(buildWantedView());
            } else if (activeTab == 5) {
                contentContainer.addView(buildRecentAdsView());
            } else {
                if (currentUser == null) {
                    contentContainer.addView(buildAuthView());
                } else if (currentUser.needsOnboarding()) {
                    contentContainer.addView(buildOnboardingView());
                } else {
                    contentContainer.addView(DashboardViews.buildDashboard(this));
                }
            }
        } catch (Throwable err) {
            contentContainer.removeAllViews();
            LinearLayout fallback = new LinearLayout(this);
            fallback.setOrientation(LinearLayout.VERTICAL);
            fallback.setPadding(UiHelper.dp(this, 20), UiHelper.dp(this, 36), UiHelper.dp(this, 20), UiHelper.dp(this, 24));
            fallback.addView(UiHelper.errorBox(
                    this,
                    "Screen refresh needed. Tap Retry to reload marketplace.",
                    this::refreshAllData,
                    this::showServerSettingsDialog
            ));
            contentContainer.addView(fallback);
        }
    }

    public ScrollView makeScrollablePage(LinearLayout inner) {
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        inner.setOrientation(LinearLayout.VERTICAL);
        int pad = UiHelper.dp(this, 14);
        inner.setPadding(pad, pad, pad, UiHelper.dp(this, 28));
        sv.addView(inner, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return sv;
    }

    // ==================== TAB 0: HOME (MATCHING SCREENSHOT) ====================

    private View buildHomeView() {
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(0, 0, 0, UiHelper.dp(this, 28));

        List<Models.Advertisement> activeAds = getActiveAds();

        // 1. Flush Full-Width Forest Emerald Hero Banner matching screenshot
        LinearLayout hero = new LinearLayout(this);
        hero.setOrientation(LinearLayout.VERTICAL);
        hero.setGravity(Gravity.CENTER_HORIZONTAL);
        hero.setBackground(UiHelper.heroGradientBg());
        hero.setPadding(UiHelper.dp(this, 16), UiHelper.dp(this, 16), UiHelper.dp(this, 16), UiHelper.dp(this, 20));
        hero.setLayoutParams(UiHelper.fullWidthParams());

        // Official Pill Badge
        LinearLayout pill = new LinearLayout(this);
        pill.setOrientation(LinearLayout.HORIZONTAL);
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#E6022C22"), Color.parseColor("#8834D399"), 18));
        pill.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 5), UiHelper.dp(this, 12), UiHelper.dp(this, 5));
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
        hTitle.setTextSize(22);
        hTitle.setTypeface(null, Typeface.BOLD);
        hTitle.setGravity(Gravity.CENTER);
        hero.addView(hTitle);

        TextView hSub = new TextView(this);
        hSub.setText("Anyone can post \u2022 Connect directly with buyers & sellers across Uganda with zero commission.");
        hSub.setTextColor(Color.parseColor("#D1FAE5"));
        hSub.setTextSize(13);
        hSub.setGravity(Gravity.CENTER);
        hSub.setPadding(UiHelper.dp(this, 6), UiHelper.dp(this, 6), UiHelper.dp(this, 6), UiHelper.dp(this, 14));
        hero.addView(hSub);

        // White Rounded Search Card
        LinearLayout searchCard = new LinearLayout(this);
        searchCard.setOrientation(LinearLayout.VERTICAL);
        searchCard.setBackground(UiHelper.roundedBg(this, Color.WHITE, 14));
        searchCard.setElevation(UiHelper.dp(this, 6));
        searchCard.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));

        // Field 1: Search Input
        LinearLayout kwBox = new LinearLayout(this);
        kwBox.setOrientation(LinearLayout.HORIZONTAL);
        kwBox.setGravity(Gravity.CENTER_VERTICAL);
        kwBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#F8FAFC"), UiHelper.SLATE_300, 10));
        kwBox.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 2), UiHelper.dp(this, 12), UiHelper.dp(this, 2));
        kwBox.setMinimumHeight(UiHelper.dp(this, 46));

        ImageView sIco = new ImageView(this);
        sIco.setImageBitmap(UiHelper.drawVectorIcon(this, "search", UiHelper.EMERALD_DARK, 17));
        LinearLayout.LayoutParams sIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 17), UiHelper.dp(this, 17));
        sIcoLp.rightMargin = UiHelper.dp(this, 8);
        sIco.setLayoutParams(sIcoLp);
        kwBox.addView(sIco);

        EditText searchInput = new EditText(this);
        searchInput.setHint("Search items (e.g. Laptop, Cow, Plot)...");
        searchInput.setHintTextColor(Color.parseColor("#64748B"));
        searchInput.setTextColor(UiHelper.SLATE_900);
        searchInput.setTextSize(14f);
        searchInput.setBackgroundColor(Color.TRANSPARENT);
        searchInput.setPadding(0, UiHelper.dp(this, 9), 0, UiHelper.dp(this, 9));
        searchInput.setSingleLine(true);
        searchInput.setText(searchQuery);
        searchInput.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        kwBox.addView(searchInput);
        searchCard.addView(kwBox, UiHelper.marginBottom(this, 8));

        // Field 2: Category Spinner
        LinearLayout catBox = new LinearLayout(this);
        catBox.setOrientation(LinearLayout.HORIZONTAL);
        catBox.setGravity(Gravity.CENTER_VERTICAL);
        catBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#F8FAFC"), UiHelper.SLATE_300, 10));
        catBox.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 2), UiHelper.dp(this, 8), UiHelper.dp(this, 2));

        ImageView tagIco = new ImageView(this);
        tagIco.setImageBitmap(UiHelper.drawVectorIcon(this, "tag", UiHelper.EMERALD_DARK, 17));
        LinearLayout.LayoutParams tIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 17), UiHelper.dp(this, 17));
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
        heroCatSp.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 44), 1f));
        catBox.addView(heroCatSp);
        searchCard.addView(catBox, UiHelper.marginBottom(this, 8));

        // Field 3: District Spinner ("All Uganda" first)
        LinearLayout distBox = new LinearLayout(this);
        distBox.setOrientation(LinearLayout.HORIZONTAL);
        distBox.setGravity(Gravity.CENTER_VERTICAL);
        distBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#F8FAFC"), UiHelper.SLATE_300, 10));
        distBox.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 2), UiHelper.dp(this, 8), UiHelper.dp(this, 2));

        ImageView pinIco = new ImageView(this);
        pinIco.setImageBitmap(UiHelper.drawVectorIcon(this, "pin", UiHelper.EMERALD_DARK, 17));
        LinearLayout.LayoutParams pIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 17), UiHelper.dp(this, 17));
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
        heroDistSp.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 44), 1f));
        distBox.addView(heroDistSp);
        searchCard.addView(distBox, UiHelper.marginBottom(this, 10));

        // Field 4: Green Search Button
        Button goBtn = UiHelper.primaryButton(this, "Search   \u2192");
        goBtn.setTextSize(15f);
        goBtn.setBackground(UiHelper.roundedBg(this, UiHelper.EMERALD, 10));
        goBtn.setPadding(0, UiHelper.dp(this, 12), 0, UiHelper.dp(this, 12));
        goBtn.setMinHeight(UiHelper.dp(this, 46));
        goBtn.setMinimumHeight(UiHelper.dp(this, 46));
        goBtn.setOnClickListener(v -> {
            searchQuery = searchInput.getText().toString();
            Models.CategoryOption pickedCat = (Models.CategoryOption) heroCatSp.getSelectedItem();
            selectedCategoryId = pickedCat != null ? pickedCat.id : "all";
            String pickedDist = (String) heroDistSp.getSelectedItem();
            selectedDistrict = (pickedDist == null || "All Uganda".equals(pickedDist)) ? "All Districts" : pickedDist;
            switchTab(1);
        });
        searchCard.addView(goBtn, UiHelper.fullWidthParams());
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
        quickLbl.setTextSize(11.5f);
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
        hero.addView(qHsv1, UiHelper.marginBottom(this, 8));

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
        hero.addView(qHsv2, UiHelper.marginBottom(this, 12));

        // 5 Pillars Value Strip matching HeroSearch.tsx
        HorizontalScrollView pHsv = new HorizontalScrollView(this);
        pHsv.setHorizontalScrollBarEnabled(false);
        LinearLayout pillarsRow = new LinearLayout(this);
        pillarsRow.setOrientation(LinearLayout.HORIZONTAL);
        String[][] pillars = new String[][]{
                {"ZERO COMMISSION", "Keep 100% of sales"},
                {"DIRECT CONTACT", "Call & WhatsApp sellers"},
                {"30-DAY CYCLES", "Live expiry countdown"},
                {"135+ DISTRICTS", "GPS: " + userLocation},
                {"VERIFIED ADS", "All across Uganda"}
        };
        for (String[] pl : pillars) {
            LinearLayout pc = new LinearLayout(this);
            pc.setOrientation(LinearLayout.VERTICAL);
            pc.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#66022C22"), Color.parseColor("#4434D399"), 10));
            pc.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 7), UiHelper.dp(this, 10), UiHelper.dp(this, 7));
            LinearLayout.LayoutParams pcLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            pcLp.rightMargin = UiHelper.dp(this, 8);
            pc.setLayoutParams(pcLp);
            TextView pt = new TextView(this);
            pt.setText(pl[0]);
            pt.setTextColor(Color.parseColor("#6EE7B7"));
            pt.setTextSize(9.5f);
            pt.setTypeface(null, Typeface.BOLD);
            pc.addView(pt);
            TextView ps = new TextView(this);
            ps.setText(pl[1]);
            ps.setTextColor(Color.parseColor("#ECFDF5"));
            ps.setTextSize(11f);
            pc.addView(ps);
            pillarsRow.addView(pc);
        }
        pHsv.addView(pillarsRow);
        hero.addView(pHsv, UiHelper.fullWidthParams());

        page.addView(hero);

        // 2. Content Body Below Hero
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setLayoutParams(UiHelper.fullWidthParams());
        int bp = UiHelper.dp(this, 14);
        body.setPadding(bp, bp, bp, 0);

        // Notice Banner matching HomeView.tsx
        if (settings.freePostingEnabled || settings.freeRenewalEnabled || (settings.heroNotice != null && !settings.heroNotice.trim().isEmpty())) {
            LinearLayout noticeCard = new LinearLayout(this);
            noticeCard.setOrientation(LinearLayout.HORIZONTAL);
            noticeCard.setGravity(Gravity.CENTER_VERTICAL);
            noticeCard.setBackground(UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, Color.parseColor("#A7F3D0"), 10));
            noticeCard.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));

            String noticeText;
            if (settings.freePostingEnabled && settings.freeRenewalEnabled) {
                noticeText = "Promo Active: Post new ads FREE (30 days) AND claim free 30-day renewal in My Dashboard!";
            } else if (settings.freePostingEnabled) {
                noticeText = "Free Posting Active: Publish ads across Uganda for FREE (UGX 0) with zero commission!";
            } else if (settings.freeRenewalEnabled) {
                noticeText = "Free Renewal Active: Claim free 30-day extensions in My Dashboard!";
            } else {
                noticeText = settings.heroNotice;
            }
            TextView nTxt = new TextView(this);
            nTxt.setText(noticeText);
            nTxt.setTextColor(UiHelper.EMERALD_DEEP);
            nTxt.setTextSize(10.5f);
            nTxt.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            noticeCard.addView(nTxt);

            Button learnBtn = UiHelper.smallPillButton(this, "Learn More", Color.WHITE, UiHelper.EMERALD_DARK);
            LinearLayout.LayoutParams lLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lLp.leftMargin = UiHelper.dp(this, 6);
            learnBtn.setLayoutParams(lLp);
            learnBtn.setOnClickListener(v -> MarketplaceDialogs.showHowItWorksDialog(this));
            noticeCard.addView(learnBtn);
            body.addView(noticeCard, UiHelper.marginBottom(this, 10));
        }

        if (loadError != null) {
            body.addView(UiHelper.errorBox(this, loadError, this::refreshAllData, this::showServerSettingsDialog), UiHelper.marginBottom(this, 12));
        }

        if (isLoading) {
            body.addView(UiHelper.loadingSpinner(this, "Loading Uganda marketplace..."));
        } else if (activeAds.isEmpty()) {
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
                featBox.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));

                LinearLayout fHdr = new LinearLayout(this);
                fHdr.setOrientation(LinearLayout.HORIZONTAL);
                fHdr.setGravity(Gravity.CENTER_VERTICAL);
                TextView fTitle = UiHelper.sectionHeader(this, "Featured Products (" + featured.size() + ")");
                fTitle.setTextColor(Color.parseColor("#451A03"));
                fTitle.setTextSize(15.5f);
                fTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                fHdr.addView(fTitle);

                Button fMore = UiHelper.smallPillButton(this, "Browse All \u2192", Color.WHITE, Color.parseColor("#78350F"));
                fMore.setOnClickListener(v -> switchTab(1));
                fHdr.addView(fMore);
                featBox.addView(fHdr, UiHelper.marginBottom(this, 10));

                addTwoColumnGrid(featBox, featured, 6);
                body.addView(featBox, UiHelper.marginBottom(this, 14));
            }

            // Nearest to You in <userLocation> (matching HomeView.tsx)
            final String myDist = (userLocation != null && !userLocation.trim().isEmpty())
                    ? userLocation : "Kampala Capital City";
            List<Models.Advertisement> nearbyNonFeat = new ArrayList<>();
            List<Models.Advertisement> nearbyAll = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (LocationHelper.isSameDistrict(ad.district, myDist)) {
                    nearbyAll.add(ad);
                    if (!"featured".equalsIgnoreCase(ad.packageId) && !ad.isPromoted) {
                        nearbyNonFeat.add(ad);
                    }
                }
            }
            List<Models.Advertisement> nearby = nearbyNonFeat.isEmpty() ? nearbyAll : nearbyNonFeat;

            LinearLayout nearBox = new LinearLayout(this);
            nearBox.setOrientation(LinearLayout.VERTICAL);
            nearBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#ECFDF5"), Color.parseColor("#A7F3D0"), 14));
            nearBox.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));

            LinearLayout nHdr = new LinearLayout(this);
            nHdr.setOrientation(LinearLayout.HORIZONTAL);
            nHdr.setGravity(Gravity.CENTER_VERTICAL);
            TextView nTitle = UiHelper.sectionHeader(this, "Nearest to You in " + myDist);
            nTitle.setTextColor(UiHelper.EMERALD_DEEP);
            nTitle.setTextSize(15f);
            nTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            nHdr.addView(nTitle);

            Button nMore = UiHelper.smallPillButton(this, "View All \u2192", Color.WHITE, UiHelper.EMERALD_DARK);
            nMore.setOnClickListener(v -> {
                selectedDistrict = myDist;
                switchTab(1);
            });
            nHdr.addView(nMore);
            nearBox.addView(nHdr, UiHelper.marginBottom(this, 10));

            if (!nearby.isEmpty()) {
                addTwoColumnGrid(nearBox, nearby, 6);
            } else {
                nearBox.addView(UiHelper.emptyCard(this, "No active local ads yet in " + myDist,
                        "Be the first seller in " + myDist + " to publish a listing.",
                        "Post Listing in " + myDist, () -> switchTab(2)));
            }
            body.addView(nearBox, UiHelper.marginBottom(this, 14));

            // Explore by Specific District (Exact Website Parity: Quick chips + 137-district dropdown + 8/page paginated grid)
            if (districtFilterSelection == null || districtFilterSelection.trim().isEmpty()) {
                districtFilterSelection = myDist;
            }
            LinearLayout distExplorerHeader = new LinearLayout(this);
            distExplorerHeader.setOrientation(LinearLayout.VERTICAL);
            distExplorerHeader.setLayoutParams(UiHelper.fullWidthParams());
            TextView dHead = UiHelper.sectionHeader(this, "Explore by Specific District");
            distExplorerHeader.addView(dHead);
            TextView dSub = new TextView(this);
            dSub.setText("Filter active listings by any of the 137 Ugandan districts");
            dSub.setTextColor(UiHelper.SLATE_600);
            dSub.setTextSize(12);
            distExplorerHeader.addView(dSub, UiHelper.marginBottom(this, 8));

            HorizontalScrollView dQuickHsv = new HorizontalScrollView(this);
            dQuickHsv.setHorizontalScrollBarEnabled(false);
            LinearLayout dQuickRow = new LinearLayout(this);
            dQuickRow.setOrientation(LinearLayout.HORIZONTAL);
            String[] quickDistricts = new String[]{"Kampala", "Wakiso", "Jinja", "Mbarara", "Gulu", "Lira"};
            for (final String qd : quickDistricts) {
                boolean activeChip = districtFilterSelection.toLowerCase().contains(qd.toLowerCase());
                Button qb = UiHelper.smallPillButton(this, qd,
                        activeChip ? UiHelper.SLATE_900 : Color.WHITE,
                        activeChip ? Color.WHITE : UiHelper.SLATE_900);
                if (!activeChip) {
                    qb.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 8));
                }
                LinearLayout.LayoutParams qLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                qLp.rightMargin = UiHelper.dp(this, 8);
                qb.setLayoutParams(qLp);
                qb.setOnClickListener(v -> {
                    districtFilterSelection = qd;
                    userLocation = qd;
                    LocationHelper.saveLocation(this, qd, "manual");
                    districtExplorerPage = 1;
                    renderCurrentTab();
                });
                dQuickRow.addView(qb);
            }
            dQuickHsv.addView(dQuickRow);
            distExplorerHeader.addView(dQuickHsv, UiHelper.marginBottom(this, 10));

            final List<String> allDistList = new ArrayList<>();
            Collections.addAll(allDistList, Models.UGANDA_DISTRICTS);
            Spinner dSelectSp = new Spinner(this);
            dSelectSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, allDistList));
            UiHelper.styleSpinner(this, dSelectSp);
            int matchIdx = 0;
            for (int i = 0; i < allDistList.size(); i++) {
                if (LocationHelper.isSameDistrict(allDistList.get(i), districtFilterSelection)) {
                    matchIdx = i;
                    break;
                }
            }
            dSelectSp.setSelection(matchIdx);
            final int initialSpIdx = matchIdx;
            dSelectSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
                private boolean firstFire = true;
                @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                    if (firstFire) {
                        firstFire = false;
                        return;
                    }
                    if (pos != initialSpIdx) {
                        String chosen = allDistList.get(pos);
                        districtFilterSelection = chosen;
                        userLocation = chosen;
                        LocationHelper.saveLocation(MainActivity.this, chosen, "manual");
                        districtExplorerPage = 1;
                        renderCurrentTab();
                    }
                }
                @Override public void onNothingSelected(AdapterView<?> parent) {}
            });
            distExplorerHeader.addView(dSelectSp, UiHelper.marginBottom(this, 12));
            body.addView(distExplorerHeader);

            List<Models.Advertisement> distMatches = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (LocationHelper.isSameDistrict(ad.district, districtFilterSelection)) {
                    distMatches.add(ad);
                }
            }
            if (distMatches.isEmpty()) {
                body.addView(UiHelper.emptyCard(this,
                        "No active listings in " + districtFilterSelection,
                        "Be the first seller to advertise in " + districtFilterSelection + "!",
                        "Post Ad Here", () -> switchTab(2)), UiHelper.marginBottom(this, 14));
            } else {
                int perPage = 8;
                int totalPages = Math.max(1, (int) Math.ceil(distMatches.size() / (double) perPage));
                if (districtExplorerPage > totalPages) districtExplorerPage = totalPages;
                if (districtExplorerPage < 1) districtExplorerPage = 1;
                int startIdx = (districtExplorerPage - 1) * perPage;
                int endIdx = Math.min(startIdx + perPage, distMatches.size());
                List<Models.Advertisement> pageSlice = distMatches.subList(startIdx, endIdx);
                addTwoColumnGrid(body, pageSlice, pageSlice.size());

                if (totalPages > 1) {
                    LinearLayout pagRow = new LinearLayout(this);
                    pagRow.setOrientation(LinearLayout.HORIZONTAL);
                    pagRow.setGravity(Gravity.CENTER_VERTICAL);
                    TextView pagInfo = new TextView(this);
                    pagInfo.setText((startIdx + 1) + "-" + endIdx + " of " + distMatches.size() + " in " + districtFilterSelection);
                    pagInfo.setTextColor(UiHelper.SLATE_600);
                    pagInfo.setTextSize(11.5f);
                    pagInfo.setTypeface(null, Typeface.BOLD);
                    pagInfo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                    pagRow.addView(pagInfo);

                    Button prevBtn = UiHelper.smallPillButton(this, "Prev", Color.WHITE, UiHelper.SLATE_900);
                    prevBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 8));
                    prevBtn.setMinHeight(UiHelper.dp(this, 38));
                    prevBtn.setMinimumHeight(UiHelper.dp(this, 38));
                    prevBtn.setEnabled(districtExplorerPage > 1);
                    prevBtn.setOnClickListener(v -> {
                        districtExplorerPage = Math.max(1, districtExplorerPage - 1);
                        renderCurrentTab();
                    });
                    pagRow.addView(prevBtn);

                    TextView pgBadge = UiHelper.badgeTv(this, districtExplorerPage + "/" + totalPages, UiHelper.EMERALD, Color.WHITE);
                    LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    pbLp.leftMargin = UiHelper.dp(this, 6);
                    pbLp.rightMargin = UiHelper.dp(this, 6);
                    pagRow.addView(pgBadge, pbLp);

                    Button nextBtn = UiHelper.smallPillButton(this, "Next", Color.WHITE, UiHelper.SLATE_900);
                    nextBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 8));
                    nextBtn.setMinHeight(UiHelper.dp(this, 38));
                    nextBtn.setMinimumHeight(UiHelper.dp(this, 38));
                    nextBtn.setEnabled(districtExplorerPage < totalPages);
                    nextBtn.setOnClickListener(v -> {
                        districtExplorerPage = Math.min(totalPages, districtExplorerPage + 1);
                        renderCurrentTab();
                    });
                    pagRow.addView(nextBtn);
                    body.addView(pagRow, UiHelper.marginBottom(this, 14));
                }
            }

            // Dedicated Recent Ads Banner
            LinearLayout recentPromo = new LinearLayout(this);
            recentPromo.setOrientation(LinearLayout.HORIZONTAL);
            recentPromo.setGravity(Gravity.CENTER_VERTICAL);
            recentPromo.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 12));
            recentPromo.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 12), UiHelper.dp(this, 14), UiHelper.dp(this, 12));

            LinearLayout recInfo = new LinearLayout(this);
            recInfo.setOrientation(LinearLayout.VERTICAL);
            recInfo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            TextView rTitle = UiHelper.sectionHeader(this, "Recent Ads (" + activeAds.size() + ")");
            recInfo.addView(rTitle);
            TextView rSub = new TextView(this);
            rSub.setText("Browse newest listings posted across all districts");
            rSub.setTextColor(UiHelper.SLATE_600);
            rSub.setTextSize(12);
            recInfo.addView(rSub);
            recentPromo.addView(recInfo);

            Button rOpenBtn = UiHelper.smallPillButton(this, "Open Recent Ads \u2192", UiHelper.ORANGE, Color.WHITE);
            rOpenBtn.setOnClickListener(v -> switchTab(5));
            recentPromo.addView(rOpenBtn);
            body.addView(recentPromo, UiHelper.marginBottom(this, 14));
        }

        // Browse Categories Chips
        body.addView(UiHelper.sectionHeader(this, "Browse Categories"), UiHelper.marginBottom(this, 8));
        body.addView(buildCategoryChipsRow(false), UiHelper.marginBottom(this, 16));

        page.addView(body);

        // 3. Full Dark Slate Footer matching Footer.tsx
        page.addView(buildNativeFooter(), UiHelper.fullWidthParams());

        sv.addView(page, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return sv;
    }

    private View buildNativeFooter() {
        LinearLayout footer = new LinearLayout(this);
        footer.setOrientation(LinearLayout.VERTICAL);
        footer.setBackgroundColor(UiHelper.SLATE_900);
        footer.setPadding(UiHelper.dp(this, 16), UiHelper.dp(this, 16), UiHelper.dp(this, 16), UiHelper.dp(this, 18));

        LinearLayout brandRow = new LinearLayout(this);
        brandRow.setOrientation(LinearLayout.HORIZONTAL);
        brandRow.setGravity(Gravity.CENTER_VERTICAL);
        ImageView fLogo = new ImageView(this);
        fLogo.setImageResource(R.drawable.app_logo_square);
        fLogo.setBackground(UiHelper.roundedBg(this, Color.WHITE, 6));
        LinearLayout.LayoutParams flLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 28), UiHelper.dp(this, 28));
        flLp.rightMargin = UiHelper.dp(this, 8);
        fLogo.setLayoutParams(flLp);
        brandRow.addView(fLogo);

        LinearLayout fTxtCol = new LinearLayout(this);
        fTxtCol.setOrientation(LinearLayout.VERTICAL);
        TextView fn = new TextView(this);
        fn.setText("Kumpi Market Uganda");
        fn.setTextColor(Color.WHITE);
        fn.setTextSize(13.5f);
        fn.setTypeface(null, Typeface.BOLD);
        fTxtCol.addView(fn);
        TextView ft = new TextView(this);
        ft.setText("Buy & Sell. Connect. Grow. \u2022 Official Android App");
        ft.setTextColor(Color.parseColor("#6EE7B7"));
        ft.setTextSize(10.5f);
        fTxtCol.addView(ft);
        brandRow.addView(fTxtCol);
        footer.addView(brandRow, UiHelper.marginBottom(this, 8));

        TextView fDesc = new TextView(this);
        fDesc.setText("Uganda's direct classifieds across Kampala, Wakiso, Jinja, Mbarara, Gulu, Lira & all 137 districts. Current area: " + userLocation);
        fDesc.setTextColor(Color.parseColor("#CBD5E1"));
        fDesc.setTextSize(11);
        footer.addView(fDesc, UiHelper.marginBottom(this, 12));

        // 2-Column Links Grid: Top Categories | Platform & Trust
        LinearLayout linksGrid = new LinearLayout(this);
        linksGrid.setOrientation(LinearLayout.HORIZONTAL);

        LinearLayout col1 = new LinearLayout(this);
        col1.setOrientation(LinearLayout.VERTICAL);
        col1.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView c1Hdr = new TextView(this);
        c1Hdr.setText("TOP CATEGORIES");
        c1Hdr.setTextColor(Color.WHITE);
        c1Hdr.setTextSize(10.5f);
        c1Hdr.setTypeface(null, Typeface.BOLD);
        col1.addView(c1Hdr, UiHelper.marginBottom(this, 4));
        String[][] topCats = new String[][]{
                {"Electronics & Computers", "cat_electronics"},
                {"Vehicles & Motorcycles", "cat_vehicles"},
                {"Property & Houses", "cat_property_sale"},
                {"Agriculture & Produce", "cat_agriculture"},
                {"Solar Power Systems", "cat_furniture"}
        };
        for (final String[] tc : topCats) {
            col1.addView(makeFooterLink(tc[0], () -> {
                selectedCategoryId = tc[1];
                switchTab(1);
            }));
        }

        LinearLayout col2 = new LinearLayout(this);
        col2.setOrientation(LinearLayout.VERTICAL);
        col2.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView c2Hdr = new TextView(this);
        c2Hdr.setText("PLATFORM & TRUST");
        c2Hdr.setTextColor(Color.WHITE);
        c2Hdr.setTextSize(10.5f);
        c2Hdr.setTypeface(null, Typeface.BOLD);
        col2.addView(c2Hdr, UiHelper.marginBottom(this, 4));
        col2.addView(makeFooterLink("How It Works", () -> MarketplaceDialogs.showHowItWorksDialog(this)));
        col2.addView(makeFooterLink("Listing Fees & Packages", () -> MarketplaceDialogs.showPricingPackagesDialog(this)));
        col2.addView(makeFooterLink("My Dashboard", () -> {
            if (currentUser == null) openAuthFromPrompt(false);
            else {
                dashboardSubTab = 0;
                switchTab(4);
            }
        }));
        col2.addView(makeFooterLink("Recent Ads", () -> switchTab(5)));
        col2.addView(makeFooterLink("Buyer Wanted Leads", () -> switchTab(3)));

        linksGrid.addView(col1);
        linksGrid.addView(col2);
        footer.addView(linksGrid, UiHelper.marginBottom(this, 12));

        // Safety & Support Card
        LinearLayout supCard = new LinearLayout(this);
        supCard.setOrientation(LinearLayout.VERTICAL);
        supCard.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#1E293B"), Color.parseColor("#334155"), 10));
        supCard.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));
        TextView safetyTv = new TextView(this);
        safetyTv.setText("Safety: Inspect goods in person before paying. MTN (*165#) \u2022 Airtel (*185#) \u2022 UGX.");
        safetyTv.setTextColor(Color.parseColor("#E2E8F0"));
        safetyTv.setTextSize(10.5f);
        supCard.addView(safetyTv, UiHelper.marginBottom(this, 4));

        TextView supEmailLink = new TextView(this);
        supEmailLink.setText("Official Support: support@kumpimarketuganda.com  (Tap to Contact)");
        supEmailLink.setTextColor(Color.parseColor("#6EE7B7"));
        supEmailLink.setTextSize(11);
        supEmailLink.setTypeface(null, Typeface.BOLD);
        supEmailLink.setOnClickListener(v -> MarketplaceDialogs.showSupportDialog(this));
        supCard.addView(supEmailLink);
        footer.addView(supCard, UiHelper.marginBottom(this, 10));

        TextView copyTv = new TextView(this);
        copyTv.setText("\u00A9 2026 Kumpi Market Uganda \u2022 Connecting verified sellers with active buyers nationwide.");
        copyTv.setTextColor(Color.parseColor("#94A3B8"));
        copyTv.setTextSize(10);
        copyTv.setGravity(Gravity.CENTER);
        footer.addView(copyTv);
        return footer;
    }

    private TextView makeFooterLink(String label, final Runnable onClick) {
        TextView tv = new TextView(this);
        tv.setText(label);
        tv.setTextColor(Color.parseColor("#E2E8F0"));
        tv.setTextSize(11);
        tv.setPadding(0, UiHelper.dp(this, 3), UiHelper.dp(this, 4), UiHelper.dp(this, 3));
        tv.setOnClickListener(v -> onClick.run());
        return tv;
    }

    private Button makeQuickChip(String text, boolean highlighted, Runnable onClick) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setSingleLine(true);
        b.setTextSize(11.5f);
        b.setMinHeight(UiHelper.dp(this, 36));
        b.setMinimumHeight(UiHelper.dp(this, 36));
        b.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 6), UiHelper.dp(this, 12), UiHelper.dp(this, 6));
        if (highlighted) {
            b.setTextColor(Color.parseColor("#A7F3D0"));
            b.setTypeface(null, Typeface.BOLD);
            b.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#4410B981"), Color.parseColor("#9934D399"), 8));
        } else {
            b.setTextColor(Color.WHITE);
            b.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#2BFFFFFF"), Color.parseColor("#47FFFFFF"), 8));
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.rightMargin = UiHelper.dp(this, 8);
        b.setLayoutParams(lp);
        b.setOnClickListener(v -> onClick.run());
        return b;
    }

    public void addTwoColumnGrid(LinearLayout parent, List<Models.Advertisement> ads, int maxCount) {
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

    public boolean canDeleteListing(Models.Advertisement ad) {
        if (currentUser == null || ad == null) return false;
        if (currentUser.isAdmin()) return true;
        return currentUser.id != null && !currentUser.id.isEmpty() && currentUser.id.equals(ad.sellerId);
    }

    public void shareListing(final Models.Advertisement ad) {
        if (ad == null) return;
        FirebaseRestClient.incrementListingMetric(ad.id, "sharesCount", 1);
        String url = "https://www.kumpimarketuganda.com/?ad=" + ad.id;
        String text = "Check out this listing on Kumpi Market Uganda:\n*" + ad.title + "*\nPrice: "
                + Models.formatUgx(ad.price) + " (" + ad.district + ")\n" + url;
        try {
            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType("text/plain");
            share.putExtra(Intent.EXTRA_SUBJECT, ad.title);
            share.putExtra(Intent.EXTRA_TEXT, text);
            startActivity(Intent.createChooser(share, "Share Listing"));
        } catch (Exception ignored) {
        }
    }

    private View buildGridListingCard(final Models.Advertisement ad) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        card.setElevation(UiHelper.dp(this, 1));

        // 1. Image Container with Top-Left Package Badge & Top-Right Trash / Share / Heart Circles
        FrameLayout imgWrap = new FrameLayout(this);
        ImageView thumb = new ImageView(this);
        thumb.setScaleType(ImageView.ScaleType.CENTER_CROP);
        thumb.setBackgroundColor(UiHelper.SLATE_100);
        thumb.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(this, 120)));
        ImageLoader.load(ad.images.isEmpty() ? null : ad.images.get(0), thumb);
        imgWrap.addView(thumb);

        String pkg = ad.packageId != null ? ad.packageId.toLowerCase() : "";
        if (ad.isPromoted || "featured".equals(pkg) || "urgent".equals(pkg) || "boosted".equals(pkg) || "business".equals(pkg)) {
            int pBg = Color.parseColor("#FBBF24");
            int pFg = Color.parseColor("#451A03");
            String pLbl = "FEATURED";
            if ("urgent".equals(pkg)) {
                pBg = Color.parseColor("#E11D48");
                pFg = Color.WHITE;
                pLbl = "URGENT";
            } else if ("boosted".equals(pkg)) {
                pBg = Color.parseColor("#4F46E5");
                pFg = Color.WHITE;
                pLbl = "BOOSTED";
            } else if ("business".equals(pkg)) {
                pBg = Color.parseColor("#047857");
                pFg = Color.WHITE;
                pLbl = "BUSINESS";
            }
            TextView badge = UiHelper.badgeTv(this, pLbl, pBg, pFg);
            badge.setTextSize(9f);
            FrameLayout.LayoutParams bLp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
            bLp.leftMargin = UiHelper.dp(this, 6);
            bLp.topMargin = UiHelper.dp(this, 6);
            imgWrap.addView(badge, bLp);
        }

        // Top-Right Circular Action Buttons
        LinearLayout topRightBtns = new LinearLayout(this);
        topRightBtns.setOrientation(LinearLayout.HORIZONTAL);
        FrameLayout.LayoutParams trLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
        trLp.rightMargin = UiHelper.dp(this, 6);
        trLp.topMargin = UiHelper.dp(this, 6);

        if (canDeleteListing(ad)) {
            FrameLayout delBtn = new FrameLayout(this);
            delBtn.setBackground(UiHelper.circleBg(this, UiHelper.RED, Color.parseColor("#991B1B"), 1));
            LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(UiHelper.dp(this, 28), UiHelper.dp(this, 28));
            dlp.rightMargin = UiHelper.dp(this, 4);
            delBtn.setLayoutParams(dlp);
            ImageView di = new ImageView(this);
            di.setImageBitmap(UiHelper.drawVectorIcon(this, "trash", Color.WHITE, 14));
            di.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 14), UiHelper.dp(this, 14), Gravity.CENTER));
            delBtn.addView(di);
            delBtn.setOnClickListener(v -> confirmDeleteAd(ad));
            topRightBtns.addView(delBtn);
        }

        FrameLayout shBtn = new FrameLayout(this);
        shBtn.setBackground(UiHelper.circleBg(this, Color.WHITE, UiHelper.SLATE_300, 1));
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(UiHelper.dp(this, 28), UiHelper.dp(this, 28));
        slp.rightMargin = UiHelper.dp(this, 4);
        shBtn.setLayoutParams(slp);
        ImageView si = new ImageView(this);
        si.setImageBitmap(UiHelper.drawVectorIcon(this, "share", UiHelper.SLATE_900, 14));
        si.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 14), UiHelper.dp(this, 14), Gravity.CENTER));
        shBtn.addView(si);
        shBtn.setOnClickListener(v -> shareListing(ad));
        topRightBtns.addView(shBtn);

        boolean isFav = favoriteIds.contains(ad.id);
        FrameLayout favBtn = new FrameLayout(this);
        favBtn.setBackground(UiHelper.circleBg(this, Color.WHITE, UiHelper.SLATE_300, 1));
        favBtn.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 28), UiHelper.dp(this, 28)));
        ImageView fi = new ImageView(this);
        fi.setImageBitmap(UiHelper.drawVectorIcon(this, isFav ? "heart_filled" : "heart",
                isFav ? UiHelper.RED : UiHelper.SLATE_900, 14));
        fi.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 14), UiHelper.dp(this, 14), Gravity.CENTER));
        favBtn.addView(fi);
        favBtn.setOnClickListener(v -> {
            toggleFavorite(ad);
            renderCurrentTab();
        });
        topRightBtns.addView(favBtn);

        imgWrap.addView(topRightBtns, trLp);
        card.addView(imgWrap);

        // 2. Content Section (Matching ListingCard.tsx)
        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

        // Meta Row: Pin + District  |  Near you / Subcategory
        LinearLayout locRow = new LinearLayout(this);
        locRow.setOrientation(LinearLayout.HORIZONTAL);
        locRow.setGravity(Gravity.CENTER_VERTICAL);

        ImageView pinIv = new ImageView(this);
        pinIv.setImageBitmap(UiHelper.drawVectorIcon(this, "pin", UiHelper.SLATE_600, 12));
        LinearLayout.LayoutParams pinLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 12), UiHelper.dp(this, 12));
        pinLp.rightMargin = UiHelper.dp(this, 3);
        pinIv.setLayoutParams(pinLp);
        locRow.addView(pinIv);

        String distStr = Models.nonEmpty(ad.district, "Uganda");
        String subStr = Models.nonEmpty(ad.subcategory, "");
        String titleStr = Models.nonEmpty(ad.title, "Marketplace Listing");
        String sellerStr = Models.nonEmpty(ad.sellerName, "Verified Seller");

        TextView distTv = new TextView(this);
        distTv.setText(distStr);
        distTv.setTextColor(UiHelper.SLATE_600);
        distTv.setTextSize(10.5f);
        distTv.setTypeface(null, Typeface.BOLD);
        distTv.setSingleLine(true);
        distTv.setEllipsize(TextUtils.TruncateAt.END);
        distTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        locRow.addView(distTv);

        if (LocationHelper.isSameDistrict(distStr, userLocation)) {
            TextView nearBadge = UiHelper.badgeTv(this, "Near you", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
            nearBadge.setTextSize(9f);
            locRow.addView(nearBadge);
        } else if (!subStr.isEmpty()) {
            TextView subTv = new TextView(this);
            subTv.setText(subStr);
            subTv.setTextColor(UiHelper.SLATE_600);
            subTv.setTextSize(9.5f);
            subTv.setMaxWidth(UiHelper.dp(this, 68));
            subTv.setSingleLine(true);
            subTv.setEllipsize(TextUtils.TruncateAt.END);
            locRow.addView(subTv);
        }
        info.addView(locRow);

        // Title (2 lines)
        TextView tTv = new TextView(this);
        tTv.setText(titleStr);
        tTv.setTextColor(UiHelper.SLATE_900);
        tTv.setTextSize(12.5f);
        tTv.setTypeface(null, Typeface.BOLD);
        tTv.setMaxLines(2);
        tTv.setMinLines(2);
        tTv.setEllipsize(TextUtils.TruncateAt.END);
        tTv.setPadding(0, UiHelper.dp(this, 4), 0, 0);
        info.addView(tTv);

        // Price Row + Negotiable / Contact tag
        LinearLayout priceRow = new LinearLayout(this);
        priceRow.setOrientation(LinearLayout.HORIZONTAL);
        priceRow.setGravity(Gravity.CENTER_VERTICAL);
        priceRow.setPadding(0, UiHelper.dp(this, 4), 0, UiHelper.dp(this, 6));

        TextView pTv = new TextView(this);
        pTv.setText(Models.formatUgx(ad.price));
        pTv.setTextColor(UiHelper.SLATE_900);
        pTv.setTextSize(13f);
        pTv.setTypeface(null, Typeface.BOLD);
        pTv.setSingleLine(true);
        pTv.setEllipsize(TextUtils.TruncateAt.END);
        pTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        priceRow.addView(pTv);

        if ("negotiable".equals(ad.priceType)) {
            TextView negTv = new TextView(this);
            negTv.setText("Neg.");
            negTv.setTextColor(UiHelper.SLATE_600);
            negTv.setTextSize(9.5f);
            negTv.setTypeface(null, Typeface.BOLD);
            priceRow.addView(negTv);
        } else if ("contact_for_price".equals(ad.priceType)) {
            TextView cfpTv = new TextView(this);
            cfpTv.setText("Contact");
            cfpTv.setTextColor(UiHelper.SLATE_600);
            cfpTv.setTextSize(9.5f);
            cfpTv.setTypeface(null, Typeface.BOLD);
            priceRow.addView(cfpTv);
        }
        info.addView(priceRow);

        // Hairline Divider
        View hair = new View(this);
        hair.setBackgroundColor(UiHelper.SLATE_100);
        hair.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, UiHelper.dp(this, 1)));
        info.addView(hair);

        // Footer Row: Seller Name + Verified Tick | WhatsApp + Call Icon Buttons
        LinearLayout sellerRow = new LinearLayout(this);
        sellerRow.setOrientation(LinearLayout.HORIZONTAL);
        sellerRow.setGravity(Gravity.CENTER_VERTICAL);
        sellerRow.setPadding(0, UiHelper.dp(this, 6), 0, 0);

        LinearLayout sellerLeft = new LinearLayout(this);
        sellerLeft.setOrientation(LinearLayout.HORIZONTAL);
        sellerLeft.setGravity(Gravity.CENTER_VERTICAL);
        sellerLeft.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView sellerTv = new TextView(this);
        sellerTv.setText(sellerStr);
        sellerTv.setTextColor(UiHelper.SLATE_900);
        sellerTv.setTextSize(10.5f);
        sellerTv.setTypeface(null, Typeface.BOLD);
        sellerTv.setSingleLine(true);
        sellerTv.setEllipsize(TextUtils.TruncateAt.END);
        sellerLeft.addView(sellerTv);

        if (ad.sellerVerified) {
            ImageView verIv = new ImageView(this);
            verIv.setImageBitmap(UiHelper.drawVectorIcon(this, "verified", UiHelper.EMERALD, 13));
            LinearLayout.LayoutParams vLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 13), UiHelper.dp(this, 13));
            vLp.leftMargin = UiHelper.dp(this, 3);
            verIv.setLayoutParams(vLp);
            sellerLeft.addView(verIv);
        }
        sellerRow.addView(sellerLeft);

        String waPhone = !Models.nonEmpty(ad.sellerWhatsapp, "").isEmpty()
                ? Models.nonEmpty(ad.sellerWhatsapp, "")
                : Models.nonEmpty(ad.sellerPhone, "");
        if (!waPhone.isEmpty()) {
            FrameLayout waIconBtn = new FrameLayout(this);
            waIconBtn.setBackground(UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, Color.parseColor("#6EE7B7"), 8));
            LinearLayout.LayoutParams wLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 32), UiHelper.dp(this, 32));
            wLp.rightMargin = UiHelper.dp(this, 6);
            waIconBtn.setLayoutParams(wLp);
            ImageView wi = new ImageView(this);
            wi.setImageBitmap(UiHelper.drawVectorIcon(this, "whatsapp", UiHelper.EMERALD_DARK, 15));
            wi.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 15), UiHelper.dp(this, 15), Gravity.CENTER));
            waIconBtn.addView(wi);
            waIconBtn.setOnClickListener(v -> {
                ad.whatsappClicksCount += 1;
                FirebaseRestClient.incrementListingMetric(ad.id, "whatsappClicksCount", ad.whatsappClicksCount);
                openWhatsApp(waPhone, "Hello " + sellerStr + ", I saw your listing \"" + titleStr + "\" on Kumpi Market Uganda.");
            });
            sellerRow.addView(waIconBtn);
        }

        FrameLayout callIconBtn = new FrameLayout(this);
        callIconBtn.setBackground(UiHelper.outlinedBg(this, UiHelper.SLATE_100, UiHelper.SLATE_300, 8));
        callIconBtn.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 32), UiHelper.dp(this, 32)));
        ImageView ci = new ImageView(this);
        ci.setImageBitmap(UiHelper.drawVectorIcon(this, "phone", UiHelper.SLATE_900, 15));
        ci.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 15), UiHelper.dp(this, 15), Gravity.CENTER));
        callIconBtn.addView(ci);
        callIconBtn.setOnClickListener(v -> {
            ad.phoneClicksCount += 1;
            FirebaseRestClient.incrementListingMetric(ad.id, "phoneClicksCount", ad.phoneClicksCount);
            dialPhone(Models.nonEmpty(ad.sellerPhone, ""));
        });
        sellerRow.addView(callIconBtn);

        info.addView(sellerRow);
        card.addView(info);
        card.setOnClickListener(v -> MarketplaceDialogs.showListingDetail(this, ad));
        return card;
    }

    // ==================== TAB 1: BROWSE ====================

    private View buildBrowseView() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        List<Models.Advertisement> activeAds = getActiveAds();

        EditText searchBox = UiHelper.makeInput(this, "Search items, districts, categories...");
        searchBox.setText(searchQuery);
        col.addView(searchBox, UiHelper.marginBottom(this, 10));

        col.addView(buildCategoryChipsRow(true), UiHelper.marginBottom(this, 10));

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
        UiHelper.styleSpinner(this, districtSpinner);
        districtSpinner.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 46), 1.3f));
        filterRow.addView(districtSpinner);

        Spinner sortSpinner = new Spinner(this);
        final String[] sortKeys = new String[]{"newest", "price_asc", "price_desc"};
        sortSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Newest", "Price: Low–High", "Price: High–Low"}));
        UiHelper.styleSpinner(this, sortSpinner);
        int sIdx = "price_asc".equals(browseSort) ? 1 : ("price_desc".equals(browseSort) ? 2 : 0);
        sortSpinner.setSelection(sIdx);
        LinearLayout.LayoutParams spLp = new LinearLayout.LayoutParams(0, UiHelper.dp(this, 46), 1f);
        spLp.leftMargin = UiHelper.dp(this, 8);
        sortSpinner.setLayoutParams(spLp);
        filterRow.addView(sortSpinner);
        col.addView(filterRow, UiHelper.marginBottom(this, 10));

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
        col.addView(metaRow, UiHelper.marginBottom(this, 12));

        LinearLayout resultsContainer = new LinearLayout(this);
        resultsContainer.setOrientation(LinearLayout.VERTICAL);
        col.addView(resultsContainer, UiHelper.fullWidthParams());

        Runnable applyFilter = () -> {
            resultsContainer.removeAllViews();
            String q = searchQuery.trim().toLowerCase();
            List<Models.Advertisement> matches = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                boolean matchQ = q.isEmpty()
                        || Models.nonEmpty(ad.title, "").toLowerCase().contains(q)
                        || Models.nonEmpty(ad.description, "").toLowerCase().contains(q)
                        || Models.nonEmpty(ad.categoryName, "").toLowerCase().contains(q)
                        || Models.nonEmpty(ad.subcategory, "").toLowerCase().contains(q)
                        || Models.nonEmpty(ad.district, "").toLowerCase().contains(q);
                boolean matchCat = "all".equals(selectedCategoryId) || selectedCategoryId.equals(ad.categoryId);
                boolean matchDist = "All Districts".equals(selectedDistrict) || selectedDistrict.equalsIgnoreCase(Models.nonEmpty(ad.district, ""));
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
                addTwoColumnGrid(resultsContainer, matches, matches.size());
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
        col.setOrientation(LinearLayout.VERTICAL);
        List<Models.Advertisement> activeAds = getActiveAds();

        // Header Banner
        LinearLayout headerCard = new LinearLayout(this);
        headerCard.setOrientation(LinearLayout.HORIZONTAL);
        headerCard.setGravity(Gravity.CENTER_VERTICAL);
        headerCard.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 14));
        headerCard.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14));

        LinearLayout hInfo = new LinearLayout(this);
        hInfo.setOrientation(LinearLayout.VERTICAL);
        hInfo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView hTitle = UiHelper.sectionHeader(this, "Recent Ads");
        hTitle.setTextSize(18);
        hInfo.addView(hTitle);
        TextView hSub = new TextView(this);
        hSub.setText("Newest listings across Uganda, ordered from most recent");
        hSub.setTextColor(UiHelper.SLATE_600);
        hSub.setTextSize(12);
        hInfo.addView(hSub);
        headerCard.addView(hInfo);

        Button refreshBtn = UiHelper.smallPillButton(this, "Refresh", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        refreshBtn.setOnClickListener(v -> refreshAllData());
        headerCard.addView(refreshBtn);
        col.addView(headerCard, UiHelper.marginBottom(this, 12));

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
            lp.rightMargin = UiHelper.dp(this, 8);
            b.setLayoutParams(lp);
            b.setOnClickListener(v -> {
                recentTimeRange = r[0];
                renderCurrentTab();
            });
            tRow.addView(b);
        }
        tHsv.addView(tRow);
        col.addView(tHsv, UiHelper.marginBottom(this, 12));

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
            addTwoColumnGrid(col, filtered, filtered.size());
        }
        return makeScrollablePage(col);
    }

    // ==================== TAB 2: POST AD (WITH GALLERY PHOTOS & PACKAGES) ====================

    private View buildPostAdView() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        TextView heading = UiHelper.sectionHeader(this, "Post a New Advertisement");
        heading.setTextSize(19.5f);
        col.addView(heading, UiHelper.marginBottom(this, 4));

        TextView sub = new TextView(this);
        sub.setText("Add up to 4 real photos, pick your district & package, and publish via MTN MoMo or Airtel Money.");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12.5f);
        col.addView(sub, UiHelper.marginBottom(this, 12));

        if (currentUser == null) {
            col.addView(UiHelper.emptyCard(this,
                    "Sign In Required to Post an Ad",
                    "Sign in with Google or register a Regular or Business account in seconds to post ads across Uganda.",
                    "Sign In / Register",
                    () -> openAuthFromPrompt(false)), UiHelper.marginBottom(this, 14));
            return makeScrollablePage(col);
        }
        if (currentUser.isSuspended()) {
            col.addView(UiHelper.errorBox(this,
                    "Account Suspended: Posting new advertisements is disabled. Reason: "
                            + Models.nonEmpty(currentUser.suspensionReason, "Restricted by Administrator."),
                    null), UiHelper.marginBottom(this, 14));
            return makeScrollablePage(col);
        }
        if (!currentUser.canPostAds) {
            col.addView(UiHelper.errorBox(this,
                    "Posting advertisements is currently disabled for your account.",
                    null), UiHelper.marginBottom(this, 14));
            return makeScrollablePage(col);
        }

        if (!FirebaseRestClient.hasValidOrRefreshableAuth(this)) {
            LinearLayout authWarn = new LinearLayout(this);
            authWarn.setOrientation(LinearLayout.VERTICAL);
            authWarn.setBackground(UiHelper.outlinedBg(this, UiHelper.AMBER_BG, UiHelper.AMBER, 12));
            authWarn.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 12), UiHelper.dp(this, 14), UiHelper.dp(this, 12));

            TextView wt = new TextView(this);
            wt.setText("Refresh Google Sign-In Before Publishing");
            wt.setTextColor(UiHelper.SLATE_900);
            wt.setTextSize(14);
            wt.setTypeface(null, Typeface.BOLD);
            authWarn.addView(wt, UiHelper.marginBottom(this, 4));

            TextView ws = new TextView(this);
            ws.setText("Your Google security token expired or wasn't saved yet. Tap below to re-verify your Google account — any details you type stay saved.");
            ws.setTextColor(UiHelper.SLATE_600);
            ws.setTextSize(12.5f);
            authWarn.addView(ws, UiHelper.marginBottom(this, 10));

            Button refreshAuthBtn = UiHelper.primaryButton(this, "Refresh Google Sign-In");
            refreshAuthBtn.setOnClickListener(v -> openAuthFromPrompt(false));
            authWarn.addView(refreshAuthBtn, UiHelper.fullWidthParams());
            col.addView(authWarn, UiHelper.marginBottom(this, 12));
        }

        // Photo Picker Strip
        col.addView(UiHelper.sectionHeader(this, "Product Photos (" + postPickedImages.size() + "/4)"), UiHelper.marginBottom(this, 6));
        LinearLayout photoBox = new LinearLayout(this);
        photoBox.setOrientation(LinearLayout.VERTICAL);
        photoBox.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 12));
        photoBox.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));

        if (!postPickedImages.isEmpty()) {
            HorizontalScrollView pHsv = new HorizontalScrollView(this);
            LinearLayout pRow = new LinearLayout(this);
            pRow.setOrientation(LinearLayout.HORIZONTAL);
            for (int i = 0; i < postPickedImages.size(); i++) {
                final int idx = i;
                LinearLayout cell = new LinearLayout(this);
                cell.setOrientation(LinearLayout.VERTICAL);
                cell.setGravity(Gravity.CENTER_HORIZONTAL);
                LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 86), ViewGroup.LayoutParams.WRAP_CONTENT);
                cLp.rightMargin = UiHelper.dp(this, 10);
                cell.setLayoutParams(cLp);

                ImageView iv = new ImageView(this);
                iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
                iv.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 82), UiHelper.dp(this, 82)));
                iv.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_100, 8));
                Bitmap bmp = ImageLoader.decodeDataUriBitmap(postPickedImages.get(idx));
                if (bmp != null) iv.setImageBitmap(bmp);
                cell.addView(iv);

                Button rmBtn = UiHelper.smallPillButton(this, "Remove", UiHelper.RED_BG, UiHelper.RED);
                LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                rLp.topMargin = UiHelper.dp(this, 6);
                rmBtn.setLayoutParams(rLp);
                rmBtn.setOnClickListener(v -> {
                    postPickedImages.remove(idx);
                    renderCurrentTab();
                });
                cell.addView(rmBtn);
                pRow.addView(cell);
            }
            pHsv.addView(pRow);
            photoBox.addView(pHsv, UiHelper.marginBottom(this, 10));
        }

        Button pickPhotoBtn = UiHelper.secondaryButton(this, "+ Choose Photos from Phone Gallery");
        photoBox.addView(pickPhotoBtn, UiHelper.fullWidthParams());
        col.addView(photoBox, UiHelper.marginBottom(this, 12));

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
        UiHelper.styleSpinner(this, priceTypeSp);

        final String[] condKeys = new String[]{"used_good", "new", "used_like_new", "used_fair", "not_applicable"};
        Spinner condSp = new Spinner(this);
        condSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Used - Good", "Brand New", "Used - Like New", "Used - Fair", "N/A"}));
        UiHelper.styleSpinner(this, condSp);

        // Category & Cascading Subcategory
        final List<Models.CategoryOption> postCats = new ArrayList<>();
        for (Models.CategoryOption c : categories) {
            if (!"all".equals(c.id)) postCats.add(c);
        }
        Spinner catSpinner = new Spinner(this);
        catSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, postCats));
        UiHelper.styleSpinner(this, catSpinner);

        Spinner subCatSpinner = new Spinner(this);
        UiHelper.styleSpinner(this, subCatSpinner);
        catSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                Models.CategoryOption sel = postCats.get(pos);
                List<String> subs = (sel.subcategories != null && !sel.subcategories.isEmpty())
                        ? sel.subcategories : Collections.singletonList("General");
                subCatSpinner.setAdapter(new ArrayAdapter<>(MainActivity.this, android.R.layout.simple_spinner_dropdown_item, subs));
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        // District Spinner (uses userLocation when signed out or currentUser.district when signed in)
        Spinner distSpinner = new Spinner(this);
        distSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, Models.UGANDA_DISTRICTS));
        UiHelper.styleSpinner(this, distSpinner);
        String defaultPostDist = (currentUser != null && !currentUser.district.isEmpty())
                ? currentUser.district : userLocation;
        for (int i = 0; i < Models.UGANDA_DISTRICTS.length; i++) {
            if (LocationHelper.isSameDistrict(Models.UGANDA_DISTRICTS[i], defaultPostDist)) {
                distSpinner.setSelection(i);
                break;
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

        // Dynamic Packages Filtered by Account Type (Regular vs Business)
        List<Models.ListingPackage> resolvedPkgs = Models.getPackagesForAccount(settings, currentUser, false, false);
        if (resolvedPkgs.isEmpty()) {
            for (Models.ListingPackage dp : Models.buildDefaultPackages().values()) {
                if (!dp.isRenewal && !"renew".equals(dp.id)) resolvedPkgs.add(dp);
            }
        }
        final List<Models.ListingPackage> eligiblePkgs = resolvedPkgs;

        TextView pkgNoteTv = new TextView(this);
        boolean isBizAccount = currentUser != null && (currentUser.isBusinessAccount() || currentUser.isAdmin());
        pkgNoteTv.setText(isBizAccount
                ? "Business Account: All Regular packages + Business Pro, Business Golden & Diamond unlocked (single-product listings supported on every package)."
                : "Regular Account: Showing Standard, Featured, Boosted & Agent single-product packages.");
        pkgNoteTv.setTextColor(UiHelper.SLATE_600);
        pkgNoteTv.setTextSize(11.5f);

        RadioGroup pkgGroup = new RadioGroup(this);
        pkgGroup.setOrientation(LinearLayout.VERTICAL);
        final RadioButton[] pkgRbs = new RadioButton[eligiblePkgs.size()];
        int preIdx = 0;
        for (int i = 0; i < eligiblePkgs.size(); i++) {
            if (eligiblePkgs.get(i).id.equals(selectedPackageForPost)) preIdx = i;
        }
        selectedPackageForPost = eligiblePkgs.get(preIdx).id;

        for (int i = 0; i < eligiblePkgs.size(); i++) {
            Models.ListingPackage pkg = eligiblePkgs.get(i);
            long effFee = settings.freePostingEnabled ? 0L : pkg.feeUgx;
            String qtyLabel = pkg.listingQuantity > 1
                    ? (" • Up to " + pkg.listingQuantity + " listings (1-item OK)")
                    : "";
            pkgRbs[i] = new RadioButton(this);
            pkgRbs[i].setId(View.generateViewId());
            pkgRbs[i].setText(Models.nonEmpty(pkg.name, pkg.id)
                    + " (" + pkg.durationDays + "d" + qtyLabel + ") — "
                    + (effFee == 0L ? "FREE" : Models.formatUgx(effFee)));
            pkgRbs[i].setTextSize(13f);
            pkgRbs[i].setMinHeight(UiHelper.dp(this, 42));
            pkgRbs[i].setPadding(UiHelper.dp(this, 4), UiHelper.dp(this, 6), UiHelper.dp(this, 4), UiHelper.dp(this, 6));
            if (i == preIdx) pkgRbs[i].setChecked(true);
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

        col.addView(titleInput, UiHelper.marginBottom(this, 10));
        col.addView(priceInput, UiHelper.marginBottom(this, 10));
        col.addView(priceTypeSp, UiHelper.marginBottom(this, 10));
        col.addView(condSp, UiHelper.marginBottom(this, 10));
        col.addView(UiHelper.sectionHeader(this, "Category, Subcategory & District"), UiHelper.marginBottom(this, 8));
        col.addView(catSpinner, UiHelper.marginBottom(this, 10));
        col.addView(subCatSpinner, UiHelper.marginBottom(this, 10));
        col.addView(distSpinner, UiHelper.marginBottom(this, 10));
        col.addView(phoneInput, UiHelper.marginBottom(this, 10));
        col.addView(descInput, UiHelper.marginBottom(this, 12));
        col.addView(UiHelper.sectionHeader(this, "Listing Package"), UiHelper.marginBottom(this, 4));
        col.addView(pkgNoteTv, UiHelper.marginBottom(this, 6));
        col.addView(pkgGroup, UiHelper.marginBottom(this, 10));
        col.addView(momoInput, UiHelper.marginBottom(this, 10));
        col.addView(feedbackTv, UiHelper.marginBottom(this, 10));
        col.addView(verifyManualBtn, UiHelper.marginBottom(this, 10));
        col.addView(submitBtn, UiHelper.marginBottom(this, 18));

        verifyManualBtn.setOnClickListener(v -> {
            if (pendingPaymentSlug == null) return;
            verifyManualBtn.setEnabled(false);
            UiHelper.showFeedback(this, feedbackTv, "Checking Mobile Money confirmation...", false);
            int pkgIdx = 0;
            for (int i = 0; i < pkgRbs.length; i++) if (pkgRbs[i].isChecked()) pkgIdx = i;
            final Models.ListingPackage selPkg = eligiblePkgs.get(pkgIdx);
            final String pId = selPkg.id;
            final long fee = settings.freePostingEnabled ? 0L : selPkg.feeUgx;
            final int dur = selPkg.durationDays;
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
                            String msg = FirebaseRestClient.formatNetworkError(e, FirebaseRestClient.getPrimaryWebBase(MainActivity.this));
                            UiHelper.showFeedback(MainActivity.this, feedbackTv, msg, true);
                            if (isAuthError(e)) {
                                showAuthExpiredDialog(msg);
                            }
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
            for (int i = 0; i < pkgRbs.length; i++) if (pkgRbs[i].isChecked()) pkgIdx = i;
            final Models.ListingPackage selPkg = eligiblePkgs.get(pkgIdx);
            final String pId = selPkg.id;
            final long fee = settings.freePostingEnabled ? 0L : selPkg.feeUgx;
            final int dur = selPkg.durationDays;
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
                    String liveToken = FirebaseRestClient.ensureFreshIdToken(MainActivity.this);
                    if (liveToken == null || liveToken.trim().isEmpty()) {
                        throw new FirebaseRestClient.AuthRequiredException(
                                "Your Google sign-in session expired or is missing a security token. Tap 'Sign In with Google' to refresh it — your ad details and photos will remain saved.");
                    }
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
                        String msg = FirebaseRestClient.formatNetworkError(e, FirebaseRestClient.getPrimaryWebBase(MainActivity.this));
                        UiHelper.showFeedback(MainActivity.this, feedbackTv, msg, true);
                        if (isAuthError(e)) {
                            showAuthExpiredDialog(msg);
                        }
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
        col.setOrientation(LinearLayout.VERTICAL);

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
        col.addView(hdrRow, UiHelper.marginBottom(this, 8));

        TextView sub = new TextView(this);
        sub.setText("Real Uganda buyers looking for products or services. Call or WhatsApp them directly with your offer.");
        sub.setTextColor(UiHelper.SLATE_600);
        sub.setTextSize(12.5f);
        col.addView(sub, UiHelper.marginBottom(this, 12));

        // Filter spinners
        LinearLayout fRow = new LinearLayout(this);
        fRow.setOrientation(LinearLayout.HORIZONTAL);
        Spinner catSp = new Spinner(this);
        catSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, categories));
        UiHelper.styleSpinner(this, catSp);
        int cPos = 0;
        for (int i = 0; i < categories.size(); i++) if (categories.get(i).id.equals(wantedCategoryFilter)) cPos = i;
        catSp.setSelection(cPos);
        catSp.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 46), 1f));
        fRow.addView(catSp);

        final List<String> distOpts = new ArrayList<>();
        distOpts.add("All Districts");
        Collections.addAll(distOpts, Models.UGANDA_DISTRICTS);
        Spinner distSp = new Spinner(this);
        distSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, distOpts));
        UiHelper.styleSpinner(this, distSp);
        distSp.setSelection(Math.max(0, distOpts.indexOf(wantedDistrictFilter)));
        LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(0, UiHelper.dp(this, 46), 1f);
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
                col.addView(buildWantedCard(wr), UiHelper.marginBottom(this, 12));
            }
        }
        return makeScrollablePage(col);
    }

    private View buildWantedCard(final Models.WantedRequest wr) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_200, 14));
        card.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14));

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.addView(UiHelper.badgeTv(this, "fulfilled".equals(wr.status) ? "FULFILLED" : "ACTIVE LEAD",
                "fulfilled".equals(wr.status) ? UiHelper.SLATE_100 : UiHelper.EMERALD_LIGHT,
                "fulfilled".equals(wr.status) ? UiHelper.SLATE_600 : UiHelper.EMERALD_DARK));
        if (wr.budgetUgx > 0) {
            View sp = new View(this);
            sp.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 8), 1));
            top.addView(sp);
            top.addView(UiHelper.badgeTv(this, "Budget: " + Models.formatUgx(wr.budgetUgx), UiHelper.AMBER_BG, UiHelper.AMBER));
        }
        card.addView(top, UiHelper.marginBottom(this, 8));

        String wrTitle = Models.nonEmpty(wr.title, "Buyer Wanted Request");
        String wrDesc = Models.nonEmpty(wr.description, "Contact buyer for details.");
        String wrBuyer = Models.nonEmpty(wr.buyerName, "Verified Buyer");
        String wrDist = Models.nonEmpty(wr.district, "Uganda");
        String wrCat = Models.nonEmpty(wr.categoryName, "General");
        String wrWa = !Models.nonEmpty(wr.buyerWhatsapp, "").isEmpty()
                ? Models.nonEmpty(wr.buyerWhatsapp, "")
                : Models.nonEmpty(wr.buyerPhone, "");

        TextView t = new TextView(this);
        t.setText(wrTitle);
        t.setTextColor(UiHelper.SLATE_900);
        t.setTextSize(15.5f);
        t.setTypeface(null, Typeface.BOLD);
        card.addView(t);

        TextView desc = new TextView(this);
        desc.setText(wrDesc);
        desc.setTextColor(UiHelper.SLATE_600);
        desc.setTextSize(13.5f);
        desc.setPadding(0, UiHelper.dp(this, 5), 0, UiHelper.dp(this, 8));
        card.addView(desc);

        TextView meta = new TextView(this);
        meta.setText(wrBuyer + " • " + wrDist + " • " + wrCat);
        meta.setTextColor(UiHelper.SLATE_600);
        meta.setTextSize(11.5f);
        card.addView(meta, UiHelper.marginBottom(this, 10));

        LinearLayout btns = new LinearLayout(this);
        btns.setOrientation(LinearLayout.HORIZONTAL);

        Button callBtn = UiHelper.smallPillButton(this, "Call Buyer", UiHelper.EMERALD, Color.WHITE);
        callBtn.setMinHeight(UiHelper.dp(this, 40));
        callBtn.setMinimumHeight(UiHelper.dp(this, 40));
        callBtn.setOnClickListener(v -> dialPhone(Models.nonEmpty(wr.buyerPhone, "")));
        btns.addView(callBtn);

        Button waBtn = UiHelper.smallPillButton(this, "WhatsApp", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        waBtn.setMinHeight(UiHelper.dp(this, 40));
        waBtn.setMinimumHeight(UiHelper.dp(this, 40));
        LinearLayout.LayoutParams wLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wLp.leftMargin = UiHelper.dp(this, 8);
        waBtn.setLayoutParams(wLp);
        waBtn.setOnClickListener(v -> openWhatsApp(wrWa,
                "Hello " + wrBuyer + ", I saw your Wanted Request \"" + wrTitle + "\" on Kumpi Market Uganda."));
        btns.addView(waBtn);

        boolean isOwner = currentUser != null && (currentUser.id.equals(wr.buyerId) || currentUser.isAdmin());
        if (isOwner) {
            Button delBtn = UiHelper.smallPillButton(this, "Delete", UiHelper.RED_BG, UiHelper.RED);
            delBtn.setMinHeight(UiHelper.dp(this, 40));
            delBtn.setMinimumHeight(UiHelper.dp(this, 40));
            LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dLp.leftMargin = UiHelper.dp(this, 8);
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

    // ==================== AUTH VIEW (GOOGLE-FIRST + SIMPLE REGISTRATION) ====================

    private View buildAuthView() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        // Dark Slate Header Card
        LinearLayout authHdr = new LinearLayout(this);
        authHdr.setOrientation(LinearLayout.VERTICAL);
        authHdr.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_900, 14));
        authHdr.setPadding(UiHelper.dp(this, 16), UiHelper.dp(this, 16), UiHelper.dp(this, 16), UiHelper.dp(this, 16));

        LinearLayout brand = new LinearLayout(this);
        brand.setOrientation(LinearLayout.HORIZONTAL);
        brand.setGravity(Gravity.CENTER_VERTICAL);
        TextView kBadge = new TextView(this);
        kBadge.setText("K");
        kBadge.setTextColor(Color.WHITE);
        kBadge.setTextSize(15);
        kBadge.setTypeface(null, Typeface.BOLD);
        kBadge.setGravity(Gravity.CENTER);
        kBadge.setBackground(UiHelper.roundedBg(this, UiHelper.EMERALD, 8));
        LinearLayout.LayoutParams kbLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 32), UiHelper.dp(this, 32));
        kbLp.rightMargin = UiHelper.dp(this, 10);
        kBadge.setLayoutParams(kbLp);
        brand.addView(kBadge);

        LinearLayout hdrTxt = new LinearLayout(this);
        hdrTxt.setOrientation(LinearLayout.VERTICAL);
        TextView ht = new TextView(this);
        ht.setText("Kumpi Market Uganda");
        ht.setTextColor(Color.WHITE);
        ht.setTextSize(16f);
        ht.setTypeface(null, Typeface.BOLD);
        hdrTxt.addView(ht);
        TextView hs = new TextView(this);
        hs.setText(isAuthRegisterMode
                ? "Simple Registration • Google or Email"
                : "Sign In • Automatic Account Recognition");
        hs.setTextColor(Color.parseColor("#CBD5E1"));
        hs.setTextSize(11.5f);
        hdrTxt.addView(hs);
        brand.addView(hdrTxt);
        authHdr.addView(brand, UiHelper.marginBottom(this, 12));

        // Mode Tabs (Sign In / Create Account)
        LinearLayout tabsRow = new LinearLayout(this);
        tabsRow.setOrientation(LinearLayout.HORIZONTAL);
        tabsRow.setBackground(UiHelper.roundedBg(this, Color.parseColor("#1E293B"), 10));
        tabsRow.setPadding(UiHelper.dp(this, 4), UiHelper.dp(this, 4), UiHelper.dp(this, 4), UiHelper.dp(this, 4));

        Button signInTab = UiHelper.smallPillButton(this, "Sign In",
                !isAuthRegisterMode ? UiHelper.EMERALD : Color.TRANSPARENT, Color.WHITE);
        Button regTab = UiHelper.smallPillButton(this, "Create Account",
                isAuthRegisterMode ? UiHelper.EMERALD : Color.TRANSPARENT, Color.WHITE);
        signInTab.setTextSize(13f);
        regTab.setTextSize(13f);
        signInTab.setMinHeight(UiHelper.dp(this, 42));
        signInTab.setMinimumHeight(UiHelper.dp(this, 42));
        regTab.setMinHeight(UiHelper.dp(this, 42));
        regTab.setMinimumHeight(UiHelper.dp(this, 42));
        signInTab.setPadding(0, UiHelper.dp(this, 10), 0, UiHelper.dp(this, 10));
        regTab.setPadding(0, UiHelper.dp(this, 10), 0, UiHelper.dp(this, 10));
        signInTab.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        regTab.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        signInTab.setOnClickListener(v -> {
            isAuthRegisterMode = false;
            loginStage = 0;
            authNoticeMsg = "";
            renderCurrentTab();
        });
        regTab.setOnClickListener(v -> {
            isAuthRegisterMode = true;
            renderCurrentTab();
        });
        tabsRow.addView(signInTab);
        tabsRow.addView(regTab);
        authHdr.addView(tabsRow, UiHelper.fullWidthParams());
        col.addView(authHdr, UiHelper.marginBottom(this, 14));

        if (authNoticeMsg != null && !authNoticeMsg.isEmpty()) {
            TextView noticeTv = new TextView(this);
            noticeTv.setText(authNoticeMsg);
            noticeTv.setTextColor(Color.parseColor("#78350F"));
            noticeTv.setTextSize(12.5f);
            noticeTv.setTypeface(null, Typeface.BOLD);
            noticeTv.setBackground(UiHelper.outlinedBg(this, UiHelper.AMBER_BG, Color.parseColor("#F59E0B"), 10));
            noticeTv.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 12), UiHelper.dp(this, 14), UiHelper.dp(this, 12));
            col.addView(noticeTv, UiHelper.marginBottom(this, 12));
        }

        // Inline Device Location & Server Settings strip
        LinearLayout locBar = new LinearLayout(this);
        locBar.setOrientation(LinearLayout.HORIZONTAL);
        locBar.setGravity(Gravity.CENTER_VERTICAL);
        locBar.setBackground(UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, Color.parseColor("#A7F3D0"), 10));
        locBar.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 8), UiHelper.dp(this, 12), UiHelper.dp(this, 8));

        TextView autoLocTxt = new TextView(this);
        autoLocTxt.setText(isDetectingLocation ? "Detecting location..." : ("Location: " + userLocation));
        autoLocTxt.setTextColor(UiHelper.EMERALD_DEEP);
        autoLocTxt.setTextSize(12f);
        autoLocTxt.setTypeface(null, Typeface.BOLD);
        autoLocTxt.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        locBar.addView(autoLocTxt);

        Button gpsBtn = UiHelper.smallPillButton(this, "GPS", Color.WHITE, UiHelper.EMERALD_DARK);
        gpsBtn.setOnClickListener(v -> {
            requestLocationPermissionIfNeeded();
            runAutoDeviceLocation(true, true);
        });
        locBar.addView(gpsBtn);

        Button changeLocBtn = UiHelper.smallPillButton(this, "Server", Color.WHITE, UiHelper.SLATE_900);
        LinearLayout.LayoutParams srvLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        srvLp.leftMargin = UiHelper.dp(this, 6);
        changeLocBtn.setLayoutParams(srvLp);
        changeLocBtn.setOnClickListener(v -> showServerSettingsDialog());
        locBar.addView(changeLocBtn);
        col.addView(locBar, UiHelper.marginBottom(this, 12));

        // Google Sign-In / Register Button (Primary Path)
        LinearLayout googleBtn = new LinearLayout(this);
        googleBtn.setOrientation(LinearLayout.HORIZONTAL);
        googleBtn.setGravity(Gravity.CENTER);
        googleBtn.setMinimumHeight(UiHelper.dp(this, 48));
        googleBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        googleBtn.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 12), UiHelper.dp(this, 14), UiHelper.dp(this, 12));

        ImageView gIcon = new ImageView(this);
        gIcon.setImageBitmap(UiHelper.drawGoogleBadge(this, 18));
        LinearLayout.LayoutParams gLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 18), UiHelper.dp(this, 18));
        gLp.rightMargin = UiHelper.dp(this, 10);
        gIcon.setLayoutParams(gLp);
        googleBtn.addView(gIcon);

        final TextView gLabel = new TextView(this);
        gLabel.setText(isAuthRegisterMode ? "Register with Google" : "Continue with Google");
        gLabel.setTextColor(UiHelper.SLATE_900);
        gLabel.setTextSize(14);
        gLabel.setTypeface(null, Typeface.BOLD);
        googleBtn.addView(gLabel);

        googleBtn.setOnClickListener(v -> {
            googleBtn.setEnabled(false);
            gLabel.setText("Opening Google...");
            final String modeParam = isAuthRegisterMode ? "register" : "login";
            final String distParam = userLocation != null ? userLocation : "Kampala Capital City";
            new Thread(() -> {
                String baseUrl = FirebaseRestClient.resolveApkGoogleAuthBaseUrl();
                String encodedDist = "Kampala%20Capital%20City";
                try {
                    encodedDist = URLEncoder.encode(distParam, "UTF-8");
                } catch (Exception ignored) {}
                final String authUrl = baseUrl + "/?apk_google_auth=1&mode=" + modeParam + "&district=" + encodedDist;
                mainHandler.post(() -> {
                    googleBtn.setEnabled(true);
                    gLabel.setText(isAuthRegisterMode ? "Register with Google" : "Continue with Google");
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(authUrl)));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "No browser found for Google sign-in.", Toast.LENGTH_LONG).show();
                    }
                });
            }).start();
        });
        col.addView(googleBtn, UiHelper.marginBottom(this, 10));

        TextView orDiv = new TextView(this);
        orDiv.setText("OR USE EMAIL & PASSWORD");
        orDiv.setTextColor(UiHelper.SLATE_600);
        orDiv.setTextSize(10.5f);
        orDiv.setTypeface(null, Typeface.BOLD);
        orDiv.setGravity(Gravity.CENTER);
        col.addView(orDiv, UiHelper.marginBottom(this, 10));

        TextView errTv = new TextView(this);
        errTv.setVisibility(View.GONE);
        errTv.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 10), UiHelper.dp(this, 12), UiHelper.dp(this, 10));

        if (!isAuthRegisterMode) {
            // SIGN IN FORM (EMAIL & PASSWORD ONLY — RECOGNIZES ACCOUNT AUTOMATICALLY ACROSS DEVICES)
            EditText emailInput = UiHelper.makeInput(this, "Registered Email Address *");
            emailInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
            emailInput.setText(prefillLoginIdentifier);

            EditText passInput = UiHelper.makeInput(this, "Password *");
            passInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);

            Button signInBtn = UiHelper.primaryButton(this, "Sign In & Restore Account");
            Button forgotBtn = UiHelper.secondaryButton(this, "Forgot Password?");
            forgotBtn.setOnClickListener(v -> MarketplaceDialogs.showForgotPasswordDialog(this, emailInput.getText().toString()));

            col.addView(emailInput, UiHelper.marginBottom(this, 10));
            col.addView(passInput, UiHelper.marginBottom(this, 12));
            col.addView(errTv, UiHelper.marginBottom(this, 10));
            col.addView(signInBtn, UiHelper.marginBottom(this, 10));
            col.addView(forgotBtn, UiHelper.marginBottom(this, 10));

            signInBtn.setOnClickListener(v -> {
                final String ident = emailInput.getText().toString().trim();
                final String pw = passInput.getText().toString();
                if (!ident.contains("@") || pw.length() < 6) {
                    UiHelper.showFeedback(this, errTv, "Enter your registered email address and password (min 6 chars).", true);
                    return;
                }
                prefillLoginIdentifier = ident;
                signInBtn.setEnabled(false);
                UiHelper.showFeedback(this, errTv, "Signing in and recognizing your account...", false);
                new Thread(() -> {
                    try {
                        Models.UserProfile prof = FirebaseRestClient.signIn(MainActivity.this, ident, pw, userLocation);
                        mainHandler.post(() -> {
                            currentUser = prof;
                            dashboardSubTab = 0;
                            authStep = 1;
                            loginStage = 0;
                            authNoticeMsg = "";
                            if (prof.needsOnboarding()) {
                                onboardingAccountType = prof.isBusinessAccount() ? "business" : "regular";
                                onboardingFullName = Models.nonEmpty(prof.name, "");
                                onboardingOwnerName = Models.nonEmpty(prof.ownerFullName, prof.name);
                                onboardingPhone = Models.nonEmpty(prof.phone, "");
                                onboardingDistrict = Models.nonEmpty(prof.district, userLocation);
                                onboardingRegion = Models.nonEmpty(prof.region, Models.inferRegionFromDistrict(onboardingDistrict));
                            } else if (!Models.nonEmpty(prof.district, "").isEmpty()) {
                                userLocation = prof.district;
                                districtFilterSelection = userLocation;
                            }
                            renderCurrentTab();
                            loadUserBackgroundData();
                        });
                    } catch (Exception e) {
                        mainHandler.post(() -> {
                            signInBtn.setEnabled(true);
                            UiHelper.showFeedback(MainActivity.this, errTv,
                                    FirebaseRestClient.formatNetworkError(e, FirebaseRestClient.getPrimaryWebBase(MainActivity.this)), true);
                        });
                    }
                }).start();
            });
        } else {
            // SIMPLE REGISTRATION FORM (NAME, EMAIL, PHONE, REGION + DISTRICT, ACCOUNT TYPE)
            col.addView(UiHelper.labelText(this, "Account Type *"), UiHelper.marginBottom(this, 6));
            LinearLayout typeRow = new LinearLayout(this);
            typeRow.setOrientation(LinearLayout.HORIZONTAL);
            boolean isBiz = "business".equalsIgnoreCase(regAccountType);

            Button regCardBtn = UiHelper.smallPillButton(this, "Regular Account",
                    !isBiz ? UiHelper.EMERALD : Color.WHITE,
                    !isBiz ? Color.WHITE : UiHelper.SLATE_900);
            if (isBiz) regCardBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
            regCardBtn.setTextSize(13f);
            regCardBtn.setMinHeight(UiHelper.dp(this, 44));
            regCardBtn.setMinimumHeight(UiHelper.dp(this, 44));
            regCardBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            Button bizCardBtn = UiHelper.smallPillButton(this, "Business Account",
                    isBiz ? UiHelper.EMERALD : Color.WHITE,
                    isBiz ? Color.WHITE : UiHelper.SLATE_900);
            if (!isBiz) bizCardBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
            bizCardBtn.setTextSize(13f);
            bizCardBtn.setMinHeight(UiHelper.dp(this, 44));
            bizCardBtn.setMinimumHeight(UiHelper.dp(this, 44));
            LinearLayout.LayoutParams bcLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            bcLp.leftMargin = UiHelper.dp(this, 8);
            bizCardBtn.setLayoutParams(bcLp);

            typeRow.addView(regCardBtn);
            typeRow.addView(bizCardBtn);
            col.addView(typeRow, UiHelper.marginBottom(this, 6));

            TextView typeNote = new TextView(this);
            typeNote.setText(isBiz
                    ? "Business Account unlocks Standard, Featured, Boosted, Agent + Business Pro, Business Golden & Diamond (usable for single items too)."
                    : "Regular Account includes Standard, Featured, Boosted & Agent single-product packages.");
            typeNote.setTextColor(UiHelper.SLATE_600);
            typeNote.setTextSize(11.5f);
            col.addView(typeNote, UiHelper.marginBottom(this, 10));

            EditText fullNameInput = UiHelper.makeInput(this, "Full Name *");
            fullNameInput.setText(regFullName.isEmpty() ? prefillRegName : regFullName);

            EditText bizInput = UiHelper.makeInput(this, "Business / Shop Name (Optional for Business)");
            bizInput.setText(regBizName);

            EditText emailInput = UiHelper.makeInput(this, "Email Address *");
            emailInput.setInputType(InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
            emailInput.setText(prefillRegEmail);

            EditText phoneInput = UiHelper.makeInput(this, "Phone Number (e.g. +256 772 123456) *");
            phoneInput.setInputType(InputType.TYPE_CLASS_PHONE);
            phoneInput.setText(regPhone);

            CheckBox sameWaCb = new CheckBox(this);
            sameWaCb.setText("WhatsApp number is same as Phone Number");
            sameWaCb.setChecked(regSameWa);
            sameWaCb.setTextSize(12.5f);
            sameWaCb.setMinHeight(UiHelper.dp(this, 40));
            sameWaCb.setTextColor(UiHelper.SLATE_900);

            EditText waInput = UiHelper.makeInput(this, "Separate WhatsApp Number");
            waInput.setInputType(InputType.TYPE_CLASS_PHONE);
            waInput.setText(regWa);
            waInput.setVisibility(regSameWa ? View.GONE : View.VISIBLE);
            sameWaCb.setOnCheckedChangeListener((btn, checked) -> {
                regSameWa = checked;
                waInput.setVisibility(checked ? View.GONE : View.VISIBLE);
            });

            // Cascading Region -> District Spinners
            final String[] regionNames = Models.getRegionNames();
            final String initialDist = regDistrict.isEmpty() ? userLocation : regDistrict;
            final String initialReg = Models.nonEmpty(regRegion, Models.inferRegionFromDistrict(initialDist));
            Spinner regionSp = new Spinner(this);
            regionSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, regionNames));
            UiHelper.styleSpinner(this, regionSp);
            int regIdx = 0;
            for (int i = 0; i < regionNames.length; i++) {
                if (regionNames[i].equalsIgnoreCase(initialReg)) {
                    regIdx = i;
                    break;
                }
            }
            regionSp.setSelection(regIdx);

            Spinner distSp = new Spinner(this);
            UiHelper.styleSpinner(this, distSp);
            final boolean[] firstRegBind = new boolean[]{true};
            regionSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
                @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                    regRegion = regionNames[pos];
                    String[] dists = Models.getDistrictsForRegion(regRegion);
                    distSp.setAdapter(new ArrayAdapter<>(MainActivity.this, android.R.layout.simple_spinner_dropdown_item, dists));
                    if (firstRegBind[0]) {
                        firstRegBind[0] = false;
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

            EditText locDetailInput = UiHelper.makeInput(this, "Town / Trading Center (Optional)");
            locDetailInput.setText(regLocationDetails);

            bindDraftSync(fullNameInput, s -> regFullName = s);
            bindDraftSync(bizInput, s -> regBizName = s);
            bindDraftSync(emailInput, s -> prefillRegEmail = s);
            bindDraftSync(phoneInput, s -> regPhone = s);
            bindDraftSync(waInput, s -> regWa = s);
            bindDraftSync(locDetailInput, s -> regLocationDetails = s);

            regCardBtn.setOnClickListener(v -> {
                regAccountType = "regular";
                renderCurrentTab();
            });
            bizCardBtn.setOnClickListener(v -> {
                regAccountType = "business";
                renderCurrentTab();
            });

            col.addView(fullNameInput, UiHelper.marginBottom(this, 10));
            if (isBiz) {
                col.addView(bizInput, UiHelper.marginBottom(this, 10));
            }
            col.addView(emailInput, UiHelper.marginBottom(this, 10));
            col.addView(phoneInput, UiHelper.marginBottom(this, 6));
            col.addView(sameWaCb, UiHelper.marginBottom(this, 6));
            col.addView(waInput, UiHelper.marginBottom(this, 10));
            col.addView(UiHelper.labelText(this, "Region *"), UiHelper.marginBottom(this, 4));
            col.addView(regionSp, UiHelper.marginBottom(this, 8));
            col.addView(UiHelper.labelText(this, "District *"), UiHelper.marginBottom(this, 4));
            col.addView(distSp, UiHelper.marginBottom(this, 8));
            col.addView(locDetailInput, UiHelper.marginBottom(this, 10));

            EditText passInput = UiHelper.makeInput(this, "Password (min 6 characters) *");
            passInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            EditText confirmPassInput = UiHelper.makeInput(this, "Confirm Password *");
            confirmPassInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);

            CheckBox termsCb = new CheckBox(this);
            termsCb.setText("I accept Kumpi Market Uganda Terms & Privacy Policy");
            termsCb.setChecked(true);
            termsCb.setTextSize(12f);
            termsCb.setMinHeight(UiHelper.dp(this, 42));
            termsCb.setTextColor(UiHelper.SLATE_900);

            Button regBtn = UiHelper.primaryButton(this, "Create & Activate Account");

            col.addView(passInput, UiHelper.marginBottom(this, 10));
            col.addView(confirmPassInput, UiHelper.marginBottom(this, 8));
            col.addView(termsCb, UiHelper.marginBottom(this, 10));
            col.addView(errTv, UiHelper.marginBottom(this, 10));
            col.addView(regBtn, UiHelper.marginBottom(this, 10));

            regBtn.setOnClickListener(v -> {
                String fnm = fullNameInput.getText().toString().trim();
                String bz = isBiz ? bizInput.getText().toString().trim() : "";
                String em = emailInput.getText().toString().trim();
                String ph = phoneInput.getText().toString().trim();
                String wa = sameWaCb.isChecked() ? ph : waInput.getText().toString().trim();
                String reg = regionSp.getSelectedItem() != null ? regionSp.getSelectedItem().toString() : "Cities";
                String dist = distSp.getSelectedItem() != null ? distSp.getSelectedItem().toString() : userLocation;
                String locDet = locDetailInput.getText().toString().trim();
                String pw = passInput.getText().toString();
                String cpw = confirmPassInput.getText().toString();

                if (fnm.isEmpty()) {
                    UiHelper.showFeedback(this, errTv, "Please enter your Full Name.", true);
                    return;
                }
                if (!em.contains("@")) {
                    UiHelper.showFeedback(this, errTv, "Please provide a valid email address.", true);
                    return;
                }
                if (ph.replaceAll("\\D", "").length() < 9) {
                    UiHelper.showFeedback(this, errTv, "Please provide a valid Uganda phone number.", true);
                    return;
                }
                if (pw.length() < 6) {
                    UiHelper.showFeedback(this, errTv, "Password must be at least 6 characters long.", true);
                    return;
                }
                if (!pw.equals(cpw)) {
                    UiHelper.showFeedback(this, errTv, "Passwords do not match.", true);
                    return;
                }
                if (!termsCb.isChecked()) {
                    UiHelper.showFeedback(this, errTv, "Please accept the Terms & Privacy Policy.", true);
                    return;
                }

                regBtn.setEnabled(false);
                UiHelper.showFeedback(this, errTv, "Creating your account in User Accounts D1...", false);
                new Thread(() -> {
                    try {
                        Models.UserProfile prof = FirebaseRestClient.registerWithEmailAndProfile(
                                MainActivity.this,
                                regAccountType,
                                bz,
                                fnm,
                                fnm,
                                em,
                                pw,
                                ph,
                                wa,
                                reg,
                                dist,
                                locDet,
                                regAvatarDataUri
                        );
                        mainHandler.post(() -> {
                            currentUser = prof;
                            regAvatarDataUri = "";
                            regBizName = "";
                            regOwnerName = "";
                            regFullName = "";
                            regPhone = "";
                            regWa = "";
                            regLocationDetails = "";
                            dashboardSubTab = 0;
                            authStep = 1;
                            authNoticeMsg = "";
                            Toast.makeText(MainActivity.this, "Account activated! Welcome to Kumpi Market Uganda.", Toast.LENGTH_LONG).show();
                            renderCurrentTab();
                            loadUserBackgroundData();
                        });
                    } catch (Exception e) {
                        mainHandler.post(() -> {
                            regBtn.setEnabled(true);
                            UiHelper.showFeedback(MainActivity.this, errTv,
                                    FirebaseRestClient.formatNetworkError(e, FirebaseRestClient.getPrimaryWebBase(MainActivity.this)), true);
                        });
                    }
                }).start();
            });
        }

        Button privLinkBtn = UiHelper.secondaryButton(this, "Privacy Policy, Terms & Data Controls");
        privLinkBtn.setOnClickListener(v -> MarketplaceDialogs.showPrivacySafetyDialog(this, 0));
        col.addView(privLinkBtn, UiHelper.marginBottom(this, 16));

        return makeScrollablePage(col);
    }

    private View buildOnboardingView() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        LinearLayout hdr = new LinearLayout(this);
        hdr.setOrientation(LinearLayout.HORIZONTAL);
        hdr.setGravity(Gravity.CENTER_VERTICAL);
        hdr.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_900, 14));
        hdr.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14));

        LinearLayout hCol = new LinearLayout(this);
        hCol.setOrientation(LinearLayout.VERTICAL);
        hCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView ht = new TextView(this);
        ht.setText("Complete Your Profile");
        ht.setTextColor(Color.WHITE);
        ht.setTextSize(16.5f);
        ht.setTypeface(null, Typeface.BOLD);
        hCol.addView(ht);
        TextView hs = new TextView(this);
        hs.setText(Models.nonEmpty(currentUser.email, "") + "\nConfirm your quick details to activate your account. No National ID required.");
        hs.setTextColor(Color.parseColor("#A7F3D0"));
        hs.setTextSize(11.5f);
        hCol.addView(hs);
        hdr.addView(hCol);

        Button signOutBtn = UiHelper.smallPillButton(this, "Sign Out", Color.TRANSPARENT, Color.WHITE);
        signOutBtn.setBackground(UiHelper.outlinedBg(this, Color.TRANSPARENT, Color.parseColor("#475569"), 8));
        signOutBtn.setOnClickListener(v -> performSignOut());
        hdr.addView(signOutBtn);
        col.addView(hdr, UiHelper.marginBottom(this, 14));

        boolean isBiz = "business".equalsIgnoreCase(onboardingAccountType);
        col.addView(UiHelper.labelText(this, "1. Account Type *"), UiHelper.marginBottom(this, 6));
        LinearLayout typeRow = new LinearLayout(this);
        typeRow.setOrientation(LinearLayout.HORIZONTAL);

        Button regCardBtn = UiHelper.smallPillButton(this, "Regular Account",
                !isBiz ? UiHelper.EMERALD : Color.WHITE,
                !isBiz ? Color.WHITE : UiHelper.SLATE_900);
        if (isBiz) regCardBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        regCardBtn.setMinHeight(UiHelper.dp(this, 44));
        regCardBtn.setMinimumHeight(UiHelper.dp(this, 44));
        regCardBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        Button bizCardBtn = UiHelper.smallPillButton(this, "Business Account",
                isBiz ? UiHelper.EMERALD : Color.WHITE,
                isBiz ? Color.WHITE : UiHelper.SLATE_900);
        if (!isBiz) bizCardBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        bizCardBtn.setMinHeight(UiHelper.dp(this, 44));
        bizCardBtn.setMinimumHeight(UiHelper.dp(this, 44));
        LinearLayout.LayoutParams bcLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        bcLp.leftMargin = UiHelper.dp(this, 8);
        bizCardBtn.setLayoutParams(bcLp);

        regCardBtn.setOnClickListener(v -> {
            onboardingAccountType = "regular";
            renderCurrentTab();
        });
        bizCardBtn.setOnClickListener(v -> {
            onboardingAccountType = "business";
            renderCurrentTab();
        });
        typeRow.addView(regCardBtn);
        typeRow.addView(bizCardBtn);
        col.addView(typeRow, UiHelper.marginBottom(this, 6));

        TextView typeNote = new TextView(this);
        typeNote.setText(isBiz
                ? "Business Account: All Regular packages + Business Pro, Business Golden & Diamond."
                : "Regular Account: Standard, Featured, Boosted & Agent packages.");
        typeNote.setTextColor(UiHelper.SLATE_600);
        typeNote.setTextSize(11.5f);
        col.addView(typeNote, UiHelper.marginBottom(this, 10));

        EditText fullNameInput = UiHelper.makeInput(this, "Full Name *");
        fullNameInput.setText(!onboardingFullName.isEmpty() ? onboardingFullName : Models.nonEmpty(currentUser.name, ""));

        EditText bizInput = UiHelper.makeInput(this, "Business / Shop Name (Optional)");
        bizInput.setText(onboardingBizName);

        EditText emailReadOnly = UiHelper.makeInput(this, "Email Address");
        emailReadOnly.setText(Models.nonEmpty(currentUser.email, ""));
        emailReadOnly.setEnabled(false);

        EditText phoneInput = UiHelper.makeInput(this, "Phone Number (e.g. +256 772 123456) *");
        phoneInput.setInputType(InputType.TYPE_CLASS_PHONE);
        phoneInput.setText(!onboardingPhone.isEmpty() ? onboardingPhone : Models.nonEmpty(currentUser.phone, ""));

        CheckBox sameWaCb = new CheckBox(this);
        sameWaCb.setText("WhatsApp number is same as Phone Number");
        sameWaCb.setChecked(onboardingSameWa);
        sameWaCb.setTextSize(12.5f);
        sameWaCb.setTextColor(UiHelper.SLATE_900);

        EditText waInput = UiHelper.makeInput(this, "Separate WhatsApp Number");
        waInput.setInputType(InputType.TYPE_CLASS_PHONE);
        waInput.setText(onboardingWa);
        waInput.setVisibility(onboardingSameWa ? View.GONE : View.VISIBLE);
        sameWaCb.setOnCheckedChangeListener((btn, checked) -> {
            onboardingSameWa = checked;
            waInput.setVisibility(checked ? View.GONE : View.VISIBLE);
        });

        // Cascading Region -> District Spinners
        final String[] regionNames = Models.getRegionNames();
        final String defDist = !onboardingDistrict.isEmpty() ? onboardingDistrict : Models.nonEmpty(currentUser.district, userLocation);
        final String defReg = Models.nonEmpty(onboardingRegion, Models.inferRegionFromDistrict(defDist));
        Spinner regionSp = new Spinner(this);
        regionSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, regionNames));
        UiHelper.styleSpinner(this, regionSp);
        int regIdx = 0;
        for (int i = 0; i < regionNames.length; i++) {
            if (regionNames[i].equalsIgnoreCase(defReg)) {
                regIdx = i;
                break;
            }
        }
        regionSp.setSelection(regIdx);

        Spinner distSp = new Spinner(this);
        UiHelper.styleSpinner(this, distSp);
        final boolean[] firstOnbBind = new boolean[]{true};
        regionSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                onboardingRegion = regionNames[pos];
                String[] dists = Models.getDistrictsForRegion(onboardingRegion);
                distSp.setAdapter(new ArrayAdapter<>(MainActivity.this, android.R.layout.simple_spinner_dropdown_item, dists));
                if (firstOnbBind[0]) {
                    firstOnbBind[0] = false;
                    for (int i = 0; i < dists.length; i++) {
                        if (dists[i].equalsIgnoreCase(defDist)) {
                            distSp.setSelection(i);
                            break;
                        }
                    }
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        EditText locDetailInput = UiHelper.makeInput(this, "Town / Trading Center (Optional)");
        locDetailInput.setText(onboardingLocationDetails);

        bindDraftSync(fullNameInput, s -> onboardingFullName = s);
        bindDraftSync(bizInput, s -> onboardingBizName = s);
        bindDraftSync(phoneInput, s -> onboardingPhone = s);
        bindDraftSync(waInput, s -> onboardingWa = s);
        bindDraftSync(locDetailInput, s -> onboardingLocationDetails = s);

        col.addView(UiHelper.labelText(this, "Full Name *"), UiHelper.marginBottom(this, 4));
        col.addView(fullNameInput, UiHelper.marginBottom(this, 10));
        if (isBiz) {
            col.addView(bizInput, UiHelper.marginBottom(this, 10));
        }
        col.addView(UiHelper.labelText(this, "Email Address (from Google)"), UiHelper.marginBottom(this, 4));
        col.addView(emailReadOnly, UiHelper.marginBottom(this, 10));
        col.addView(UiHelper.labelText(this, "Phone Number *"), UiHelper.marginBottom(this, 4));
        col.addView(phoneInput, UiHelper.marginBottom(this, 6));
        col.addView(sameWaCb, UiHelper.marginBottom(this, 6));
        col.addView(waInput, UiHelper.marginBottom(this, 10));
        col.addView(UiHelper.labelText(this, "Region *"), UiHelper.marginBottom(this, 4));
        col.addView(regionSp, UiHelper.marginBottom(this, 8));
        col.addView(UiHelper.labelText(this, "District *"), UiHelper.marginBottom(this, 4));
        col.addView(distSp, UiHelper.marginBottom(this, 8));
        col.addView(locDetailInput, UiHelper.marginBottom(this, 12));

        TextView errTv = new TextView(this);
        errTv.setVisibility(View.GONE);
        errTv.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 10), UiHelper.dp(this, 12), UiHelper.dp(this, 10));
        col.addView(errTv, UiHelper.marginBottom(this, 10));

        Button submitBtn = UiHelper.primaryButton(this, "Save & Activate Account");
        col.addView(submitBtn, UiHelper.marginBottom(this, 18));

        submitBtn.setOnClickListener(v -> {
            String fnm = fullNameInput.getText().toString().trim();
            String bz = isBiz ? bizInput.getText().toString().trim() : "";
            String ph = phoneInput.getText().toString().trim();
            String wa = sameWaCb.isChecked() ? ph : waInput.getText().toString().trim();
            String reg = regionSp.getSelectedItem() != null ? regionSp.getSelectedItem().toString() : "Cities";
            String dist = distSp.getSelectedItem() != null ? distSp.getSelectedItem().toString() : userLocation;
            String locDet = locDetailInput.getText().toString().trim();
            String av = !onboardingAvatarDataUri.isEmpty() ? onboardingAvatarDataUri : Models.nonEmpty(currentUser.avatarUrl, "");

            if (fnm.isEmpty()) {
                UiHelper.showFeedback(this, errTv, "Please enter your Full Name.", true);
                return;
            }
            if (ph.replaceAll("\\D", "").length() < 9) {
                UiHelper.showFeedback(this, errTv, "Please enter a valid Uganda phone number.", true);
                return;
            }

            submitBtn.setEnabled(false);
            UiHelper.showFeedback(this, errTv, "Activating your account in Cloudflare D1...", false);
            new Thread(() -> {
                try {
                    Models.UserProfile saved = FirebaseRestClient.submitOnboardingProfile(
                            MainActivity.this,
                            null,
                            onboardingAccountType,
                            bz,
                            fnm,
                            fnm,
                            currentUser.email,
                            ph,
                            wa,
                            reg,
                            dist,
                            locDet,
                            av
                    );
                    mainHandler.post(() -> {
                        currentUser = saved;
                        onboardingAvatarDataUri = "";
                        onboardingLocationDetails = "";
                        dashboardSubTab = 0;
                        Toast.makeText(MainActivity.this, "Account activated! Welcome to Kumpi Market Uganda.", Toast.LENGTH_LONG).show();
                        renderCurrentTab();
                        loadUserBackgroundData();
                    });
                } catch (Exception e) {
                    mainHandler.post(() -> {
                        submitBtn.setEnabled(true);
                        UiHelper.showFeedback(MainActivity.this, errTv,
                                FirebaseRestClient.formatNetworkError(e, FirebaseRestClient.getPrimaryWebBase(MainActivity.this)), true);
                    });
                }
            }).start();
        });

        return makeScrollablePage(col);
    }

    private View buildPhotoUploadBox(String label, String imageSource, String buttonLabel, final Runnable onPick) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 12));
        card.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

        ImageView preview = new ImageView(this);
        preview.setScaleType(ImageView.ScaleType.CENTER_CROP);
        preview.setBackground(UiHelper.outlinedBg(this, UiHelper.SLATE_100, UiHelper.SLATE_200, 8));
        LinearLayout.LayoutParams pLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 72), UiHelper.dp(this, 54));
        pLp.rightMargin = UiHelper.dp(this, 10);
        preview.setLayoutParams(pLp);
        if (imageSource != null && !imageSource.isEmpty()) {
            if (imageSource.startsWith("data:image")) {
                Bitmap b = ImageLoader.decodeDataUriBitmap(imageSource);
                if (b != null) preview.setImageBitmap(b);
            } else {
                ImageLoader.load(imageSource, preview);
            }
        } else {
            preview.setScaleType(ImageView.ScaleType.CENTER);
            preview.setImageBitmap(UiHelper.drawVectorIcon(this, "image", UiHelper.SLATE_300, 26));
        }
        card.addView(preview);

        LinearLayout right = new LinearLayout(this);
        right.setOrientation(LinearLayout.VERTICAL);
        right.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView lbl = UiHelper.labelText(this, label);
        lbl.setTextSize(11.5f);
        right.addView(lbl, UiHelper.marginBottom(this, 4));

        Button pickBtn = UiHelper.smallPillButton(
                this,
                (imageSource != null && !imageSource.isEmpty()) ? ("Change (" + buttonLabel + ")") : buttonLabel,
                (imageSource != null && !imageSource.isEmpty()) ? UiHelper.EMERALD_LIGHT : UiHelper.SLATE_100,
                (imageSource != null && !imageSource.isEmpty()) ? UiHelper.EMERALD_DARK : UiHelper.SLATE_900
        );
        pickBtn.setOnClickListener(v -> onPick.run());
        right.addView(pickBtn);
        card.addView(right);
        return card;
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
            chip.setSingleLine(true);
            chip.setTextSize(12.5f);
            chip.setMinHeight(UiHelper.dp(this, 38));
            chip.setMinimumHeight(UiHelper.dp(this, 38));
            chip.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 8), UiHelper.dp(this, 14), UiHelper.dp(this, 8));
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
        card.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14), UiHelper.dp(this, 14));
        card.setElevation(UiHelper.dp(this, 2));

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        ImageView thumb = new ImageView(this);
        thumb.setScaleType(ImageView.ScaleType.CENTER_CROP);
        thumb.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_100, 10));
        LinearLayout.LayoutParams thumbLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 88), UiHelper.dp(this, 88));
        thumbLp.rightMargin = UiHelper.dp(this, 12);
        thumb.setLayoutParams(thumbLp);
        ImageLoader.load(ad.images.isEmpty() ? null : ad.images.get(0), thumb);
        topRow.addView(thumb);

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        if (ad.isPromoted) {
            LinearLayout.LayoutParams fbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            fbLp.bottomMargin = UiHelper.dp(this, 4);
            String badgeName = (ad.packageId != null && !ad.packageId.isEmpty()) ? ad.packageId.toUpperCase() : "FEATURED";
            info.addView(UiHelper.badgeTv(this, badgeName, UiHelper.AMBER_BG, UiHelper.AMBER), fbLp);
        }

        TextView tTv = new TextView(this);
        tTv.setText(Models.nonEmpty(ad.title, "Marketplace Listing"));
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
        pTv.setPadding(0, UiHelper.dp(this, 3), 0, UiHelper.dp(this, 3));
        info.addView(pTv);

        TextView metaTv = new TextView(this);
        metaTv.setText(Models.nonEmpty(ad.district, "Uganda") + " • " + Models.nonEmpty(ad.categoryName, "Marketplace"));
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
            cycleTv.setTextSize(11.5f);
            cycleTv.setTypeface(null, Typeface.BOLD);
            cycleTv.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 6), UiHelper.dp(this, 10), UiHelper.dp(this, 6));
            if (expired) {
                cycleTv.setText("Expired (" + graceHours + "h grace left) • Views: " + ad.viewsCount + " • Calls: " + ad.phoneClicksCount);
                cycleTv.setTextColor(UiHelper.RED);
                cycleTv.setBackground(UiHelper.roundedBg(this, UiHelper.RED_BG, 6));
            } else {
                String stLabel = Models.nonEmpty(ad.status, "active").toUpperCase();
                cycleTv.setText(stLabel + " • " + daysLeft + " days left • Views: " + ad.viewsCount + " • Calls: " + ad.phoneClicksCount);
                cycleTv.setTextColor(UiHelper.EMERALD_DARK);
                cycleTv.setBackground(UiHelper.roundedBg(this, UiHelper.EMERALD_LIGHT, 6));
            }
            LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            cLp.topMargin = UiHelper.dp(this, 10);
            card.addView(cycleTv, cLp);

            LinearLayout dashBtns = new LinearLayout(this);
            dashBtns.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams dbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dbLp.topMargin = UiHelper.dp(this, 10);

            Button editBtn = UiHelper.smallPillButton(this, "Edit", UiHelper.SLATE_100, UiHelper.SLATE_900);
            editBtn.setOnClickListener(v -> MarketplaceDialogs.showEditListingDialog(this, ad));
            dashBtns.addView(editBtn);

            if (expired) {
                Button renBtn = UiHelper.smallPillButton(this,
                        settings.freeRenewalEnabled ? "Renew Free" : ("Renew (" + Models.formatUgx(settings.renewalFeeUgx) + ")"),
                        UiHelper.EMERALD, Color.WHITE);
                LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                rLp.leftMargin = UiHelper.dp(this, 8);
                renBtn.setLayoutParams(rLp);
                renBtn.setOnClickListener(v -> MarketplaceDialogs.showRenewalDialog(this, ad));
                dashBtns.addView(renBtn);
            }

            Button delBtn = UiHelper.smallPillButton(this, "Delete", UiHelper.RED_BG, UiHelper.RED);
            LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dLp.leftMargin = UiHelper.dp(this, 8);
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

    public void confirmDeleteAd(final Models.Advertisement ad) {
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
