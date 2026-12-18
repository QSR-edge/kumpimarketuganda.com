package ug.kumpimarket.app;

import android.Manifest;
import android.app.Activity;
import com.kumpimarketuganda.R;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Paint;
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
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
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
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class MainActivity extends Activity {

    public static final String SOCIAL_FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61595707753277";
    public static final String SOCIAL_X_URL = "https://x.com/KMUgandacom";
    public static final String OFFICIAL_CONTACT_PHONE = "+256 794364548";
    public static final String OFFICIAL_CONTACT_TEL = "tel:+256794364548";

    private static final int REQ_PICK_IMAGES = 4011;
    private static final int REQ_PICK_AVATAR = 4012;
    private static final int REQ_PICK_NATIONAL_ID = 4013;
    private static final int REQ_LOCATION_PERM = 4022;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private OnBackInvokedCallback systemBackCallback;

    public int activeTab = 0; // 0=Home, 1=Browse, 2=PostAd, 3=Wanted, 4=Dashboard, 5=RecentAds
    public int dashboardSubTab = 0; // 0=MyAds, 1=BuyerHub, 2=Admin, 3=Profile, 4=Payments, 5=Messages
    private final List<Integer> tabHistory = new ArrayList<>();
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
    public List<Models.AdminPasscodeInfo> adminPasscodes = new ArrayList<>();
    public boolean adminPasscodeChecking = false;
    public boolean adminPasscodeChecked = false;
    public boolean adminHasPasscode = true;
    public boolean adminEnvPasscodeConfigured = false;
    public String adminPasscodeGateError = "";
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

    // Filters & Pagination (Website Parity)
    public String searchQuery = "";
    public String selectedCategoryId = "all";
    public String selectedDistrict = "All Districts";
    public String browseSort = "relevance"; // relevance | newest | price_asc | price_desc | views
    public String browseCondition = "all";
    public String browseMinPrice = "";
    public String browseMaxPrice = "";
    public boolean browseVerifiedOnly = false;
    private boolean browseFiltersExpanded = false;
    private int browsePage = 1;
    private String wantedDistrictFilter = "All Districts";
    private String wantedCategoryFilter = "all";
    private String districtFilterSelection = "Kampala Capital City";
    private int districtExplorerPage = 1;
    private int featuredPage = 1;
    private int nearestPage = 1;
    private int recentPage = 1;
    private String recentCategoryFilter = "all";
    private String recentDistrictFilter = "All Districts";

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
    private boolean draftBoostSelected = false;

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

    private ScrollView activeScrollView = null;
    private int lastRenderedTab = -1;
    private String lastDataSignature = "";

    private int bannerIndex = 0;
    private boolean isActivityResumed = true;
    private Runnable bannerTimerRunnable = null;
    private Runnable activeBannerTicker = null;
    private long activeBannerIntervalMs = 5000L;

    private FrameLayout contentContainer;
    private LinearLayout headerWrapper;
    private LinearLayout topBarRow;
    private Button topAuthBtn;
    private FrameLayout topProfileBtn;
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
        registerSystemBackNavigation();
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        savedSearches = FirebaseRestClient.getSavedSearches(this);
        currentUser = FirebaseRestClient.restoreSavedSessionSync(this);

        // Hydrate cached marketplace immediately before first frame so cold start shows real listings with zero delay
        allListings = FirebaseRestClient.loadCachedListings(this);
        settings = FirebaseRestClient.loadCachedSettings(this);
        categories = FirebaseRestClient.loadCachedCategories(this);
        wantedRequests = FirebaseRestClient.loadCachedWantedRequests(this);
        isLoading = allListings.isEmpty();
        lastDataSignature = computeDataSignature();
        prefetchTopListingImages(allListings);

        handleIncomingIntent(getIntent(), false);
        renderCurrentTab();

        refreshAllData(true);
        if (currentUser != null) {
            isDetectingLocation = false;
            if (!Models.nonEmpty(currentUser.district, "").isEmpty()) {
                userLocation = currentUser.district;
                districtFilterSelection = userLocation;
            }
            loadUserBackgroundData();
        } else {
            requestLocationPermissionIfNeeded();
            runAutoDeviceLocation(false, false);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent, true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        isActivityResumed = true;
        if (activeTab == 0) {
            resumeBannerTimerIfNeeded();
        }
    }

    private void registerSystemBackNavigation() {
        // Android 13+ delivers the phone's edge-swipe Back gesture through this
        // dispatcher. Older Android versions use onBackPressed() below.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            systemBackCallback = this::handleSystemBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    systemBackCallback
            );
        }
    }

    private void handleSystemBack() {
        // Return from dashboard sub-pages before leaving the dashboard.
        if (activeTab == 4 && dashboardSubTab != 0) {
            dashboardSubTab = 0;
            renderCurrentTab();
            return;
        }

        // Pop the actual Kumpi navigation history. External Google sign-in
        // screens are never added to this history.
        while (!tabHistory.isEmpty()) {
            int destination = tabHistory.remove(tabHistory.size() - 1);
            if (destination >= 0 && destination < navButtons.length && destination != activeTab) {
                activeTab = destination;
                updateNavHighlight();
                renderCurrentTab();
                if (activeTab == 4 && currentUser != null) {
                    refreshConversationsFast(dashboardSubTab != 3);
                }
                return;
            }
        }

        // A non-Home screen must never close the app just because history is
        // empty (for example immediately after a sign-in callback).
        if (activeTab != 0) {
            activeTab = 0;
            dashboardSubTab = 0;
            updateNavHighlight();
            renderCurrentTab();
            return;
        }

        // Home is the only app root where the phone's Back gesture may exit.
        finish();
    }

    @Override
    public void onBackPressed() {
        // Android 13+ normally reaches handleSystemBack through the system
        // dispatcher; this remains the fallback for older Android versions.
        handleSystemBack();
    }

    @Override
    protected void onPause() {
        isActivityResumed = false;
        stopBannerTimer();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        stopBannerTimer();
        activeBannerTicker = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && systemBackCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(systemBackCallback);
            systemBackCallback = null;
        }
        super.onDestroy();
    }

    private void stopBannerTimer() {
        if (bannerTimerRunnable != null) {
            mainHandler.removeCallbacks(bannerTimerRunnable);
            bannerTimerRunnable = null;
        }
    }

    private void resumeBannerTimerIfNeeded() {
        stopBannerTimer();
        if (!isActivityResumed || activeTab != 0 || activeBannerTicker == null) {
            return;
        }
        bannerTimerRunnable = () -> {
            if (!isActivityResumed || activeTab != 0 || activeBannerTicker == null) {
                return;
            }
            activeBannerTicker.run();
            if (isActivityResumed && activeTab == 0 && activeBannerTicker != null && bannerTimerRunnable != null) {
                mainHandler.postDelayed(bannerTimerRunnable, activeBannerIntervalMs);
            }
        };
        mainHandler.postDelayed(bannerTimerRunnable, activeBannerIntervalMs);
    }

    private void handleIncomingIntent(Intent intent, boolean renderAfter) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null && "kumpimarket".equalsIgnoreCase(data.getScheme())) {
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
                isDetectingLocation = false;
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
                // Start a fresh in-app history after successful Google sign-in.
                // The Google account chooser must never be reachable with Back.
                tabHistory.clear();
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
        if (currentUser != null) {
            return;
        }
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
            if (granted && currentUser == null) {
                runAutoDeviceLocation(false, true);
            }
        }
    }

    public void runAutoDeviceLocation(final boolean showToast, final boolean refreshUi) {
        if (currentUser != null) {
            isDetectingLocation = false;
            return;
        }
        isDetectingLocation = true;
        if (refreshUi && activeTab == 4 && currentUser == null) {
            renderCurrentTab();
        }
        new Thread(() -> {
            LocationHelper.DetectionResult r = LocationHelper.detectDeviceLocationAuto(MainActivity.this);
            mainHandler.post(() -> {
                isDetectingLocation = false;
                String prevDist = userLocation;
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
                boolean distChanged = !LocationHelper.isSameDistrict(prevLocOrDefault(prevDist), r.district);
                if ((refreshUi || distChanged) && !shouldDeferBackgroundRender()
                        && (activeTab == 0 || activeTab == 1 || (activeTab == 4 && currentUser == null))) {
                    renderCurrentTab();
                }
            });
        }).start();
    }

    private String prevLocOrDefault(String dist) {
        return dist == null ? "" : dist;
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

    private String buildConvSignature(List<Models.Conversation> list) {
        if (list == null || list.isEmpty()) return "0";
        StringBuilder sb = new StringBuilder();
        sb.append(list.size());
        for (Models.Conversation c : list) {
            if (c == null) continue;
            sb.append('|').append(c.id).append(':').append(c.messages != null ? c.messages.size() : 0).append(':').append(c.updatedAt);
        }
        return sb.toString();
    }

    public void refreshConversationsFast(final boolean renderOnChange) {
        if (currentUser == null) return;
        final String uid = currentUser.id;
        new Thread(() -> {
            List<Models.Conversation> fresh = FirebaseRestClient.fetchConversationsForUser(uid);
            mainHandler.post(() -> {
                String oldSig = buildConvSignature(userConversations);
                String newSig = buildConvSignature(fresh);
                userConversations = fresh;
                if (renderOnChange && !oldSig.equals(newSig) && activeTab == 4 && dashboardSubTab != 3) {
                    renderCurrentTab();
                }
            });
        }).start();
    }

    private void loadUserBackgroundData() {
        if (currentUser == null) return;
        final String initialUid = currentUser.id;
        final boolean initialAdmin = currentUser.isAdmin();
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        savedSearches = FirebaseRestClient.getSavedSearches(this);
        new Thread(() -> {
            Models.UserProfile syncedProfile = null;
            try {
                if (FirebaseRestClient.hasValidOrRefreshableAuth(MainActivity.this)) {
                    syncedProfile = FirebaseRestClient.restoreSavedSession(MainActivity.this);
                }
            } catch (Exception ignored) {
            }
            final String resolvedUid = (syncedProfile != null && !Models.nonEmpty(syncedProfile.id, "").isEmpty())
                    ? syncedProfile.id
                    : initialUid;
            final boolean resolvedAdmin = (syncedProfile != null && syncedProfile.isAdmin()) || initialAdmin;
            final boolean resolvedAdminUnlocked = resolvedAdmin && FirebaseRestClient.isAdminPanelUnlocked();
            List<Models.Conversation> convs = FirebaseRestClient.fetchConversationsForUser(resolvedUid);
            List<Models.PaymentRecord> pays = FirebaseRestClient.fetchMyPayments(MainActivity.this);
            List<Models.ListingReport> reps = resolvedAdminUnlocked ? FirebaseRestClient.fetchReports() : new ArrayList<>();
            List<Models.UserProfile> users = new ArrayList<>();
            if (resolvedAdminUnlocked) {
                try {
                    users = FirebaseRestClient.fetchAllUsersForAdmin(MainActivity.this);
                } catch (Exception ignored) {
                }
            }
            List<Models.PrivacyRequest> privReqs = resolvedAdminUnlocked
                    ? FirebaseRestClient.fetchPrivacyRequests(MainActivity.this, true)
                    : new ArrayList<>();
            List<Models.AdminPasscodeInfo> passcodes = new ArrayList<>();
            if (resolvedAdminUnlocked) {
                try {
                    passcodes = FirebaseRestClient.fetchAdminPasscodes(MainActivity.this);
                } catch (Exception ignored) {
                }
            }
            final Models.UserProfile finalSyncedProfile = syncedProfile;
            final List<Models.UserProfile> finalUsers = users;
            final List<Models.PrivacyRequest> finalPrivReqs = privReqs;
            final List<Models.AdminPasscodeInfo> finalPasscodes = passcodes;
            mainHandler.post(() -> {
                boolean profileUpdated = false;
                if (finalSyncedProfile != null && currentUser != null
                        && Models.nonEmpty(finalSyncedProfile.id, "").equals(Models.nonEmpty(currentUser.id, ""))) {
                    boolean changed = finalSyncedProfile.onboardingCompleted != currentUser.onboardingCompleted
                            || finalSyncedProfile.isVerified != currentUser.isVerified
                            || !Models.nonEmpty(finalSyncedProfile.role, "").equals(Models.nonEmpty(currentUser.role, ""))
                            || !Models.nonEmpty(finalSyncedProfile.phone, "").equals(Models.nonEmpty(currentUser.phone, ""))
                            || !Models.nonEmpty(finalSyncedProfile.district, "").equals(Models.nonEmpty(currentUser.district, ""))
                            || !Models.nonEmpty(finalSyncedProfile.verificationStatus, "").equals(Models.nonEmpty(currentUser.verificationStatus, ""));
                    currentUser = finalSyncedProfile;
                    if (!finalSyncedProfile.needsOnboarding() && !Models.nonEmpty(finalSyncedProfile.district, "").isEmpty()) {
                        userLocation = finalSyncedProfile.district;
                        districtFilterSelection = userLocation;
                    }
                    profileUpdated = changed;
                }
                userConversations = convs;
                userPayments = pays;
                allReports = reps;
                adminUsers = finalUsers;
                privacyRequests = finalPrivReqs;
                adminPasscodes = finalPasscodes;
                if ((profileUpdated || activeTab == 4) && dashboardSubTab != 3 && !shouldDeferBackgroundRender()) {
                    renderCurrentTab();
                }
            });
        }).start();
    }

    public void lockAdminPanel() {
        FirebaseRestClient.clearAdminUnlockToken();
        adminUsers.clear();
        allReports.clear();
        privacyRequests.clear();
        adminPasscodes.clear();
        adminPasscodeGateError = "";
        adminPasscodeChecked = false;
        adminPasscodeChecking = false;
        renderCurrentTab();
    }

    public void loadAdminUnlockedDataAsync() {
        if (currentUser == null || !currentUser.isAdmin() || !FirebaseRestClient.isAdminPanelUnlocked()) {
            return;
        }
        new Thread(() -> {
            List<Models.ListingReport> reps = FirebaseRestClient.fetchReports();
            List<Models.UserProfile> users = new ArrayList<>();
            try {
                users = FirebaseRestClient.fetchAllUsersForAdmin(MainActivity.this);
            } catch (Exception ignored) {
            }
            List<Models.PrivacyRequest> privReqs = FirebaseRestClient.fetchPrivacyRequests(MainActivity.this, true);
            List<Models.AdminPasscodeInfo> passcodes = new ArrayList<>();
            try {
                passcodes = FirebaseRestClient.fetchAdminPasscodes(MainActivity.this);
            } catch (Exception ignored) {
            }
            final List<Models.UserProfile> finalUsers = users;
            final List<Models.PrivacyRequest> finalPrivReqs = privReqs;
            final List<Models.AdminPasscodeInfo> finalPasscodes = passcodes;
            mainHandler.post(() -> {
                if (!FirebaseRestClient.isAdminPanelUnlocked()) return;
                allReports = reps;
                adminUsers = finalUsers;
                privacyRequests = finalPrivReqs;
                adminPasscodes = finalPasscodes;
                if (activeTab == 4 && dashboardSubTab == 2 && !shouldDeferBackgroundRender()) {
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
        adminPasscodes.clear();
        adminPasscodeChecking = false;
        adminPasscodeChecked = false;
        adminHasPasscode = true;
        adminEnvPasscodeConfigured = false;
        adminPasscodeGateError = "";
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
        requestLocationPermissionIfNeeded();
        runAutoDeviceLocation(false, true);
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
        refreshAllData();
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
        title.setText("Kumpi Market Uganda");
        title.setTextColor(Color.WHITE);
        title.setTextSize(16.5f);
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

        topProfileBtn = new FrameLayout(this);
        topProfileBtn.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#26FFFFFF"), Color.parseColor("#66FFFFFF"), 8));
        LinearLayout.LayoutParams profLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 42), UiHelper.dp(this, 42));
        profLp.leftMargin = UiHelper.dp(this, 4);
        topProfileBtn.setLayoutParams(profLp);
        topProfileBtn.setContentDescription("Profile & Dashboard");
        ImageView profIcon = new ImageView(this);
        profIcon.setImageBitmap(UiHelper.drawVectorIcon(this, "profile", Color.WHITE, 21));
        FrameLayout.LayoutParams piLp = new FrameLayout.LayoutParams(UiHelper.dp(this, 21), UiHelper.dp(this, 21), Gravity.CENTER);
        profIcon.setLayoutParams(piLp);
        topProfileBtn.addView(profIcon);
        topProfileBtn.setOnClickListener(v -> {
            dashboardSubTab = 0;
            switchTab(4);
        });
        topProfileBtn.setVisibility(View.GONE);
        bar.addView(topProfileBtn);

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
            topAuthBtn.setVisibility(View.GONE);
            if (topProfileBtn != null) {
                topProfileBtn.setVisibility(View.VISIBLE);
            }
        } else {
            if (topProfileBtn != null) {
                topProfileBtn.setVisibility(View.GONE);
            }
            topAuthBtn.setVisibility(View.VISIBLE);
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
        if (currentUser != null) {
            items.add("Messages (" + userConversations.size() + ")");
        }
        items.add("Saved Ads & Alerts (" + favoriteIds.size() + ")");
        if (currentUser != null && currentUser.isAdmin()) {
            items.add("Platform Admin Console");
        }
        items.add("How It Works");
        items.add("Listing Packages & Fees");
        items.add("Privacy, Terms & Data");
        items.add("Contact Official Support");
        
        if (currentUser == null) {
            items.add("Refresh Location (" + userLocation + ")");
        }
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
                    } else if (choice.startsWith("Messages")) {
                        dashboardSubTab = 5;
                        switchTab(4);
                        refreshConversationsFast(true);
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
                    }  else if (choice.startsWith("Refresh Location")) {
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
        if (idx != activeTab) {
            // Keep the actual sequence of visited Kumpi tabs, not just one
            // previous tab (which would make Back alternate between two tabs).
            if (activeTab >= 0 && activeTab < navButtons.length) {
                tabHistory.add(activeTab);
                if (tabHistory.size() > 40) {
                    tabHistory.remove(0);
                }
            }
        }
        activeTab = idx;
        updateNavHighlight();
        renderCurrentTab();
        if (idx == 4 && currentUser != null) {
            refreshConversationsFast(dashboardSubTab != 3);
        }
    }

    public void refreshAllData() {
        refreshAllData(false);
    }

    private void prefetchTopListingImages(List<Models.Advertisement> ads) {
        if (ads == null || ads.isEmpty()) return;
        List<String> urls = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Models.Advertisement ad : ads) {
            if (Models.isLiveBoostedBanner(ad) && ad.images != null && !ad.images.isEmpty()) {
                String u = ad.images.get(0);
                if (u != null && !u.trim().isEmpty() && seen.add(u.trim())) {
                    urls.add(u);
                }
            }
        }
        int lim = Math.min(16, ads.size());
        for (int i = 0; i < lim; i++) {
            Models.Advertisement ad = ads.get(i);
            if (ad != null && ad.images != null && !ad.images.isEmpty()) {
                String u = ad.images.get(0);
                if (u != null && !u.trim().isEmpty() && seen.add(u.trim())) {
                    urls.add(u);
                }
            }
        }
        if (!urls.isEmpty()) {
            ImageLoader.prefetch(this, urls);
        }
    }

    private String computeDataSignature() {
        StringBuilder sb = new StringBuilder();
        sb.append(allListings.size()).append('|');
        int lim = Math.min(25, allListings.size());
        for (int i = 0; i < lim; i++) {
            Models.Advertisement ad = allListings.get(i);
            if (ad == null) continue;
            sb.append(Models.nonEmpty(ad.id, "")).append(':')
                    .append(Models.nonEmpty(ad.status, "")).append(':')
                    .append(ad.price).append(':')
                    .append(Models.nonEmpty(ad.title, "")).append(':')
                    .append(Models.nonEmpty(ad.expiresAt, "")).append(':')
                    .append(ad.isBoosted).append(':')
                    .append(ad.isBannerActive).append(':')
                    .append(Models.nonEmpty(ad.boostExpiresAt, "")).append(';');
        }
        sb.append('|').append(settings.freePostingEnabled)
                .append(',').append(settings.freeRenewalEnabled)
                .append(',').append(settings.freeBoostEnabled)
                .append(',').append(settings.boostPriceUgx)
                .append(',').append(settings.boostBannerDurationDays)
                .append(',').append(settings.boostBannerRotationSeconds)
                .append(',').append(Models.nonEmpty(settings.heroNotice, ""))
                .append(',').append(settings.packages.size())
                .append('|').append(categories.size())
                .append('|').append(wantedRequests.size());
        if (currentUser != null) {
            sb.append('|').append(Models.nonEmpty(currentUser.id, ""))
                    .append(':').append(Models.nonEmpty(currentUser.verificationStatus, ""))
                    .append(':').append(Models.nonEmpty(currentUser.district, ""));
        } else {
            sb.append("|anon");
        }
        return sb.toString();
    }

    private boolean shouldDeferBackgroundRender() {
        View focus = getCurrentFocus();
        if (focus instanceof EditText) return true;
        if (activeTab == 2) return true;
        if (activeTab == 4 && dashboardSubTab == 2 && !FirebaseRestClient.isAdminPanelUnlocked()) return true;
        if (activeTab == 4 && (currentUser == null || currentUser.needsOnboarding())) return true;
        return false;
    }

    public void refreshAllData(final boolean isInitialLaunch) {
        final boolean wasShowingSpinner = allListings.isEmpty();
        if (allListings.isEmpty()) {
            isLoading = true;
        }
        loadError = null;
        if (!isInitialLaunch && wasShowingSpinner) {
            renderCurrentTab();
        }
        new Thread(() -> {
            ExecutorService bgPool = Executors.newFixedThreadPool(4);
            try {
                Future<List<Models.Advertisement>> fAds = bgPool.submit(
                        () -> FirebaseRestClient.fetchListingsAndCache(MainActivity.this));
                Future<Models.PlatformSettings> fSet = bgPool.submit(
                        FirebaseRestClient::fetchPlatformSettings);
                Future<List<Models.CategoryOption>> fCat = bgPool.submit(
                        FirebaseRestClient::fetchCategories);
                Future<List<Models.WantedRequest>> fWanted = bgPool.submit(
                        FirebaseRestClient::fetchWantedRequests);
                final boolean hasAuthSession = FirebaseRestClient.hasValidOrRefreshableAuth(MainActivity.this);
                Future<Models.UserProfile> fSession = hasAuthSession
                        ? bgPool.submit(() -> FirebaseRestClient.restoreSavedSession(MainActivity.this))
                        : null;

                final List<Models.Advertisement> loadedAds = fAds.get();
                final Models.PlatformSettings loadedSettings = fSet.get();
                final List<Models.CategoryOption> loadedCats = fCat.get();
                final List<Models.WantedRequest> loadedWanted = fWanted.get();

                prefetchTopListingImages(loadedAds);

                // Post public marketplace data to UI immediately without waiting for auth/dashboard network calls
                mainHandler.post(() -> {
                    allListings = loadedAds;
                    settings = loadedSettings;
                    categories = loadedCats;
                    wantedRequests = loadedWanted;
                    isLoading = false;
                    String newSig = computeDataSignature();
                    boolean dataChanged = !newSig.equals(lastDataSignature);
                    lastDataSignature = newSig;
                    if (wasShowingSpinner || (dataChanged && !shouldDeferBackgroundRender())) {
                        renderCurrentTab();
                    } else {
                        refreshHeaderUi();
                    }
                });

                final Models.UserProfile restoredUser = fSession != null ? fSession.get() : null;
                final boolean stillHasAuth = FirebaseRestClient.hasValidOrRefreshableAuth(MainActivity.this);

                boolean userChanged = false;
                if (restoredUser != null) {
                    String prevUid = currentUser != null ? Models.nonEmpty(currentUser.id, "") : "";
                    userChanged = !prevUid.equals(Models.nonEmpty(restoredUser.id, ""));
                } else if (!stillHasAuth && currentUser != null) {
                    userChanged = true;
                }
                final boolean didRestoreUser = userChanged;

                List<Models.Conversation> loadedConvs = restoredUser != null
                        ? FirebaseRestClient.fetchConversationsForUser(restoredUser.id)
                        : ((stillHasAuth && currentUser != null) ? FirebaseRestClient.fetchConversationsForUser(currentUser.id) : new ArrayList<>());
                List<Models.PaymentRecord> loadedPays = (restoredUser != null || (stillHasAuth && currentUser != null))
                        ? FirebaseRestClient.fetchMyPayments(MainActivity.this)
                        : new ArrayList<>();
                boolean isAdminUser = (restoredUser != null && restoredUser.isAdmin())
                        || (stillHasAuth && currentUser != null && currentUser.isAdmin());
                boolean isAdminUnlocked = isAdminUser && FirebaseRestClient.isAdminPanelUnlocked();
                List<Models.ListingReport> loadedReports = isAdminUnlocked
                        ? FirebaseRestClient.fetchReports()
                        : new ArrayList<>();
                List<Models.UserProfile> loadedAdminUsers = new ArrayList<>();
                if (isAdminUnlocked) {
                    try {
                        loadedAdminUsers = FirebaseRestClient.fetchAllUsersForAdmin(MainActivity.this);
                    } catch (Exception ignored) {
                    }
                }
                List<Models.PrivacyRequest> loadedPrivacyReqs = isAdminUnlocked
                        ? FirebaseRestClient.fetchPrivacyRequests(MainActivity.this, true)
                        : new ArrayList<>();
                List<Models.AdminPasscodeInfo> loadedAdminPasscodes = new ArrayList<>();
                if (isAdminUnlocked) {
                    try {
                        loadedAdminPasscodes = FirebaseRestClient.fetchAdminPasscodes(MainActivity.this);
                    } catch (Exception ignored) {
                    }
                }
                final List<Models.UserProfile> finalAdminUsers = loadedAdminUsers;
                final List<Models.PrivacyRequest> finalPrivacyReqs = loadedPrivacyReqs;
                final List<Models.AdminPasscodeInfo> finalAdminPasscodes = loadedAdminPasscodes;

                mainHandler.post(() -> {
                    boolean wasSignedIn = currentUser != null;
                    if (!stillHasAuth) {
                        currentUser = null;
                        if (wasSignedIn) {
                            requestLocationPermissionIfNeeded();
                            runAutoDeviceLocation(false, false);
                        }
                    } else if (restoredUser != null) {
                        currentUser = restoredUser;
                        isDetectingLocation = false;
                        if (!Models.nonEmpty(restoredUser.district, "").isEmpty()) {
                            userLocation = restoredUser.district;
                            districtFilterSelection = userLocation;
                        }
                        favoriteIds = FirebaseRestClient.getFavoriteIds(MainActivity.this);
                        savedSearches = FirebaseRestClient.getSavedSearches(MainActivity.this);
                    }
                    userConversations = loadedConvs;
                    userPayments = loadedPays;
                    allReports = loadedReports;
                    adminUsers = finalAdminUsers;
                    privacyRequests = finalPrivacyReqs;
                    adminPasscodes = finalAdminPasscodes;

                    String newSig = computeDataSignature();
                    boolean dataChanged = !newSig.equals(lastDataSignature);
                    lastDataSignature = newSig;

                    boolean shouldRender = (dataChanged && !shouldDeferBackgroundRender())
                            || (didRestoreUser && activeTab == 4);
                    if (shouldRender) {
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
                        String low = msg.toLowerCase(Locale.US);
                        if (low.contains("<!doctype") || low.contains("<html")) {
                            msg = "Marketplace API returned an unexpected web page. Tap Retry.";
                        }
                        loadError = msg;
                        renderCurrentTab();
                    }
                });
            } finally {
                bgPool.shutdownNow();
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
            stopBannerTimer();
            activeBannerTicker = null;
            final boolean preserveScroll = (lastRenderedTab == activeTab && activeScrollView != null);
            final int savedScrollY = preserveScroll ? activeScrollView.getScrollY() : 0;

            refreshHeaderUi();
            activeScrollView = null;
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
            lastRenderedTab = activeTab;
            if (preserveScroll && savedScrollY > 0 && activeScrollView != null) {
                final ScrollView svToRestore = activeScrollView;
                svToRestore.post(() -> svToRestore.scrollTo(0, savedScrollY));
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
        int pad = UiHelper.dp(this, 12);
        inner.setPadding(pad, pad, pad, UiHelper.dp(this, 24));
        sv.addView(inner, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        activeScrollView = sv;
        return sv;
    }

    // ==================== TAB 0: HOME (EXACT WEBSITE PARITY) ====================

    private View buildHomeView() {
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        activeScrollView = sv;

        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(0, 0, 0, UiHelper.dp(this, 24));

        List<Models.Advertisement> activeAds = getActiveAds();

        // 1. Compact Forest Emerald Hero matching HeroSearch.tsx
        LinearLayout hero = new LinearLayout(this);
        hero.setOrientation(LinearLayout.VERTICAL);
        hero.setGravity(Gravity.CENTER_HORIZONTAL);
        hero.setBackground(UiHelper.heroGradientBg());
        hero.setPadding(UiHelper.dp(this, 14), UiHelper.dp(this, 11), UiHelper.dp(this, 14), UiHelper.dp(this, 12));
        hero.setLayoutParams(UiHelper.fullWidthParams());

        TextView hTitle = new TextView(this);
        hTitle.setText("Buy & Sell Directly Across Uganda");
        hTitle.setTextColor(Color.WHITE);
        hTitle.setTextSize(17.5f);
        hTitle.setTypeface(null, Typeface.BOLD);
        hTitle.setGravity(Gravity.CENTER);
        hero.addView(hTitle);

        TextView hSub = new TextView(this);
        hSub.setText("135+ districts \u00B7 Direct seller phone & WhatsApp \u00B7 Zero commission");
        hSub.setTextColor(Color.parseColor("#A7F3D0"));
        hSub.setTextSize(11.5f);
        hSub.setGravity(Gravity.CENTER);
        hSub.setPadding(UiHelper.dp(this, 4), UiHelper.dp(this, 3), UiHelper.dp(this, 4), UiHelper.dp(this, 8));
        hero.addView(hSub);

        // Compact Search Bar Trigger (taps open Tab 1 Browse without taking excessive vertical space)
        LinearLayout compactSearchTrigger = new LinearLayout(this);
        compactSearchTrigger.setOrientation(LinearLayout.HORIZONTAL);
        compactSearchTrigger.setGravity(Gravity.CENTER_VERTICAL);
        compactSearchTrigger.setBackground(UiHelper.outlinedBg(this, Color.WHITE, Color.parseColor("#34D399"), 8));
        compactSearchTrigger.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 9), UiHelper.dp(this, 12), UiHelper.dp(this, 9));
        compactSearchTrigger.setMinimumHeight(UiHelper.dp(this, 42));

        ImageView sIco = new ImageView(this);
        sIco.setImageBitmap(UiHelper.drawVectorIcon(this, "search", UiHelper.EMERALD_DARK, 16));
        LinearLayout.LayoutParams sIcoLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 16), UiHelper.dp(this, 16));
        sIcoLp.rightMargin = UiHelper.dp(this, 8);
        sIco.setLayoutParams(sIcoLp);
        compactSearchTrigger.addView(sIco);

        TextView sPlaceholder = new TextView(this);
        sPlaceholder.setText("Search items, districts & categories...");
        sPlaceholder.setTextColor(UiHelper.SLATE_600);
        sPlaceholder.setTextSize(13f);
        sPlaceholder.setSingleLine(true);
        sPlaceholder.setEllipsize(TextUtils.TruncateAt.END);
        sPlaceholder.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        compactSearchTrigger.addView(sPlaceholder);

        TextView sGo = new TextView(this);
        sGo.setText("Search \u2192");
        sGo.setTextColor(UiHelper.EMERALD_DARK);
        sGo.setTextSize(12.5f);
        sGo.setTypeface(null, Typeface.BOLD);
        compactSearchTrigger.addView(sGo);

        compactSearchTrigger.setOnClickListener(v -> switchTab(1));
        hero.addView(compactSearchTrigger, UiHelper.marginBottom(this, 8));

        // Compact "Popular:" quick shortcuts matching HeroSearch.tsx
        HorizontalScrollView popHsv = new HorizontalScrollView(this);
        popHsv.setHorizontalScrollBarEnabled(false);
        LinearLayout popRow = new LinearLayout(this);
        popRow.setOrientation(LinearLayout.HORIZONTAL);
        popRow.setGravity(Gravity.CENTER_VERTICAL);
        TextView popLbl = new TextView(this);
        popLbl.setText("Popular: ");
        popLbl.setTextColor(Color.parseColor("#A7F3D0"));
        popLbl.setTextSize(11f);
        popLbl.setTypeface(null, Typeface.BOLD);
        popRow.addView(popLbl);

        popRow.addView(makeQuickChip("Kampala \u00B7 MacBook", false, () -> {
            searchQuery = "MacBook";
            selectedCategoryId = "cat_electronics";
            selectedDistrict = "Kampala Capital City";
            browsePage = 1;
            switchTab(1);
        }));
        popRow.addView(makeQuickChip("Lira \u00B7 Tractor", false, () -> {
            searchQuery = "Tractor";
            selectedCategoryId = "cat_vehicles";
            selectedDistrict = "Lira";
            browsePage = 1;
            switchTab(1);
        }));
        popRow.addView(makeQuickChip("Lira \u00B7 Sunflower", false, () -> {
            searchQuery = "Sunflower";
            selectedCategoryId = "cat_agriculture";
            selectedDistrict = "Lira";
            browsePage = 1;
            switchTab(1);
        }));
        popRow.addView(makeQuickChip("Kampala \u00B7 RAV4", false, () -> {
            searchQuery = "Toyota RAV4";
            selectedCategoryId = "cat_vehicles";
            selectedDistrict = "Kampala Capital City";
            browsePage = 1;
            switchTab(1);
        }));
        popRow.addView(makeQuickChip("Mbarara \u00B7 Coffee", false, () -> {
            searchQuery = "Coffee Beans";
            selectedCategoryId = "cat_agriculture";
            selectedDistrict = "Mbarara";
            browsePage = 1;
            switchTab(1);
        }));
        popHsv.addView(popRow);
        hero.addView(popHsv, UiHelper.fullWidthParams());

        page.addView(hero);

        // 2. Content Body Below Hero
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setLayoutParams(UiHelper.fullWidthParams());
        int bp = UiHelper.dp(this, 12);
        body.setPadding(bp, bp, bp, 0);

        // Crisp Hairline Notice Banner matching HomeView.tsx
        if (settings.freePostingEnabled || settings.freeRenewalEnabled || (settings.heroNotice != null && !settings.heroNotice.trim().isEmpty())) {
            LinearLayout noticeCard = new LinearLayout(this);
            noticeCard.setOrientation(LinearLayout.HORIZONTAL);
            noticeCard.setGravity(Gravity.CENTER_VERTICAL);
            noticeCard.setBackground(UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, Color.parseColor("#A7F3D0"), 8));
            noticeCard.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));

            String noticeText;
            if (settings.freePostingEnabled && settings.freeRenewalEnabled) {
                noticeText = "Promo Active: Post new ads FREE (30 days) AND claim free 30-day renewal in My Dashboard!";
            } else if (settings.freePostingEnabled) {
                noticeText = "Free Posting Active: Publish ads across Uganda for FREE (UGX 0) with zero commission.";
            } else if (settings.freeRenewalEnabled) {
                noticeText = "Free Renewal Active: Claim free 30-day extensions in My Dashboard.";
            } else {
                noticeText = settings.heroNotice;
            }
            TextView nTxt = new TextView(this);
            nTxt.setText(noticeText);
            nTxt.setTextColor(UiHelper.EMERALD_DEEP);
            nTxt.setTextSize(11f);
            nTxt.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            noticeCard.addView(nTxt);

            TextView learnLink = new TextView(this);
            learnLink.setText("Learn More");
            learnLink.setTextColor(UiHelper.EMERALD_DARK);
            learnLink.setTextSize(11f);
            learnLink.setTypeface(null, Typeface.BOLD);
            learnLink.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.EMERALD, 6));
            learnLink.setPadding(UiHelper.dp(this, 8), UiHelper.dp(this, 4), UiHelper.dp(this, 8), UiHelper.dp(this, 4));
            LinearLayout.LayoutParams lLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lLp.leftMargin = UiHelper.dp(this, 8);
            learnLink.setLayoutParams(lLp);
            learnLink.setOnClickListener(v -> MarketplaceDialogs.showHowItWorksDialog(this));
            noticeCard.addView(learnLink);
            body.addView(noticeCard, UiHelper.marginBottom(this, 12));
        }

        if (loadError != null) {
            body.addView(UiHelper.errorBox(this, loadError, this::refreshAllData, null), UiHelper.marginBottom(this, 12));
        }

        if (!isLoading) {
            body.addView(buildBoostedBannerCarousel(activeAds), UiHelper.marginBottom(this, 12));
        }

        if (isLoading) {
            body.addView(UiHelper.loadingSpinner(this, "Loading Uganda marketplace..."));
        } else if (activeAds.isEmpty()) {
            body.addView(UiHelper.emptyCard(this, "No active listings yet",
                    "Be the first seller to post a verified ad across Uganda.",
                    "Post First Ad", () -> switchTab(2)));
        } else {
            // Flat Unboxed Featured Products Section matching HomeView.tsx (8/page paginated)
            final String myDist = (userLocation != null && !userLocation.trim().isEmpty())
                    ? userLocation : "Kampala Capital City";
            List<Models.Advertisement> featured = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (ad.isFeatured || "featured".equalsIgnoreCase(ad.packageId)) featured.add(ad);
            }
            Collections.sort(featured, (a, b) -> {
                boolean aNear = LocationHelper.isSameDistrict(a.district, myDist);
                boolean bNear = LocationHelper.isSameDistrict(b.district, myDist);
                if (aNear != bNear) return aNear ? -1 : 1;
                return Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt));
            });

            if (!featured.isEmpty()) {
                LinearLayout fHdr = new LinearLayout(this);
                fHdr.setOrientation(LinearLayout.HORIZONTAL);
                fHdr.setGravity(Gravity.CENTER_VERTICAL);

                ImageView fStar = new ImageView(this);
                fStar.setImageBitmap(UiHelper.drawVectorIcon(this, "star", UiHelper.AMBER_BRIGHT, 16));
                LinearLayout.LayoutParams fsLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 16), UiHelper.dp(this, 16));
                fsLp.rightMargin = UiHelper.dp(this, 6);
                fStar.setLayoutParams(fsLp);
                fHdr.addView(fStar);

                TextView fTitle = UiHelper.sectionHeader(this, "Featured Products (" + featured.size() + ")");
                fTitle.setTextColor(UiHelper.SLATE_950);
                fTitle.setTextSize(15f);
                fTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                fHdr.addView(fTitle);

                TextView fMore = new TextView(this);
                fMore.setText("Browse All \u2192");
                fMore.setTextColor(UiHelper.SLATE_900);
                fMore.setTextSize(12f);
                fMore.setTypeface(null, Typeface.BOLD);
                fMore.setPadding(UiHelper.dp(this, 6), UiHelper.dp(this, 4), UiHelper.dp(this, 2), UiHelper.dp(this, 4));
                fMore.setOnClickListener(v -> switchTab(1));
                fHdr.addView(fMore);
                body.addView(fHdr, UiHelper.marginBottom(this, 6));
                body.addView(UiHelper.hairlineDivider(this, UiHelper.SLATE_200), UiHelper.marginBottom(this, 10));

                int fPerPage = 8;
                int fTotalPages = Math.max(1, (int) Math.ceil(featured.size() / (double) fPerPage));
                if (featuredPage > fTotalPages) featuredPage = fTotalPages;
                if (featuredPage < 1) featuredPage = 1;
                int fStart = (featuredPage - 1) * fPerPage;
                int fEnd = Math.min(fStart + fPerPage, featured.size());
                List<Models.Advertisement> featSlice = featured.subList(fStart, fEnd);
                addTwoColumnGrid(body, featSlice, featSlice.size());
                if (fTotalPages > 1) {
                    body.addView(buildPaginationBar("Page " + featuredPage + " of " + fTotalPages, featuredPage, fTotalPages,
                            () -> { featuredPage = Math.max(1, featuredPage - 1); renderCurrentTab(); },
                            () -> { featuredPage = Math.min(fTotalPages, featuredPage + 1); renderCurrentTab(); }),
                            UiHelper.marginBottom(this, 8));
                }
                View secGap = new View(this);
                secGap.setLayoutParams(new LinearLayout.LayoutParams(1, UiHelper.dp(this, 6)));
                body.addView(secGap);
            }

            // Flat Unboxed Nearest in <userLocation> Section matching HomeView.tsx (8/page paginated)
            List<Models.Advertisement> nearbyNonFeat = new ArrayList<>();
            List<Models.Advertisement> nearbyAll = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (LocationHelper.isSameDistrict(ad.district, myDist)) {
                    nearbyAll.add(ad);
                    if (!ad.isFeatured && !"featured".equalsIgnoreCase(ad.packageId)) {
                        nearbyNonFeat.add(ad);
                    }
                }
            }
            List<Models.Advertisement> nearby = nearbyNonFeat.isEmpty() ? nearbyAll : nearbyNonFeat;
            Collections.sort(nearby, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));

            LinearLayout nHdr = new LinearLayout(this);
            nHdr.setOrientation(LinearLayout.HORIZONTAL);
            nHdr.setGravity(Gravity.CENTER_VERTICAL);

            ImageView nPin = new ImageView(this);
            nPin.setImageBitmap(UiHelper.drawVectorIcon(this, "pin", UiHelper.EMERALD, 16));
            LinearLayout.LayoutParams npLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 16), UiHelper.dp(this, 16));
            npLp.rightMargin = UiHelper.dp(this, 6);
            nPin.setLayoutParams(npLp);
            nHdr.addView(nPin);

            TextView nTitle = UiHelper.sectionHeader(this, "Nearest in " + myDist);
            nTitle.setTextColor(UiHelper.SLATE_950);
            nTitle.setTextSize(15f);
            nTitle.setSingleLine(true);
            nTitle.setEllipsize(TextUtils.TruncateAt.END);
            nTitle.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            nHdr.addView(nTitle);

            TextView nMore = new TextView(this);
            nMore.setText("View All \u2192");
            nMore.setTextColor(UiHelper.EMERALD_DARK);
            nMore.setTextSize(12f);
            nMore.setTypeface(null, Typeface.BOLD);
            nMore.setPadding(UiHelper.dp(this, 8), UiHelper.dp(this, 4), UiHelper.dp(this, 2), UiHelper.dp(this, 4));
            nMore.setOnClickListener(v -> {
                selectedDistrict = myDist;
                browsePage = 1;
                switchTab(1);
            });
            nHdr.addView(nMore);
            body.addView(nHdr, UiHelper.marginBottom(this, 6));
            body.addView(UiHelper.hairlineDivider(this, UiHelper.SLATE_200), UiHelper.marginBottom(this, 10));

            if (!nearby.isEmpty()) {
                int nPerPage = 8;
                int nTotalPages = Math.max(1, (int) Math.ceil(nearby.size() / (double) nPerPage));
                if (nearestPage > nTotalPages) nearestPage = nTotalPages;
                if (nearestPage < 1) nearestPage = 1;
                int nStart = (nearestPage - 1) * nPerPage;
                int nEnd = Math.min(nStart + nPerPage, nearby.size());
                List<Models.Advertisement> nearSlice = nearby.subList(nStart, nEnd);
                addTwoColumnGrid(body, nearSlice, nearSlice.size());
                if (nTotalPages > 1) {
                    body.addView(buildPaginationBar("Page " + nearestPage + " of " + nTotalPages, nearestPage, nTotalPages,
                            () -> { nearestPage = Math.max(1, nearestPage - 1); renderCurrentTab(); },
                            () -> { nearestPage = Math.min(nTotalPages, nearestPage + 1); renderCurrentTab(); }),
                            UiHelper.marginBottom(this, 8));
                }
            } else {
                body.addView(UiHelper.emptyCard(this, "No active local ads yet in " + myDist,
                        "Be the first seller in " + myDist + " to publish a listing.",
                        "Post Listing in " + myDist, () -> switchTab(2)), UiHelper.marginBottom(this, 10));
            }

            View secGap2 = new View(this);
            secGap2.setLayoutParams(new LinearLayout.LayoutParams(1, UiHelper.dp(this, 6)));
            body.addView(secGap2);

            // Explore by District (Quick sharp tabs + 135+ district dropdown + 8/page paginated grid)
            if (districtFilterSelection == null || districtFilterSelection.trim().isEmpty()) {
                districtFilterSelection = myDist;
            }
            LinearLayout distExplorerHeader = new LinearLayout(this);
            distExplorerHeader.setOrientation(LinearLayout.VERTICAL);
            distExplorerHeader.setLayoutParams(UiHelper.fullWidthParams());
            TextView dHead = UiHelper.sectionHeader(this, "Explore by District");
            dHead.setTextColor(UiHelper.SLATE_950);
            distExplorerHeader.addView(dHead);
            TextView dSub = new TextView(this);
            dSub.setText("Browse active ads across all 135+ Ugandan districts");
            dSub.setTextColor(UiHelper.SLATE_600);
            dSub.setTextSize(11.5f);
            distExplorerHeader.addView(dSub, UiHelper.marginBottom(this, 8));

            HorizontalScrollView dQuickHsv = new HorizontalScrollView(this);
            dQuickHsv.setHorizontalScrollBarEnabled(false);
            LinearLayout dQuickRow = new LinearLayout(this);
            dQuickRow.setOrientation(LinearLayout.HORIZONTAL);
            String[] quickDistricts = new String[]{"Kampala", "Wakiso", "Jinja", "Mbarara", "Gulu", "Lira"};
            for (final String qd : quickDistricts) {
                boolean activeChip = districtFilterSelection.toLowerCase(Locale.US).contains(qd.toLowerCase(Locale.US));
                Button qb = UiHelper.smallPillButton(this, qd,
                        activeChip ? UiHelper.SLATE_900 : Color.WHITE,
                        activeChip ? Color.WHITE : UiHelper.SLATE_900);
                qb.setBackground(activeChip
                        ? UiHelper.roundedBg(this, UiHelper.SLATE_900, 6)
                        : UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
                LinearLayout.LayoutParams qLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                qLp.rightMargin = UiHelper.dp(this, 6);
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
            distExplorerHeader.addView(dQuickHsv, UiHelper.marginBottom(this, 8));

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
            distExplorerHeader.addView(dSelectSp, UiHelper.marginBottom(this, 10));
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
                        "Post Ad Here", () -> switchTab(2)), UiHelper.marginBottom(this, 12));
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
                    pagInfo.setTextSize(11f);
                    pagInfo.setTypeface(null, Typeface.BOLD);
                    pagInfo.setSingleLine(true);
                    pagInfo.setEllipsize(TextUtils.TruncateAt.END);
                    pagInfo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                    pagRow.addView(pagInfo);

                    Button prevBtn = UiHelper.smallPillButton(this, "< Prev", Color.WHITE, UiHelper.SLATE_900);
                    prevBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
                    prevBtn.setMinHeight(UiHelper.dp(this, 34));
                    prevBtn.setMinimumHeight(UiHelper.dp(this, 34));
                    prevBtn.setEnabled(districtExplorerPage > 1);
                    prevBtn.setOnClickListener(v -> {
                        districtExplorerPage = Math.max(1, districtExplorerPage - 1);
                        renderCurrentTab();
                    });
                    pagRow.addView(prevBtn);

                    TextView pgBadge = UiHelper.badgeBoxTv(this, districtExplorerPage + "/" + totalPages, UiHelper.SLATE_900, Color.WHITE);
                    LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    pbLp.leftMargin = UiHelper.dp(this, 6);
                    pbLp.rightMargin = UiHelper.dp(this, 6);
                    pagRow.addView(pgBadge, pbLp);

                    Button nextBtn = UiHelper.smallPillButton(this, "Next >", Color.WHITE, UiHelper.SLATE_900);
                    nextBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
                    nextBtn.setMinHeight(UiHelper.dp(this, 34));
                    nextBtn.setMinimumHeight(UiHelper.dp(this, 34));
                    nextBtn.setEnabled(districtExplorerPage < totalPages);
                    nextBtn.setOnClickListener(v -> {
                        districtExplorerPage = Math.min(totalPages, districtExplorerPage + 1);
                        renderCurrentTab();
                    });
                    pagRow.addView(nextBtn);
                    body.addView(pagRow, UiHelper.marginBottom(this, 12));
                }
            }

            // Dedicated Recent Ads Banner
            LinearLayout recentPromo = new LinearLayout(this);
            recentPromo.setOrientation(LinearLayout.HORIZONTAL);
            recentPromo.setGravity(Gravity.CENTER_VERTICAL);
            recentPromo.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 8));
            recentPromo.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 10), UiHelper.dp(this, 12), UiHelper.dp(this, 10));

            LinearLayout recInfo = new LinearLayout(this);
            recInfo.setOrientation(LinearLayout.VERTICAL);
            LinearLayout.LayoutParams riLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            riLp.rightMargin = UiHelper.dp(this, 8);
            recInfo.setLayoutParams(riLp);
            TextView rTitle = UiHelper.sectionHeader(this, "Recent Ads (" + activeAds.size() + ")");
            rTitle.setTextSize(14f);
            recInfo.addView(rTitle);
            TextView rSub = new TextView(this);
            rSub.setText("Newest listings posted across all districts");
            rSub.setTextColor(UiHelper.SLATE_600);
            rSub.setTextSize(11.5f);
            recInfo.addView(rSub);
            recentPromo.addView(recInfo);

            Button rOpenBtn = UiHelper.smallPillButton(this, "Open Recent \u2192", UiHelper.ORANGE, Color.WHITE);
            rOpenBtn.setOnClickListener(v -> switchTab(5));
            recentPromo.addView(rOpenBtn);
            body.addView(recentPromo, UiHelper.marginBottom(this, 12));
        }

        // Browse Categories Chips
        body.addView(UiHelper.sectionHeader(this, "Browse Categories"), UiHelper.marginBottom(this, 8));
        body.addView(buildCategoryChipsRow(false), UiHelper.marginBottom(this, 14));

        page.addView(body);

        // 3. Full Dark Slate Footer matching Footer.tsx
        page.addView(buildNativeFooter(), UiHelper.fullWidthParams());

        sv.addView(page, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return sv;
    }

    private View buildPaginationBar(String summaryText, int currentPage, int totalPages,
                                    final Runnable onPrev, final Runnable onNext) {
        LinearLayout pagRow = new LinearLayout(this);
        pagRow.setOrientation(LinearLayout.HORIZONTAL);
        pagRow.setGravity(Gravity.CENTER_VERTICAL);
        pagRow.setPadding(0, UiHelper.dp(this, 4), 0, UiHelper.dp(this, 4));

        TextView pagInfo = new TextView(this);
        pagInfo.setText(summaryText);
        pagInfo.setTextColor(UiHelper.SLATE_700);
        pagInfo.setTextSize(11.5f);
        pagInfo.setTypeface(null, Typeface.BOLD);
        pagInfo.setSingleLine(true);
        pagInfo.setEllipsize(TextUtils.TruncateAt.END);
        pagInfo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        pagRow.addView(pagInfo);

        Button prevBtn = UiHelper.smallPillButton(this, "< Prev", Color.WHITE, UiHelper.SLATE_900);
        prevBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
        prevBtn.setMinHeight(UiHelper.dp(this, 36));
        prevBtn.setMinimumHeight(UiHelper.dp(this, 36));
        prevBtn.setEnabled(currentPage > 1);
        prevBtn.setAlpha(currentPage > 1 ? 1f : 0.45f);
        prevBtn.setOnClickListener(v -> onPrev.run());
        pagRow.addView(prevBtn);

        TextView pgBadge = UiHelper.badgeBoxTv(this, currentPage + "/" + totalPages, UiHelper.SLATE_900, Color.WHITE);
        LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pbLp.leftMargin = UiHelper.dp(this, 6);
        pbLp.rightMargin = UiHelper.dp(this, 6);
        pagRow.addView(pgBadge, pbLp);

        Button nextBtn = UiHelper.smallPillButton(this, "Next >", Color.WHITE, UiHelper.SLATE_900);
        nextBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
        nextBtn.setMinHeight(UiHelper.dp(this, 36));
        nextBtn.setMinimumHeight(UiHelper.dp(this, 36));
        nextBtn.setEnabled(currentPage < totalPages);
        nextBtn.setAlpha(currentPage < totalPages ? 1f : 0.45f);
        nextBtn.setOnClickListener(v -> onNext.run());
        pagRow.addView(nextBtn);

        return pagRow;
    }

    public void openExternalUrl(String url) {
        if (url == null || url.trim().isEmpty()) return;
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "Unable to open link on this device.", Toast.LENGTH_SHORT).show();
        }
    }

    public View makeSocialButton(String label, String iconKind, int bgColor, int strokeColor, final String url) {
        LinearLayout btn = new LinearLayout(this);
        btn.setOrientation(LinearLayout.HORIZONTAL);
        btn.setGravity(Gravity.CENTER);
        btn.setBackground(UiHelper.outlinedBg(this, bgColor, strokeColor, 8));
        btn.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));
        btn.setMinimumHeight(UiHelper.dp(this, 40));

        ImageView ico = new ImageView(this);
        ico.setImageBitmap(UiHelper.drawVectorIcon(this, iconKind, Color.WHITE, 14));
        LinearLayout.LayoutParams iLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 14), UiHelper.dp(this, 14));
        iLp.rightMargin = UiHelper.dp(this, 6);
        ico.setLayoutParams(iLp);
        btn.addView(ico);

        TextView tv = new TextView(this);
        tv.setText(label);
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(12f);
        tv.setTypeface(null, Typeface.BOLD);
        tv.setSingleLine(true);
        btn.addView(tv);

        btn.setOnClickListener(v -> openExternalUrl(url));
        return btn;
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
        fDesc.setText("Uganda's direct classifieds across Kampala, Wakiso, Jinja, Mbarara, Gulu, Lira & all 135+ districts. Current area: " + userLocation);
        fDesc.setTextColor(Color.parseColor("#CBD5E1"));
        fDesc.setTextSize(11);
        footer.addView(fDesc, UiHelper.marginBottom(this, 10));

        // Follow Us Social Media Row (Facebook & X)
        TextView socHdr = new TextView(this);
        socHdr.setText("FOLLOW US");
        socHdr.setTextColor(Color.parseColor("#CBD5E1"));
        socHdr.setTextSize(10f);
        socHdr.setTypeface(null, Typeface.BOLD);
        footer.addView(socHdr, UiHelper.marginBottom(this, 5));

        LinearLayout socRow = new LinearLayout(this);
        socRow.setOrientation(LinearLayout.HORIZONTAL);
        View fbBtn = makeSocialButton("Facebook", "facebook",
                Color.parseColor("#1877F2"), Color.parseColor("#2563EB"), SOCIAL_FACEBOOK_URL);
        LinearLayout.LayoutParams fbLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        fbLp.rightMargin = UiHelper.dp(this, 8);
        fbBtn.setLayoutParams(fbLp);
        socRow.addView(fbBtn);

        View xBtn = makeSocialButton("@KMUgandacom", "x_social",
                Color.parseColor("#020617"), Color.parseColor("#334155"), SOCIAL_X_URL);
        xBtn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        socRow.addView(xBtn);
        footer.addView(socRow, UiHelper.marginBottom(this, 12));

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
                browsePage = 1;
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
        footer.addView(linksGrid, UiHelper.marginBottom(this, 10));

        // Safety & Legal Section matching Footer.tsx
        LinearLayout legalBox = new LinearLayout(this);
        legalBox.setOrientation(LinearLayout.VERTICAL);
        TextView legHdr = new TextView(this);
        legHdr.setText("SAFETY & LEGAL");
        legHdr.setTextColor(Color.WHITE);
        legHdr.setTextSize(10.5f);
        legHdr.setTypeface(null, Typeface.BOLD);
        legalBox.addView(legHdr, UiHelper.marginBottom(this, 4));

        LinearLayout legalRow1 = new LinearLayout(this);
        legalRow1.setOrientation(LinearLayout.HORIZONTAL);
        TextView lPriv = makeFooterLink("Privacy Policy", () -> MarketplaceDialogs.showPrivacySafetyDialog(this, 0));
        lPriv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView lTerms = makeFooterLink("Terms & Conditions", () -> MarketplaceDialogs.showPrivacySafetyDialog(this, 1));
        lTerms.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        legalRow1.addView(lPriv);
        legalRow1.addView(lTerms);
        legalBox.addView(legalRow1);

        LinearLayout legalRow2 = new LinearLayout(this);
        legalRow2.setOrientation(LinearLayout.HORIZONTAL);
        TextView lData = makeFooterLink("Data Export & Deletion", () -> MarketplaceDialogs.showPrivacySafetyDialog(this, 2));
        lData.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView lComp = makeFooterLink("Contact & Complaints", () -> MarketplaceDialogs.showPrivacySafetyDialog(this, 3));
        lComp.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        legalRow2.addView(lData);
        legalRow2.addView(lComp);
        legalBox.addView(legalRow2);
        footer.addView(legalBox, UiHelper.marginBottom(this, 10));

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

        LinearLayout contactPhoneRow = new LinearLayout(this);
        contactPhoneRow.setOrientation(LinearLayout.HORIZONTAL);
        contactPhoneRow.setGravity(Gravity.CENTER_VERTICAL);
        contactPhoneRow.setPadding(0, 0, 0, UiHelper.dp(this, 4));
        ImageView contactPhoneIcon = new ImageView(this);
        contactPhoneIcon.setImageBitmap(UiHelper.drawVectorIcon(this, "phone", Color.parseColor("#6EE7B7"), 14));
        LinearLayout.LayoutParams cpiLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 14), UiHelper.dp(this, 14));
        cpiLp.rightMargin = UiHelper.dp(this, 6);
        contactPhoneIcon.setLayoutParams(cpiLp);
        contactPhoneRow.addView(contactPhoneIcon);
        TextView contactPhoneLink = new TextView(this);
        contactPhoneLink.setText("Contact: " + OFFICIAL_CONTACT_PHONE);
        contactPhoneLink.setTextColor(Color.parseColor("#6EE7B7"));
        contactPhoneLink.setTextSize(11.5f);
        contactPhoneLink.setTypeface(null, Typeface.BOLD);
        contactPhoneRow.addView(contactPhoneLink);
        contactPhoneRow.setOnClickListener(v -> {
            try {
                startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse(OFFICIAL_CONTACT_TEL)));
            } catch (Exception e) {
                Toast.makeText(this, "Contact: " + OFFICIAL_CONTACT_PHONE, Toast.LENGTH_SHORT).show();
            }
        });
        supCard.addView(contactPhoneRow);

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
        b.setTextSize(11f);
        b.setMinHeight(UiHelper.dp(this, 30));
        b.setMinimumHeight(UiHelper.dp(this, 30));
        b.setPadding(UiHelper.dp(this, 8), UiHelper.dp(this, 3), UiHelper.dp(this, 8), UiHelper.dp(this, 3));
        b.setTextColor(highlighted ? Color.parseColor("#A7F3D0") : Color.WHITE);
        b.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#1AFFFFFF"), Color.parseColor("#33FFFFFF"), 6));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.rightMargin = UiHelper.dp(this, 6);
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

    public String getListingShareUrl(Models.Advertisement ad) {
        if (ad == null) return "https://www.kumpimarketuganda.com/";
        return "https://www.kumpimarketuganda.com/?ad=" + Uri.encode(Models.nonEmpty(ad.id, ""));
    }

    public void shareListing(final Models.Advertisement ad) {
        if (ad == null) return;
        FirebaseRestClient.incrementListingMetric(ad.id, "sharesCount", ad.sharesCount + 1);
        ad.sharesCount += 1;
        String url = getListingShareUrl(ad);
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

    public void shareListingWhatsApp(final Models.Advertisement ad) {
        if (ad == null) return;
        FirebaseRestClient.incrementListingMetric(ad.id, "sharesCount", ad.sharesCount + 1);
        ad.sharesCount += 1;
        String url = getListingShareUrl(ad);
        String msg = "*" + ad.title + "* - " + Models.formatUgx(ad.price)
                + " (" + Models.nonEmpty(ad.district, "Uganda") + ")\nView on Kumpi Market Uganda: " + url;
        openExternalUrl("https://wa.me/?text=" + Uri.encode(msg));
    }

    public void shareListingFacebook(final Models.Advertisement ad) {
        if (ad == null) return;
        FirebaseRestClient.incrementListingMetric(ad.id, "sharesCount", ad.sharesCount + 1);
        ad.sharesCount += 1;
        String url = getListingShareUrl(ad);
        String quote = ad.title + " - " + Models.formatUgx(ad.price)
                + " in " + Models.nonEmpty(ad.district, "Uganda") + " on Kumpi Market Uganda";
        openExternalUrl("https://www.facebook.com/sharer/sharer.php?u=" + Uri.encode(url)
                + "&quote=" + Uri.encode(quote));
    }

    public void shareListingX(final Models.Advertisement ad) {
        if (ad == null) return;
        FirebaseRestClient.incrementListingMetric(ad.id, "sharesCount", ad.sharesCount + 1);
        ad.sharesCount += 1;
        String url = getListingShareUrl(ad);
        String tweet = ad.title + " - " + Models.formatUgx(ad.price)
                + " (" + Models.nonEmpty(ad.district, "Uganda") + ") on @KMUgandacom";
        openExternalUrl("https://twitter.com/intent/tweet?text=" + Uri.encode(tweet)
                + "&url=" + Uri.encode(url));
    }

    public void copyListingLink(final Models.Advertisement ad) {
        if (ad == null) return;
        String url = getListingShareUrl(ad);
        android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        if (cm != null) {
            cm.setPrimaryClip(ClipData.newPlainText("Kumpi Market Listing Link", url));
        }
        Toast.makeText(this, "Listing link copied!", Toast.LENGTH_SHORT).show();
    }

    private View buildGridListingCard(final Models.Advertisement ad) {
        int screenW = getResources().getDisplayMetrics().widthPixels;
        int colW = Math.max(UiHelper.dp(this, 120), (screenW - UiHelper.dp(this, 34)) / 2);
        int imgH = Math.round(colW * 0.75f);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 8));

        // 1. Sharp 4:3 Image Container with FIT_CENTER + Top-Left Package Badge + Top-Right Action Squares
        FrameLayout imgWrap = new FrameLayout(this);
        imgWrap.setBackgroundColor(UiHelper.SLATE_50);
        ImageView thumb = new ImageView(this);
        thumb.setScaleType(ImageView.ScaleType.FIT_CENTER);
        thumb.setBackgroundColor(UiHelper.SLATE_50);
        thumb.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, imgH));
        ImageLoader.loadContain(ad.images.isEmpty() ? null : ad.images.get(0), thumb);
        imgWrap.addView(thumb);

        String pkg = ad.packageId != null ? ad.packageId.toLowerCase(Locale.US) : "";
        if (ad.isFeatured || "featured".equals(pkg)
                || "agent".equals(pkg) || "business".equals(pkg)
                || "business_pro".equals(pkg) || "business_golden".equals(pkg)
                || "diamond".equals(pkg) || "urgent".equals(pkg)) {
            String visualPkg = (ad.isFeatured && "standard".equals(pkg)) ? "featured" : pkg;
            UiHelper.PackageVisual pv = UiHelper.getPackageVisual(visualPkg);
            int pBg = "urgent".equals(pkg) ? UiHelper.RED : pv.badgeBg;
            int pFg = "urgent".equals(pkg) ? Color.WHITE : pv.badgeFg;
            String pLbl = "FEATURED";
            if ("urgent".equals(pkg)) pLbl = "URGENT";
            else if ("agent".equals(pkg)) pLbl = "AGENT";
            else if ("business_pro".equals(pkg) || "business".equals(pkg)) pLbl = "BIZ PRO";
            else if ("business_golden".equals(pkg)) pLbl = "GOLDEN";
            else if ("diamond".equals(pkg)) pLbl = "DIAMOND";

            TextView badge = UiHelper.badgeBoxTv(this, pLbl, pBg, pFg);
            badge.setTextSize(8.5f);
            badge.setMaxWidth(Math.max(UiHelper.dp(this, 56), colW - UiHelper.dp(this, 90)));
            badge.setEllipsize(TextUtils.TruncateAt.END);
            FrameLayout.LayoutParams bLp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
            bLp.leftMargin = UiHelper.dp(this, 5);
            bLp.topMargin = UiHelper.dp(this, 5);
            imgWrap.addView(badge, bLp);
        }

        // Top-Right Compact 24dp Square-Rounded Action Buttons (zero overlap with badge)
        LinearLayout topRightBtns = new LinearLayout(this);
        topRightBtns.setOrientation(LinearLayout.HORIZONTAL);
        FrameLayout.LayoutParams trLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
        trLp.rightMargin = UiHelper.dp(this, 5);
        trLp.topMargin = UiHelper.dp(this, 5);

        if (canDeleteListing(ad)) {
            FrameLayout delBtn = new FrameLayout(this);
            delBtn.setBackground(UiHelper.outlinedBg(this, UiHelper.RED, Color.parseColor("#991B1B"), 6));
            LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(UiHelper.dp(this, 24), UiHelper.dp(this, 24));
            dlp.rightMargin = UiHelper.dp(this, 3);
            delBtn.setLayoutParams(dlp);
            ImageView di = new ImageView(this);
            di.setImageBitmap(UiHelper.drawVectorIcon(this, "trash", Color.WHITE, 12));
            di.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 12), UiHelper.dp(this, 12), Gravity.CENTER));
            delBtn.addView(di);
            delBtn.setOnClickListener(v -> confirmDeleteAd(ad));
            topRightBtns.addView(delBtn);
        }

        FrameLayout shBtn = new FrameLayout(this);
        shBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(UiHelper.dp(this, 24), UiHelper.dp(this, 24));
        slp.rightMargin = UiHelper.dp(this, 3);
        shBtn.setLayoutParams(slp);
        ImageView si = new ImageView(this);
        si.setImageBitmap(UiHelper.drawVectorIcon(this, "share", UiHelper.SLATE_900, 12));
        si.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 12), UiHelper.dp(this, 12), Gravity.CENTER));
        shBtn.addView(si);
        shBtn.setOnClickListener(v -> shareListing(ad));
        topRightBtns.addView(shBtn);

        boolean isFav = favoriteIds.contains(ad.id);
        FrameLayout favBtn = new FrameLayout(this);
        favBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
        favBtn.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 24), UiHelper.dp(this, 24)));
        ImageView fi = new ImageView(this);
        fi.setImageBitmap(UiHelper.drawVectorIcon(this, isFav ? "heart_filled" : "heart",
                isFav ? UiHelper.RED : UiHelper.SLATE_900, 12));
        fi.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 12), UiHelper.dp(this, 12), Gravity.CENTER));
        favBtn.addView(fi);
        favBtn.setOnClickListener(v -> {
            toggleFavorite(ad);
            renderCurrentTab();
        });
        topRightBtns.addView(favBtn);

        imgWrap.addView(topRightBtns, trLp);
        card.addView(imgWrap);
        card.addView(UiHelper.hairlineDivider(this, UiHelper.SLATE_200));

        // 2. Crisp Content Section matching ListingCard.tsx
        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setPadding(UiHelper.dp(this, 8), UiHelper.dp(this, 7), UiHelper.dp(this, 8), UiHelper.dp(this, 8));

        // Meta Row: Pin + District + "· Near you" (emerald text, zero green pill) or Subcategory
        LinearLayout locRow = new LinearLayout(this);
        locRow.setOrientation(LinearLayout.HORIZONTAL);
        locRow.setGravity(Gravity.CENTER_VERTICAL);

        ImageView pinIv = new ImageView(this);
        pinIv.setImageBitmap(UiHelper.drawVectorIcon(this, "pin", UiHelper.SLATE_500, 11));
        LinearLayout.LayoutParams pinLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 11), UiHelper.dp(this, 11));
        pinLp.rightMargin = UiHelper.dp(this, 3);
        pinIv.setLayoutParams(pinLp);
        locRow.addView(pinIv);

        String distStr = Models.nonEmpty(ad.district, "Uganda");
        String subStr = Models.nonEmpty(ad.subcategory, "");
        String titleStr = Models.nonEmpty(ad.title, "Marketplace Listing");
        String sellerStr = Models.nonEmpty(ad.sellerName, "Verified Seller");

        boolean isNear = LocationHelper.isSameDistrict(distStr, userLocation);
        TextView distTv = new TextView(this);
        if (isNear) {
            distTv.setText(distStr + " \u00B7 Near you");
            distTv.setTextColor(UiHelper.EMERALD_DARK);
        } else {
            distTv.setText(distStr + (!subStr.isEmpty() ? (" \u00B7 " + subStr) : ""));
            distTv.setTextColor(UiHelper.SLATE_600);
        }
        distTv.setTextSize(10f);
        distTv.setTypeface(null, Typeface.BOLD);
        distTv.setSingleLine(true);
        distTv.setEllipsize(TextUtils.TruncateAt.END);
        distTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        locRow.addView(distTv);
        info.addView(locRow);

        // Title (2 lines)
        TextView tTv = new TextView(this);
        tTv.setText(titleStr);
        tTv.setTextColor(UiHelper.SLATE_900);
        tTv.setTextSize(12f);
        tTv.setTypeface(null, Typeface.BOLD);
        tTv.setMaxLines(2);
        tTv.setMinLines(2);
        tTv.setEllipsize(TextUtils.TruncateAt.END);
        tTv.setPadding(0, UiHelper.dp(this, 3), 0, 0);
        info.addView(tTv);

        // Price Row + Negotiable / Contact tag
        LinearLayout priceRow = new LinearLayout(this);
        priceRow.setOrientation(LinearLayout.HORIZONTAL);
        priceRow.setGravity(Gravity.CENTER_VERTICAL);
        priceRow.setPadding(0, UiHelper.dp(this, 3), 0, UiHelper.dp(this, 5));

        TextView pTv = new TextView(this);
        pTv.setText(Models.formatUgx(ad.price));
        pTv.setTextColor(UiHelper.SLATE_950);
        pTv.setTextSize(12.5f);
        pTv.setTypeface(null, Typeface.BOLD);
        pTv.setSingleLine(true);
        pTv.setEllipsize(TextUtils.TruncateAt.END);
        pTv.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        priceRow.addView(pTv);

        if ("negotiable".equals(ad.priceType)) {
            TextView negTv = new TextView(this);
            negTv.setText("Neg.");
            negTv.setTextColor(UiHelper.SLATE_600);
            negTv.setTextSize(9f);
            negTv.setTypeface(null, Typeface.BOLD);
            priceRow.addView(negTv);
        } else if ("contact_for_price".equals(ad.priceType)) {
            TextView cfpTv = new TextView(this);
            cfpTv.setText("Contact");
            cfpTv.setTextColor(UiHelper.SLATE_600);
            cfpTv.setTextSize(9f);
            cfpTv.setTypeface(null, Typeface.BOLD);
            priceRow.addView(cfpTv);
        }
        info.addView(priceRow);

        // Hairline Divider
        info.addView(UiHelper.hairlineDivider(this, UiHelper.SLATE_100));

        // Footer Row: Seller Name + Verified Tick | WhatsApp + Call Compact 28dp Buttons
        LinearLayout sellerRow = new LinearLayout(this);
        sellerRow.setOrientation(LinearLayout.HORIZONTAL);
        sellerRow.setGravity(Gravity.CENTER_VERTICAL);
        sellerRow.setPadding(0, UiHelper.dp(this, 5), 0, 0);

        LinearLayout sellerLeft = new LinearLayout(this);
        sellerLeft.setOrientation(LinearLayout.HORIZONTAL);
        sellerLeft.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams slLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        slLp.rightMargin = UiHelper.dp(this, 4);
        sellerLeft.setLayoutParams(slLp);

        TextView sellerTv = new TextView(this);
        sellerTv.setText(sellerStr);
        sellerTv.setTextColor(UiHelper.SLATE_700);
        sellerTv.setTextSize(10f);
        sellerTv.setTypeface(null, Typeface.BOLD);
        sellerTv.setSingleLine(true);
        sellerTv.setEllipsize(TextUtils.TruncateAt.END);
        sellerLeft.addView(sellerTv);

        if (ad.sellerVerified) {
            ImageView verIv = new ImageView(this);
            verIv.setImageBitmap(UiHelper.drawVectorIcon(this, "verified", UiHelper.EMERALD, 12));
            LinearLayout.LayoutParams vLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 12), UiHelper.dp(this, 12));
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
            waIconBtn.setBackground(UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, Color.parseColor("#6EE7B7"), 6));
            LinearLayout.LayoutParams wLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 28), UiHelper.dp(this, 28));
            wLp.rightMargin = UiHelper.dp(this, 4);
            waIconBtn.setLayoutParams(wLp);
            ImageView wi = new ImageView(this);
            wi.setImageBitmap(UiHelper.drawVectorIcon(this, "whatsapp", UiHelper.EMERALD_DARK, 14));
            wi.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 14), UiHelper.dp(this, 14), Gravity.CENTER));
            waIconBtn.addView(wi);
            waIconBtn.setOnClickListener(v -> {
                ad.whatsappClicksCount += 1;
                FirebaseRestClient.incrementListingMetric(ad.id, "whatsappClicksCount", ad.whatsappClicksCount);
                openWhatsApp(waPhone, "Hello " + sellerStr + ", I saw your listing \"" + titleStr + "\" on Kumpi Market Uganda.");
            });
            sellerRow.addView(waIconBtn);
        }

        FrameLayout callIconBtn = new FrameLayout(this);
        callIconBtn.setBackground(UiHelper.outlinedBg(this, UiHelper.SLATE_100, UiHelper.SLATE_300, 6));
        callIconBtn.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 28), UiHelper.dp(this, 28)));
        ImageView ci = new ImageView(this);
        ci.setImageBitmap(UiHelper.drawVectorIcon(this, "phone", UiHelper.SLATE_900, 14));
        ci.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 14), UiHelper.dp(this, 14), Gravity.CENTER));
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

    // ==================== TAB 1: BROWSE (FULL WEBSITE SEARCH PARITY) ====================

    private View buildBrowseView() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        List<Models.Advertisement> activeAds = getActiveAds();

        // Search input + Clear button
        LinearLayout searchCard = new LinearLayout(this);
        searchCard.setOrientation(LinearLayout.VERTICAL);
        searchCard.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        searchCard.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

        LinearLayout kwRow = new LinearLayout(this);
        kwRow.setOrientation(LinearLayout.HORIZONTAL);
        kwRow.setGravity(Gravity.CENTER_VERTICAL);

        EditText searchBox = UiHelper.makeInput(this, "Search items, districts, categories...");
        searchBox.setText(searchQuery);
        searchBox.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        kwRow.addView(searchBox);

        Button filtersToggleBtn = UiHelper.smallPillButton(this, "Filters",
                browseFiltersExpanded ? UiHelper.EMERALD : UiHelper.SLATE_100,
                browseFiltersExpanded ? Color.WHITE : UiHelper.SLATE_900);
        LinearLayout.LayoutParams ftLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, UiHelper.dp(this, 40));
        ftLp.leftMargin = UiHelper.dp(this, 6);
        filtersToggleBtn.setLayoutParams(ftLp);
        kwRow.addView(filtersToggleBtn);
        searchCard.addView(kwRow, UiHelper.marginBottom(this, 8));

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
        districtSpinner.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 44), 1.2f));
        filterRow.addView(districtSpinner);

        Spinner sortSpinner = new Spinner(this);
        final String[] sortKeys = new String[]{"relevance", "newest", "price_asc", "price_desc", "views"};
        sortSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Relevance & Promoted", "Newest First", "Price: Low-High", "Price: High-Low", "Most Viewed"}));
        UiHelper.styleSpinner(this, sortSpinner);
        int sIdx = 0;
        for (int i = 0; i < sortKeys.length; i++) {
            if (sortKeys[i].equals(browseSort)) { sIdx = i; break; }
        }
        sortSpinner.setSelection(sIdx);
        LinearLayout.LayoutParams spLp = new LinearLayout.LayoutParams(0, UiHelper.dp(this, 44), 1f);
        spLp.leftMargin = UiHelper.dp(this, 8);
        sortSpinner.setLayoutParams(spLp);
        filterRow.addView(sortSpinner);
        searchCard.addView(filterRow);

        // Collapsible Advanced Filter Drawer (Condition, Min/Max Price UGX, Verified Sellers Only)
        LinearLayout advDrawer = new LinearLayout(this);
        advDrawer.setOrientation(LinearLayout.VERTICAL);
        advDrawer.setVisibility(browseFiltersExpanded ? View.VISIBLE : View.GONE);
        advDrawer.setPadding(0, UiHelper.dp(this, 10), 0, 0);
        advDrawer.addView(UiHelper.hairlineDivider(this, UiHelper.SLATE_200), UiHelper.marginBottom(this, 8));

        final String[] condKeys = new String[]{"all", "new", "used_like_new", "used_good", "used_fair"};
        final String[] condLabels = new String[]{"Any Condition", "Brand New", "Used - Like New", "Used - Good", "Used - Fair"};
        Spinner condSpinner = new Spinner(this);
        condSpinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, condLabels));
        UiHelper.styleSpinner(this, condSpinner);
        int cIdx = 0;
        for (int i = 0; i < condKeys.length; i++) {
            if (condKeys[i].equals(browseCondition)) { cIdx = i; break; }
        }
        condSpinner.setSelection(cIdx);
        advDrawer.addView(UiHelper.labelText(this, "Condition"), UiHelper.marginBottom(this, 4));
        advDrawer.addView(condSpinner, UiHelper.marginBottom(this, 8));

        LinearLayout priceRow = new LinearLayout(this);
        priceRow.setOrientation(LinearLayout.HORIZONTAL);
        EditText minEt = UiHelper.makeInput(this, "Min Price (UGX)");
        minEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        minEt.setText(browseMinPrice);
        minEt.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        EditText maxEt = UiHelper.makeInput(this, "Max Price (UGX)");
        maxEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        maxEt.setText(browseMaxPrice);
        LinearLayout.LayoutParams mxLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        mxLp.leftMargin = UiHelper.dp(this, 8);
        maxEt.setLayoutParams(mxLp);
        priceRow.addView(minEt);
        priceRow.addView(maxEt);
        advDrawer.addView(priceRow, UiHelper.marginBottom(this, 6));

        CheckBox verOnlyCb = new CheckBox(this);
        verOnlyCb.setText("Verified Sellers Only");
        verOnlyCb.setTextColor(UiHelper.SLATE_900);
        verOnlyCb.setTextSize(12.5f);
        verOnlyCb.setChecked(browseVerifiedOnly);
        advDrawer.addView(verOnlyCb);

        searchCard.addView(advDrawer);
        col.addView(searchCard, UiHelper.marginBottom(this, 10));

        col.addView(buildCategoryChipsRow(true), UiHelper.marginBottom(this, 10));

        LinearLayout metaRow = new LinearLayout(this);
        metaRow.setOrientation(LinearLayout.HORIZONTAL);
        metaRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView countLabel = new TextView(this);
        countLabel.setTextColor(UiHelper.SLATE_700);
        countLabel.setTextSize(12.5f);
        countLabel.setTypeface(null, Typeface.BOLD);
        countLabel.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        metaRow.addView(countLabel);

        Button clearFiltersBtn = UiHelper.smallPillButton(this, "Clear Filters", Color.WHITE, UiHelper.SLATE_900);
        clearFiltersBtn.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
        LinearLayout.LayoutParams cfLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cfLp.rightMargin = UiHelper.dp(this, 6);
        clearFiltersBtn.setLayoutParams(cfLp);
        clearFiltersBtn.setOnClickListener(v -> {
            searchQuery = "";
            selectedCategoryId = "all";
            selectedDistrict = "All Districts";
            browseSort = "relevance";
            browseCondition = "all";
            browseMinPrice = "";
            browseMaxPrice = "";
            browseVerifiedOnly = false;
            browsePage = 1;
            renderCurrentTab();
        });
        metaRow.addView(clearFiltersBtn);

        Button saveAlertBtn = UiHelper.smallPillButton(this, "+ Save Alert", UiHelper.EMERALD_LIGHT, UiHelper.EMERALD_DARK);
        saveAlertBtn.setOnClickListener(v -> {
            FirebaseRestClient.addSavedSearch(MainActivity.this, searchQuery, selectedCategoryId, selectedDistrict);
            savedSearches = FirebaseRestClient.getSavedSearches(MainActivity.this);
            Toast.makeText(MainActivity.this, "Search alert saved.", Toast.LENGTH_SHORT).show();
        });
        metaRow.addView(saveAlertBtn);
        col.addView(metaRow, UiHelper.marginBottom(this, 10));

        LinearLayout resultsContainer = new LinearLayout(this);
        resultsContainer.setOrientation(LinearLayout.VERTICAL);
        col.addView(resultsContainer, UiHelper.fullWidthParams());

        final Runnable[] applyFilterHolder = new Runnable[1];
        applyFilterHolder[0] = () -> {
            resultsContainer.removeAllViews();
            boolean hasFilters = !searchQuery.trim().isEmpty()
                    || (!"all".equalsIgnoreCase(selectedCategoryId) && !selectedCategoryId.trim().isEmpty())
                    || (!"All Districts".equalsIgnoreCase(selectedDistrict) && !"all".equalsIgnoreCase(selectedDistrict))
                    || !"all".equalsIgnoreCase(browseCondition)
                    || !browseMinPrice.trim().isEmpty()
                    || !browseMaxPrice.trim().isEmpty()
                    || browseVerifiedOnly;
            clearFiltersBtn.setVisibility(hasFilters ? View.VISIBLE : View.GONE);

            long minP = parseLongSafe(browseMinPrice);
            long maxP = parseLongSafe(browseMaxPrice);
            String q = searchQuery.trim().toLowerCase(Locale.US);
            String[] tokens = q.isEmpty() ? new String[0] : q.split("\\s+");

            List<Models.Advertisement> matches = new ArrayList<>();
            for (Models.Advertisement ad : activeAds) {
                if (tokens.length > 0) {
                    String fullText = (Models.nonEmpty(ad.title, "") + " "
                            + Models.nonEmpty(ad.description, "") + " "
                            + Models.nonEmpty(ad.categoryName, "") + " "
                            + Models.nonEmpty(ad.subcategory, "") + " "
                            + Models.nonEmpty(ad.district, "") + " "
                            + Models.nonEmpty(ad.town, "") + " "
                            + Models.nonEmpty(ad.sellerName, "")).toLowerCase(Locale.US);
                    boolean allOk = true;
                    for (String token : tokens) {
                        if (!token.isEmpty() && !fullText.contains(token)) {
                            allOk = false;
                            break;
                        }
                    }
                    if (!allOk) continue;
                }
                boolean matchCat = selectedCategoryId == null
                        || "all".equalsIgnoreCase(selectedCategoryId)
                        || selectedCategoryId.trim().isEmpty()
                        || selectedCategoryId.equalsIgnoreCase(ad.categoryId)
                        || Models.nonEmpty(ad.categoryName, "").equalsIgnoreCase(selectedCategoryId);
                if (!matchCat) continue;

                boolean matchDist = selectedDistrict == null
                        || "All Districts".equalsIgnoreCase(selectedDistrict)
                        || "all".equalsIgnoreCase(selectedDistrict)
                        || selectedDistrict.toLowerCase(Locale.US).contains("all")
                        || selectedDistrict.trim().isEmpty()
                        || LocationHelper.isSameDistrict(ad.district, selectedDistrict);
                if (!matchDist) continue;

                if (!"all".equalsIgnoreCase(browseCondition) && !browseCondition.equalsIgnoreCase(ad.condition)) {
                    continue;
                }
                if (minP > 0L && ad.price < minP) continue;
                if (maxP > 0L && ad.price > maxP) continue;
                if (browseVerifiedOnly && !ad.sellerVerified) continue;

                matches.add(ad);
            }

            if ("price_asc".equals(browseSort)) {
                Collections.sort(matches, (a, b) -> Long.compare(a.price, b.price));
            } else if ("price_desc".equals(browseSort)) {
                Collections.sort(matches, (a, b) -> Long.compare(b.price, a.price));
            } else if ("views".equals(browseSort)) {
                Collections.sort(matches, (a, b) -> Long.compare(b.viewsCount, a.viewsCount));
            } else if ("newest".equals(browseSort)) {
                Collections.sort(matches, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
            } else {
                // Relevance & Promoted: Featured/Promoted first, near userLocation second, newest third
                final String near = Models.nonEmpty(userLocation, "Kampala Capital City");
                Collections.sort(matches, (a, b) -> {
                    boolean aProm = a.isFeatured || a.isPromoted;
                    boolean bProm = b.isFeatured || b.isPromoted;
                    if (aProm != bProm) return aProm ? -1 : 1;
                    boolean aNear = LocationHelper.isSameDistrict(a.district, near);
                    boolean bNear = LocationHelper.isSameDistrict(b.district, near);
                    if (aNear != bNear) return aNear ? -1 : 1;
                    return Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt));
                });
            }

            countLabel.setText(matches.size() + " matching ads \u00B7 Near " + userLocation);

            if (isLoading) {
                resultsContainer.addView(UiHelper.loadingSpinner(MainActivity.this, "Loading listings..."));
            } else if (matches.isEmpty()) {
                resultsContainer.addView(UiHelper.emptyCard(MainActivity.this, "No matching ads found",
                        "Try clearing your search or broadening the district or price filters.",
                        "Reset Filters", () -> {
                            searchQuery = "";
                            selectedCategoryId = "all";
                            selectedDistrict = "All Districts";
                            browseSort = "relevance";
                            browseCondition = "all";
                            browseMinPrice = "";
                            browseMaxPrice = "";
                            browseVerifiedOnly = false;
                            browsePage = 1;
                            renderCurrentTab();
                        }));
            } else {
                int perPage = 8;
                int totalPages = Math.max(1, (int) Math.ceil(matches.size() / (double) perPage));
                if (browsePage > totalPages) browsePage = totalPages;
                if (browsePage < 1) browsePage = 1;
                int start = (browsePage - 1) * perPage;
                int end = Math.min(start + perPage, matches.size());
                List<Models.Advertisement> pageSlice = matches.subList(start, end);
                addTwoColumnGrid(resultsContainer, pageSlice, pageSlice.size());
                if (totalPages > 1) {
                    resultsContainer.addView(buildPaginationBar(
                            (start + 1) + "-" + end + " of " + matches.size() + " listings",
                            browsePage, totalPages,
                            () -> { browsePage = Math.max(1, browsePage - 1); applyFilterHolder[0].run(); if (activeScrollView != null) activeScrollView.smoothScrollTo(0, 0); },
                            () -> { browsePage = Math.min(totalPages, browsePage + 1); applyFilterHolder[0].run(); if (activeScrollView != null) activeScrollView.smoothScrollTo(0, 0); }
                    ), UiHelper.marginBottom(MainActivity.this, 8));
                }
            }
        };

        filtersToggleBtn.setOnClickListener(v -> {
            browseFiltersExpanded = !browseFiltersExpanded;
            advDrawer.setVisibility(browseFiltersExpanded ? View.VISIBLE : View.GONE);
            filtersToggleBtn.setBackground(UiHelper.roundedBg(MainActivity.this,
                    browseFiltersExpanded ? UiHelper.EMERALD : UiHelper.SLATE_100, 6));
            filtersToggleBtn.setTextColor(browseFiltersExpanded ? Color.WHITE : UiHelper.SLATE_900);
        });

        searchBox.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                searchQuery = s.toString();
                browsePage = 1;
                applyFilterHolder[0].run();
            }
            @Override public void afterTextChanged(Editable s) {}
        });

        minEt.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                browseMinPrice = s.toString();
                browsePage = 1;
                applyFilterHolder[0].run();
            }
            @Override public void afterTextChanged(Editable s) {}
        });

        maxEt.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                browseMaxPrice = s.toString();
                browsePage = 1;
                applyFilterHolder[0].run();
            }
            @Override public void afterTextChanged(Editable s) {}
        });

        verOnlyCb.setOnCheckedChangeListener((buttonView, isChecked) -> {
            browseVerifiedOnly = isChecked;
            browsePage = 1;
            applyFilterHolder[0].run();
        });

        condSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String k = condKeys[pos];
                if (!k.equals(browseCondition)) {
                    browseCondition = k;
                    browsePage = 1;
                    applyFilterHolder[0].run();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        districtSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String chosen = distOptions.get(pos);
                if (!chosen.equals(selectedDistrict)) {
                    selectedDistrict = chosen;
                    browsePage = 1;
                    applyFilterHolder[0].run();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        sortSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                String k = sortKeys[pos];
                if (!k.equals(browseSort)) {
                    browseSort = k;
                    browsePage = 1;
                    applyFilterHolder[0].run();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        applyFilterHolder[0].run();
        return makeScrollablePage(col);
    }

    // ==================== TAB 5: RECENT ADS (WEBSITE PARITY) ====================

    private View buildRecentAdsView() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        List<Models.Advertisement> activeAds = getActiveAds();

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
            if (!"all".equalsIgnoreCase(recentCategoryFilter) && !recentCategoryFilter.equalsIgnoreCase(ad.categoryId)) continue;
            if (!"All Districts".equalsIgnoreCase(recentDistrictFilter)
                    && !LocationHelper.isSameDistrict(ad.district, recentDistrictFilter)) continue;
            filtered.add(ad);
        }

        // Header Banner
        LinearLayout headerCard = new LinearLayout(this);
        headerCard.setOrientation(LinearLayout.VERTICAL);
        headerCard.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 10));
        headerCard.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 10), UiHelper.dp(this, 12), UiHelper.dp(this, 10));

        LinearLayout hTop = new LinearLayout(this);
        hTop.setOrientation(LinearLayout.HORIZONTAL);
        hTop.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout hInfo = new LinearLayout(this);
        hInfo.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams hiLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        hiLp.rightMargin = UiHelper.dp(this, 8);
        hInfo.setLayoutParams(hiLp);
        TextView hTitle = UiHelper.sectionHeader(this, "Recent Ads \u00B7 " + filtered.size() + " live");
        hTitle.setTextSize(16f);
        hInfo.addView(hTitle);
        TextView hSub = new TextView(this);
        hSub.setText("Newest listings across Uganda, ordered most recent first");
        hSub.setTextColor(UiHelper.SLATE_600);
        hSub.setTextSize(11.5f);
        hInfo.addView(hSub);
        hTop.addView(hInfo);

        Button refreshBtn = UiHelper.smallPillButton(this, "Refresh", UiHelper.SLATE_100, UiHelper.SLATE_900);
        LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rLp.rightMargin = UiHelper.dp(this, 6);
        refreshBtn.setLayoutParams(rLp);
        refreshBtn.setOnClickListener(v -> refreshAllData());
        hTop.addView(refreshBtn);

        Button postNowBtn = UiHelper.smallPillButton(this, "+ Post Ad", UiHelper.EMERALD, Color.WHITE);
        postNowBtn.setOnClickListener(v -> switchTab(2));
        hTop.addView(postNowBtn);

        headerCard.addView(hTop);
        col.addView(headerCard, UiHelper.marginBottom(this, 10));

        // Time range filter tabs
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
            b.setBackground(active
                    ? UiHelper.roundedBg(this, UiHelper.ORANGE, 6)
                    : UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(this, 6);
            b.setLayoutParams(lp);
            b.setOnClickListener(v -> {
                recentTimeRange = r[0];
                recentPage = 1;
                renderCurrentTab();
            });
            tRow.addView(b);
        }
        tHsv.addView(tRow);
        col.addView(tHsv, UiHelper.marginBottom(this, 8));

        // Category & District Filter Row matching RecentAdsView.tsx
        LinearLayout rFilterRow = new LinearLayout(this);
        rFilterRow.setOrientation(LinearLayout.HORIZONTAL);

        Spinner rCatSp = new Spinner(this);
        rCatSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, categories));
        UiHelper.styleSpinner(this, rCatSp);
        int rcIdx = 0;
        for (int i = 0; i < categories.size(); i++) {
            if (categories.get(i).id.equals(recentCategoryFilter)) { rcIdx = i; break; }
        }
        rCatSp.setSelection(rcIdx);
        rCatSp.setLayoutParams(new LinearLayout.LayoutParams(0, UiHelper.dp(this, 42), 1f));
        final int initRcIdx = rcIdx;
        rCatSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            private boolean first = true;
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                if (first) { first = false; return; }
                if (pos != initRcIdx) {
                    recentCategoryFilter = categories.get(pos).id;
                    recentPage = 1;
                    renderCurrentTab();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });
        rFilterRow.addView(rCatSp);

        final List<String> rDistOpts = new ArrayList<>();
        rDistOpts.add("All Districts");
        Collections.addAll(rDistOpts, Models.UGANDA_DISTRICTS);
        Spinner rDistSp = new Spinner(this);
        rDistSp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, rDistOpts));
        UiHelper.styleSpinner(this, rDistSp);
        int rdIdx = Math.max(0, rDistOpts.indexOf(recentDistrictFilter));
        rDistSp.setSelection(rdIdx);
        LinearLayout.LayoutParams rdLp = new LinearLayout.LayoutParams(0, UiHelper.dp(this, 42), 1f);
        rdLp.leftMargin = UiHelper.dp(this, 8);
        rDistSp.setLayoutParams(rdLp);
        final int initRdIdx = rdIdx;
        rDistSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            private boolean first = true;
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                if (first) { first = false; return; }
                if (pos != initRdIdx) {
                    recentDistrictFilter = rDistOpts.get(pos);
                    recentPage = 1;
                    renderCurrentTab();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });
        rFilterRow.addView(rDistSp);
        col.addView(rFilterRow, UiHelper.marginBottom(this, 10));

        if (isLoading && filtered.isEmpty()) {
            col.addView(UiHelper.loadingSpinner(this, "Loading recent ads..."));
        } else if (filtered.isEmpty()) {
            col.addView(UiHelper.emptyCard(
                    this,
                    "No recent ads match your filters",
                    "Switch back to All Recent or clear category/district filters.",
                    "Show All Recent Ads",
                    () -> {
                        recentTimeRange = "all";
                        recentCategoryFilter = "all";
                        recentDistrictFilter = "All Districts";
                        recentPage = 1;
                        renderCurrentTab();
                    }
            ));
        } else {
            int perPage = 8;
            int totalPages = Math.max(1, (int) Math.ceil(filtered.size() / (double) perPage));
            if (recentPage > totalPages) recentPage = totalPages;
            if (recentPage < 1) recentPage = 1;
            int start = (recentPage - 1) * perPage;
            int end = Math.min(start + perPage, filtered.size());
            List<Models.Advertisement> slice = filtered.subList(start, end);
            addTwoColumnGrid(col, slice, slice.size());
            if (totalPages > 1) {
                col.addView(buildPaginationBar(
                        "Page " + recentPage + " of " + totalPages + " (" + filtered.size() + " recent ads)",
                        recentPage, totalPages,
                        () -> { recentPage = Math.max(1, recentPage - 1); renderCurrentTab(); },
                        () -> { recentPage = Math.min(totalPages, recentPage + 1); renderCurrentTab(); }
                ), UiHelper.marginBottom(this, 8));
            }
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

        // Dynamic Visual Packages Filtered by Account Type (Exact parity with PricingPackagesModal.tsx & PostAdWizardModal.tsx)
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
                ? "Business Account: Regular + Business Pro, Business Golden & Diamond unlocked."
                : "Regular Account: Standard, Featured & Bronze single-product packages.");
        pkgNoteTv.setTextColor(UiHelper.SLATE_600);
        pkgNoteTv.setTextSize(11.5f);

        int preIdx = 0;
        for (int i = 0; i < eligiblePkgs.size(); i++) {
            if (eligiblePkgs.get(i).id.equals(selectedPackageForPost)) preIdx = i;
        }
        selectedPackageForPost = eligiblePkgs.get(preIdx).id;
        final int[] selectedPkgIdxHolder = new int[]{preIdx};

        LinearLayout pkgListContainer = new LinearLayout(this);
        pkgListContainer.setOrientation(LinearLayout.VERTICAL);
        final LinearLayout[] pkgCardViews = new LinearLayout[eligiblePkgs.size()];
        final ImageView[] pkgCheckViews = new ImageView[eligiblePkgs.size()];

        final CheckBox boostBannerCb = new CheckBox(this);
        boostBannerCb.setTextSize(12.5f);
        boostBannerCb.setTextColor(UiHelper.SLATE_900);
        boostBannerCb.setChecked(draftBoostSelected);

        LinearLayout boostAddonBox = new LinearLayout(this);
        boostAddonBox.setOrientation(LinearLayout.VERTICAL);
        boostAddonBox.setBackground(UiHelper.outlinedBg(this, Color.parseColor("#FFFBEB"), Color.parseColor("#F59E0B"), 8));
        boostAddonBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));
        TextView boostAddonTitle = new TextView(this);
        boostAddonTitle.setText("Homepage Rotating Banner Boost (" + Math.max(1, settings.boostBannerDurationDays) + " Days)");
        boostAddonTitle.setTextSize(12f);
        boostAddonTitle.setTypeface(null, Typeface.BOLD);
        boostAddonTitle.setTextColor(Color.parseColor("#92400E"));
        boostAddonBox.addView(boostAddonTitle, UiHelper.marginBottom(this, 2));
        boostAddonBox.addView(boostBannerCb);

        final CheckBox featAddonCb = new CheckBox(this);
        featAddonCb.setText("Add Featured Spotlight (+UGX 10,000)");
        featAddonCb.setTextSize(12.5f);
        featAddonCb.setTextColor(UiHelper.SLATE_900);

        LinearLayout bizAddonBox = new LinearLayout(this);
        bizAddonBox.setOrientation(LinearLayout.VERTICAL);
        bizAddonBox.setBackground(UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, Color.parseColor("#A7F3D0"), 8));
        bizAddonBox.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));
        TextView bizAddonTitle = new TextView(this);
        bizAddonTitle.setText("Business Account Spotlight Add-on");
        bizAddonTitle.setTextSize(12f);
        bizAddonTitle.setTypeface(null, Typeface.BOLD);
        bizAddonTitle.setTextColor(UiHelper.EMERALD_DARK);
        bizAddonBox.addView(bizAddonTitle, UiHelper.marginBottom(this, 2));
        bizAddonBox.addView(featAddonCb);
        bizAddonBox.setVisibility(isBizAccount && !settings.freePostingEnabled ? View.VISIBLE : View.GONE);

        EditText momoInput = UiHelper.makeInput(this, "MTN MoMo or Airtel Money Number to Pay *");
        momoInput.setInputType(InputType.TYPE_CLASS_PHONE);
        if (!draftMomo.isEmpty()) momoInput.setText(draftMomo);
        else if (currentUser != null && !currentUser.phone.isEmpty()) momoInput.setText(currentUser.phone);

        long initFee = settings.freePostingEnabled ? 0L : eligiblePkgs.get(preIdx).feeUgx;
        momoInput.setVisibility(initFee == 0L ? View.GONE : View.VISIBLE);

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

        Button submitBtn = UiHelper.primaryButton(this,
                initFee == 0L ? "Publish Ad Free" : ("Pay " + Models.formatUgx(initFee) + " & Publish"));

        final Runnable updatePackageCardsUi = () -> {
            int cur = selectedPkgIdxHolder[0];
            for (int k = 0; k < eligiblePkgs.size(); k++) {
                Models.ListingPackage kp = eligiblePkgs.get(k);
                UiHelper.PackageVisual kv = UiHelper.getPackageVisual(kp.id);
                boolean sel = (k == cur);
                if (pkgCardViews[k] != null) {
                    pkgCardViews[k].setBackground(sel
                            ? UiHelper.outlinedBg(this, UiHelper.EMERALD_LIGHT, UiHelper.EMERALD, 10, 2)
                            : UiHelper.outlinedBg(this, Color.WHITE, kv.borderColor, 10, 1));
                }
                if (pkgCheckViews[k] != null) {
                    pkgCheckViews[k].setVisibility(sel ? View.VISIBLE : View.INVISIBLE);
                }
            }
            Models.ListingPackage activePkg = eligiblePkgs.get(cur);
            selectedPackageForPost = activePkg.id;
            long bPrice = Models.resolveBoostPrice(settings, activePkg.id);
            long fPrice = activePkg.featuredPriceUgx > 0 ? activePkg.featuredPriceUgx : 10000L;
            boostBannerCb.setText(bPrice == 0L
                    ? ("Include in Homepage Banner Carousel (FREE · " + Math.max(1, settings.boostBannerDurationDays) + "d)")
                    : ("Include in Homepage Banner Carousel (+" + Models.formatUgx(bPrice) + " · " + Math.max(1, settings.boostBannerDurationDays) + "d)"));
            featAddonCb.setText("Add Featured Spotlight (+" + Models.formatUgx(fPrice) + ")");
            long baseFee = settings.freePostingEnabled ? 0L : activePkg.feeUgx;
            long boostExtra = boostBannerCb.isChecked() ? bPrice : 0L;
            long featExtra = (!settings.freePostingEnabled && isBizAccount && featAddonCb.isChecked()) ? fPrice : 0L;
            long effFee = baseFee + boostExtra + featExtra;
            momoInput.setVisibility(effFee == 0L ? View.GONE : View.VISIBLE);
            submitBtn.setText(effFee == 0L ? "Publish Ad Free" : ("Pay " + Models.formatUgx(effFee) + " & Publish"));
        };

        boostBannerCb.setOnCheckedChangeListener((btn, isChecked) -> {
            draftBoostSelected = isChecked;
            updatePackageCardsUi.run();
        });
        featAddonCb.setOnCheckedChangeListener((btn, isChecked) -> updatePackageCardsUi.run());

        for (int i = 0; i < eligiblePkgs.size(); i++) {
            final int idx = i;
            Models.ListingPackage pkg = eligiblePkgs.get(i);
            UiHelper.PackageVisual v = UiHelper.getPackageVisual(pkg.id);
            long effFee = settings.freePostingEnabled ? 0L : pkg.feeUgx;
            boolean isZero = (effFee == 0L);

            LinearLayout pCard = new LinearLayout(this);
            pCard.setOrientation(LinearLayout.VERTICAL);
            pCard.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10), UiHelper.dp(this, 10));

            // Header Row: Icon Box + Rectangular Badge + Price/Duration + Selected Check
            LinearLayout top = new LinearLayout(this);
            top.setOrientation(LinearLayout.HORIZONTAL);
            top.setGravity(Gravity.CENTER_VERTICAL);

            FrameLayout iconBox = new FrameLayout(this);
            iconBox.setBackground(UiHelper.outlinedBg(this, UiHelper.SLATE_50, UiHelper.SLATE_200, 6));
            LinearLayout.LayoutParams ibLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 28), UiHelper.dp(this, 28));
            ibLp.rightMargin = UiHelper.dp(this, 8);
            iconBox.setLayoutParams(ibLp);
            ImageView pIcon = new ImageView(this);
            pIcon.setImageBitmap(UiHelper.drawVectorIcon(this, v.iconKind, UiHelper.SLATE_900, 15));
            pIcon.setLayoutParams(new FrameLayout.LayoutParams(UiHelper.dp(this, 15), UiHelper.dp(this, 15), Gravity.CENTER));
            iconBox.addView(pIcon);
            top.addView(iconBox);

            LinearLayout midCol = new LinearLayout(this);
            midCol.setOrientation(LinearLayout.VERTICAL);
            midCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            LinearLayout titleBadgeRow = new LinearLayout(this);
            titleBadgeRow.setOrientation(LinearLayout.HORIZONTAL);
            titleBadgeRow.setGravity(Gravity.CENTER_VERTICAL);

            TextView pNameTv = new TextView(this);
            pNameTv.setText(Models.nonEmpty(pkg.name, pkg.id));
            pNameTv.setTextColor(UiHelper.SLATE_950);
            pNameTv.setTextSize(14f);
            pNameTv.setTypeface(null, Typeface.BOLD);
            pNameTv.setSingleLine(true);
            pNameTv.setEllipsize(TextUtils.TruncateAt.END);
            titleBadgeRow.addView(pNameTv);

            String bText = Models.nonEmpty(pkg.badge, pkg.name).toUpperCase(Locale.US);
            TextView pBadge = UiHelper.badgeBoxTv(this, bText, v.badgeBg, v.badgeFg);
            pBadge.setTextSize(8.5f);
            LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            pbLp.leftMargin = UiHelper.dp(this, 6);
            pBadge.setLayoutParams(pbLp);
            titleBadgeRow.addView(pBadge);
            midCol.addView(titleBadgeRow);

            // Price & Duration Summary Line
            LinearLayout priceLine = new LinearLayout(this);
            priceLine.setOrientation(LinearLayout.HORIZONTAL);
            priceLine.setGravity(Gravity.CENTER_VERTICAL);
            priceLine.setPadding(0, UiHelper.dp(this, 2), 0, 0);

            TextView feeTv = new TextView(this);
            String qtyLabel = pkg.listingQuantity > 1
                    ? ("Up to " + pkg.listingQuantity + " listings")
                    : "1 listing";
            feeTv.setText((isZero ? "FREE (UGX 0)" : Models.formatUgx(effFee))
                    + " \u00B7 " + pkg.durationDays + "d \u00B7 " + qtyLabel);
            feeTv.setTextColor(isZero ? UiHelper.EMERALD_DARK : UiHelper.SLATE_900);
            feeTv.setTextSize(12f);
            feeTv.setTypeface(null, Typeface.BOLD);
            priceLine.addView(feeTv);

            if (isZero && pkg.feeUgx > 0) {
                TextView strikeTv = new TextView(this);
                strikeTv.setText(Models.formatUgx(pkg.feeUgx));
                strikeTv.setTextColor(UiHelper.SLATE_500);
                strikeTv.setTextSize(10.5f);
                strikeTv.setPaintFlags(strikeTv.getPaintFlags() | Paint.STRIKE_THRU_TEXT_FLAG);
                LinearLayout.LayoutParams stLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                stLp.leftMargin = UiHelper.dp(this, 6);
                strikeTv.setLayoutParams(stLp);
                priceLine.addView(strikeTv);
            }
            midCol.addView(priceLine);
            top.addView(midCol);

            ImageView chkIv = new ImageView(this);
            chkIv.setImageBitmap(UiHelper.drawVectorIcon(this, "check", UiHelper.EMERALD_DARK, 18));
            LinearLayout.LayoutParams ckLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 18), UiHelper.dp(this, 18));
            ckLp.leftMargin = UiHelper.dp(this, 6);
            chkIv.setLayoutParams(ckLp);
            top.addView(chkIv);

            pCard.addView(top);

            String subDesc = !Models.nonEmpty(pkg.tagline, "").isEmpty()
                    ? pkg.tagline
                    : ((pkg.features != null && !pkg.features.isEmpty()) ? pkg.features.get(0) : "");
            if (!subDesc.isEmpty()) {
                TextView pDescTv = new TextView(this);
                pDescTv.setText(subDesc);
                pDescTv.setTextColor(UiHelper.SLATE_600);
                pDescTv.setTextSize(11f);
                pDescTv.setMaxLines(2);
                pDescTv.setEllipsize(TextUtils.TruncateAt.END);
                pDescTv.setPadding(0, UiHelper.dp(this, 4), 0, 0);
                pCard.addView(pDescTv);
            }

            pCard.setOnClickListener(vw -> {
                selectedPkgIdxHolder[0] = idx;
                updatePackageCardsUi.run();
            });

            pkgCardViews[i] = pCard;
            pkgCheckViews[i] = chkIv;
            pkgListContainer.addView(pCard, UiHelper.marginBottom(this, 8));
        }
        updatePackageCardsUi.run();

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
        col.addView(UiHelper.sectionHeader(this, "Choose Listing Package"), UiHelper.marginBottom(this, 4));
        col.addView(pkgNoteTv, UiHelper.marginBottom(this, 8));
        col.addView(pkgListContainer, UiHelper.marginBottom(this, 6));
        col.addView(boostAddonBox, UiHelper.marginBottom(this, 8));
        col.addView(bizAddonBox, UiHelper.marginBottom(this, 8));
        col.addView(momoInput, UiHelper.marginBottom(this, 10));
        col.addView(feedbackTv, UiHelper.marginBottom(this, 10));
        col.addView(verifyManualBtn, UiHelper.marginBottom(this, 10));
        col.addView(submitBtn, UiHelper.marginBottom(this, 18));

        verifyManualBtn.setOnClickListener(v -> {
            if (pendingPaymentSlug == null) return;
            verifyManualBtn.setEnabled(false);
            UiHelper.showFeedback(this, feedbackTv, "Checking Mobile Money confirmation...", false);
            int pkgIdx = selectedPkgIdxHolder[0];
            final Models.ListingPackage selPkg = eligiblePkgs.get(pkgIdx);
            final String pId = selPkg.id;
            final boolean wantsBoost = boostBannerCb.isChecked();
            final int boostDays = Math.max(1, settings.boostBannerDurationDays);
            long bPrice = Models.resolveBoostPrice(settings, pId);
            long fPrice = selPkg.featuredPriceUgx > 0 ? selPkg.featuredPriceUgx : 10000L;
            long baseFee = settings.freePostingEnabled ? 0L : selPkg.feeUgx;
            long boostExtra = wantsBoost ? bPrice : 0L;
            long featExtra = (!settings.freePostingEnabled && isBizAccount && featAddonCb.isChecked()) ? fPrice : 0L;
            final long fee = baseFee + boostExtra + featExtra;
            final boolean isFeat = "featured".equalsIgnoreCase(pId) || (isBizAccount && featAddonCb.isChecked());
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
                    String verifiedRef = Models.nonEmpty(st.referenceCode, pendingPaymentRef);
                    try {
                        Models.Advertisement newAd = FirebaseRestClient.publishVerifiedListing(
                                currentUser, titleTxt, descTxt, priceVal, pType, cond,
                                cat, subCat, dist, sPhone, imgsSnapshot, pId, fee, dur, mPhone, false, isFeat,
                                wantsBoost, boostDays, pendingPaymentSlug, verifiedRef, pendingPaymentCid
                        );
                        mainHandler.post(() -> {
                            pendingPaymentSlug = null;
                            pendingPaymentRef = "";
                            pendingPaymentCid = "";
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
            int pkgIdx = selectedPkgIdxHolder[0];
            final Models.ListingPackage selPkg = eligiblePkgs.get(pkgIdx);
            final String pId = selPkg.id;
            final boolean wantsBoost = boostBannerCb.isChecked();
            final int boostDays = Math.max(1, settings.boostBannerDurationDays);
            long bPrice = Models.resolveBoostPrice(settings, pId);
            long fPrice = selPkg.featuredPriceUgx > 0 ? selPkg.featuredPriceUgx : 10000L;
            long baseFee = settings.freePostingEnabled ? 0L : selPkg.feeUgx;
            long boostExtra = wantsBoost ? bPrice : 0L;
            long featExtra = (!settings.freePostingEnabled && isBizAccount && featAddonCb.isChecked()) ? fPrice : 0L;
            final long fee = baseFee + boostExtra + featExtra;
            final boolean isFeat = "featured".equalsIgnoreCase(pId) || (isBizAccount && featAddonCb.isChecked());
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
                                cat, subCat, dist, sPhone, imgsSnapshot, pId, 0L, dur, sPhone, true, isFeat,
                                wantsBoost, boostDays, null, null, null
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
                    JjumaPayClient.CreateResult created = JjumaPayClient.createSession(
                            fee, pId, "posting", name, mPhone, email, "Kumpi Market Ad: " + titleTxt, liveToken
                    );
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
                            created.transactionId, name, mPhone, email, fee, totalToPay, liveToken
                    );
                    if (!payRes.success) {
                        mainHandler.post(() -> {
                            submitBtn.setEnabled(true);
                            UiHelper.showFeedback(MainActivity.this, feedbackTv, payRes.error, true);
                        });
                        return;
                    }

                    boolean verified = payRes.verified;
                    pendingPaymentSlug = created.transactionId;
                    pendingPaymentRef = Models.nonEmpty(payRes.referenceCode, created.reference);
                    pendingPaymentCid = payRes.clientRequestId;
                    if (!verified) {
                        mainHandler.post(() -> {
                            verifyManualBtn.setVisibility(View.VISIBLE);
                            UiHelper.showFeedback(MainActivity.this, feedbackTv,
                                    "Enter your Mobile Money PIN on your phone. Checking confirmation...", false);
                        });

                        for (int attempt = 0; attempt < 12; attempt++) {
                            Thread.sleep(3500L);
                            JjumaPayClient.StatusResult st = JjumaPayClient.checkPaymentStatus(pendingPaymentSlug, pendingPaymentRef, pendingPaymentCid);
                            if (!Models.nonEmpty(st.referenceCode, "").isEmpty()) {
                                pendingPaymentRef = st.referenceCode;
                            }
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
                                cat, subCat, dist, sPhone, imgsSnapshot, pId, fee, dur, mPhone, false, isFeat,
                                wantsBoost, boostDays, pendingPaymentSlug, pendingPaymentRef, pendingPaymentCid
                        );
                        mainHandler.post(() -> {
                            pendingPaymentSlug = null;
                            pendingPaymentRef = "";
                            pendingPaymentCid = "";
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
        draftBoostSelected = false;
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

        final int initCatPos = cPos;
        catSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            private boolean firstFire = true;
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                if (firstFire) {
                    firstFire = false;
                    return;
                }
                if (pos == initCatPos && categories.get(pos).id.equals(wantedCategoryFilter)) return;
                String cid = categories.get(pos).id;
                if (!cid.equals(wantedCategoryFilter)) {
                    wantedCategoryFilter = cid;
                    renderCurrentTab();
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });

        final int initDistPos = Math.max(0, distOpts.indexOf(wantedDistrictFilter));
        distSp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            private boolean firstFire = true;
            @Override public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                if (firstFire) {
                    firstFire = false;
                    return;
                }
                if (pos == initDistPos && distOpts.get(pos).equals(wantedDistrictFilter)) return;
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

    private void launchGoogleAuthCustomTab(String authUrl) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(authUrl));
        Bundle customTabExtras = new Bundle();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR2) {
            customTabExtras.putBinder("android.support.customtabs.extra.SESSION", null);
        }
        intent.putExtras(customTabExtras);
        intent.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", UiHelper.ORANGE);
        intent.putExtra("android.support.customtabs.extra.ENABLE_URLBAR_HIDING", true);
        intent.putExtra("android.support.customtabs.extra.SHOW_TITLE", true);
        // The completed sign-in browser must not remain behind Kumpi in Back history.
        intent.addFlags(Intent.FLAG_ACTIVITY_NO_HISTORY | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS);
        try {
            PackageManager pm = getPackageManager();
            String[] preferredBrowsers = new String[]{
                    "com.android.chrome",
                    "com.chrome.beta",
                    "com.chrome.dev",
                    "com.sec.android.app.sbrowser",
                    "com.microsoft.emmx"
            };
            for (String pkg : preferredBrowsers) {
                Intent svcIntent = new Intent("android.support.customtabs.action.CustomTabsService");
                svcIntent.setPackage(pkg);
                if (pm.resolveService(svcIntent, 0) != null) {
                    intent.setPackage(pkg);
                    break;
                }
            }
        } catch (Exception ignored) {
        }
        try {
            startActivity(intent);
        } catch (Exception e) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(authUrl)));
            } catch (Exception e2) {
                Toast.makeText(MainActivity.this, "No browser found for Google sign-in.", Toast.LENGTH_LONG).show();
            }
        }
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

        // Inline Device Location strip (no server button shown when signed out)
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
        col.addView(locBar, UiHelper.marginBottom(this, 12));

        // Google Sign-In / Register Button (Primary Path via Chrome Custom Tabs)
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
            String baseUrl = FirebaseRestClient.resolveApkGoogleAuthBaseUrl(MainActivity.this);
            String encodedDist = "Kampala%20Capital%20City";
            try {
                encodedDist = URLEncoder.encode(distParam, "UTF-8");
            } catch (Exception ignored) {}
            final String authUrl = baseUrl + "/?apk_google_auth=1&mode=" + modeParam + "&district=" + encodedDist;
            googleBtn.setEnabled(true);
            gLabel.setText(isAuthRegisterMode ? "Register with Google" : "Continue with Google");
            launchGoogleAuthCustomTab(authUrl);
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
            EditText emailInput = UiHelper.makeInput(this, "Registered Gmail Address (@gmail.com only) *");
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
                if (!FirebaseRestClient.isAllowedGmailEmail(ident)) {
                    UiHelper.showFeedback(this, errTv, FirebaseRestClient.GMAIL_ONLY_ERROR, true);
                    return;
                }
                if (pw.length() < 6) {
                    UiHelper.showFeedback(this, errTv, "Enter your registered @gmail.com address and password (min 6 chars).", true);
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
                            isDetectingLocation = false;
                            if (!Models.nonEmpty(prof.district, "").isEmpty()) {
                                userLocation = prof.district;
                                districtFilterSelection = userLocation;
                            }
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
                    ? "Business Account unlocks Standard, Featured, Agent + Business Pro, Business Golden & Diamond (usable for single items too)."
                    : "Regular Account includes Standard, Featured & Agent single-product packages.");
            typeNote.setTextColor(UiHelper.SLATE_600);
            typeNote.setTextSize(11.5f);
            col.addView(typeNote, UiHelper.marginBottom(this, 10));

            EditText fullNameInput = UiHelper.makeInput(this, "Full Name *");
            fullNameInput.setText(regFullName.isEmpty() ? prefillRegName : regFullName);

            EditText bizInput = UiHelper.makeInput(this, "Business / Shop Name (Optional for Business)");
            bizInput.setText(regBizName);

            EditText emailInput = UiHelper.makeInput(this, "Gmail Address (@gmail.com only) *");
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
                if (!FirebaseRestClient.isAllowedGmailEmail(em)) {
                    UiHelper.showFeedback(this, errTv, FirebaseRestClient.GMAIL_ONLY_ERROR, true);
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
                UiHelper.showFeedback(this, errTv, "Creating your account...", false);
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
                            isDetectingLocation = false;
                            if (!Models.nonEmpty(prof.district, "").isEmpty()) {
                                userLocation = prof.district;
                                districtFilterSelection = userLocation;
                            }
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
        hs.setText(Models.nonEmpty(currentUser.email, "") + "\nConfirm your quick details to activate your account.");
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
                : "Regular Account: Standard, Featured & Agent packages.");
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

            if (!FirebaseRestClient.isAllowedGmailEmail(currentUser.email)) {
                UiHelper.showFeedback(this, errTv, FirebaseRestClient.GMAIL_ONLY_ERROR, true);
                return;
            }
            if (fnm.isEmpty()) {
                UiHelper.showFeedback(this, errTv, "Please enter your Full Name.", true);
                return;
            }
            if (ph.replaceAll("\\D", "").length() < 9) {
                UiHelper.showFeedback(this, errTv, "Please enter a valid Uganda phone number.", true);
                return;
            }

            submitBtn.setEnabled(false);
            UiHelper.showFeedback(this, errTv, "Activating your account...", false);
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
            chip.setTextSize(12f);
            chip.setMinHeight(UiHelper.dp(this, 36));
            chip.setMinimumHeight(UiHelper.dp(this, 36));
            chip.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 6), UiHelper.dp(this, 12), UiHelper.dp(this, 6));
            chip.setTextColor(selected ? Color.WHITE : UiHelper.SLATE_900);
            chip.setBackground(selected
                    ? UiHelper.roundedBg(this, UiHelper.EMERALD, 6)
                    : UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_300, 6));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = UiHelper.dp(this, 6);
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
        card.setBackground(UiHelper.outlinedBg(this, Color.WHITE, UiHelper.SLATE_200, 10));
        card.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12), UiHelper.dp(this, 12));

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        ImageView thumb = new ImageView(this);
        thumb.setScaleType(ImageView.ScaleType.FIT_CENTER);
        thumb.setBackground(UiHelper.outlinedBg(this, UiHelper.SLATE_50, UiHelper.SLATE_200, 8));
        LinearLayout.LayoutParams thumbLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 88), UiHelper.dp(this, 66));
        thumbLp.rightMargin = UiHelper.dp(this, 10);
        thumb.setLayoutParams(thumbLp);
        ImageLoader.loadContain(ad.images.isEmpty() ? null : ad.images.get(0), thumb);
        topRow.addView(thumb);

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        if (Models.isLiveBoostedBanner(ad)) {
            LinearLayout.LayoutParams bbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            bbLp.bottomMargin = UiHelper.dp(this, 4);
            info.addView(UiHelper.badgeBoxTv(this, "BOOSTED BANNER", UiHelper.AMBER_BRIGHT, UiHelper.SLATE_950), bbLp);
        } else if (ad.isPromoted) {
            LinearLayout.LayoutParams fbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            fbLp.bottomMargin = UiHelper.dp(this, 4);
            UiHelper.PackageVisual pv = UiHelper.getPackageVisual(ad.packageId);
            String badgeName = (ad.packageId != null && !ad.packageId.isEmpty())
                    ? ad.packageId.replace('_', ' ').toUpperCase(Locale.US) : "FEATURED";
            info.addView(UiHelper.badgeBoxTv(this, badgeName, pv.badgeBg, pv.badgeFg), fbLp);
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

            if (ad.isBoosted) {
                TextView boostTv = new TextView(this);
                boostTv.setTextSize(11f);
                boostTv.setTypeface(null, Typeface.BOLD);
                boostTv.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 5), UiHelper.dp(this, 10), UiHelper.dp(this, 5));
                if (Models.isLiveBoostedBanner(ad)) {
                    int bDaysLeft = Models.computeDaysRemaining(ad.boostExpiresAt);
                    boostTv.setText("Banner LIVE (" + bDaysLeft + "d left) • Banner Views: " + ad.bannerViewCount + " • Clicks: " + ad.bannerClickCount);
                    boostTv.setTextColor(Color.parseColor("#92400E"));
                    boostTv.setBackground(UiHelper.roundedBg(this, UiHelper.AMBER_BG, 6));
                } else if (Models.isBoostExpired(ad)) {
                    boostTv.setText("Banner Boost Expired • Views: " + ad.bannerViewCount + " • Clicks: " + ad.bannerClickCount);
                    boostTv.setTextColor(UiHelper.SLATE_600);
                    boostTv.setBackground(UiHelper.roundedBg(this, UiHelper.SLATE_100, 6));
                } else {
                    boostTv.setText("Banner Boost Paused • Views: " + ad.bannerViewCount + " • Clicks: " + ad.bannerClickCount);
                    boostTv.setTextColor(UiHelper.AMBER);
                    boostTv.setBackground(UiHelper.roundedBg(this, UiHelper.AMBER_BG, 6));
                }
                LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                bLp.topMargin = UiHelper.dp(this, 6);
                card.addView(boostTv, bLp);
            }

            LinearLayout dashBtns = new LinearLayout(this);
            dashBtns.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams dbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            dbLp.topMargin = UiHelper.dp(this, 10);

            Button editBtn = UiHelper.smallPillButton(this, "Edit", UiHelper.SLATE_100, UiHelper.SLATE_900);
            editBtn.setOnClickListener(v -> MarketplaceDialogs.showEditListingDialog(this, ad));
            dashBtns.addView(editBtn);

            if (expired) {
                long packageRenewFee = Models.resolvePackageRenewalFee(settings, ad.packageId);
                Button renBtn = UiHelper.smallPillButton(this,
                        (settings.freeRenewalEnabled || packageRenewFee == 0L)
                                ? "Renew Free"
                                : ("Renew (" + Models.formatUgx(packageRenewFee) + ")"),
                        UiHelper.EMERALD, Color.WHITE);
                LinearLayout.LayoutParams rLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                rLp.leftMargin = UiHelper.dp(this, 8);
                renBtn.setLayoutParams(rLp);
                renBtn.setOnClickListener(v -> MarketplaceDialogs.showRenewalDialog(this, ad));
                dashBtns.addView(renBtn);
            } else if ("active".equals(ad.status)) {
                boolean isLiveB = Models.isLiveBoostedBanner(ad);
                Button boostBtn = UiHelper.smallPillButton(this,
                        isLiveB ? "Extend Boost" : "Boost",
                        UiHelper.AMBER_BRIGHT, UiHelper.SLATE_950);
                LinearLayout.LayoutParams bsLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                bsLp.leftMargin = UiHelper.dp(this, 8);
                boostBtn.setLayoutParams(bsLp);
                boostBtn.setOnClickListener(v -> MarketplaceDialogs.showBoostListingDialog(this, ad));
                dashBtns.addView(boostBtn);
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

    private View buildBoostedBannerCarousel(List<Models.Advertisement> activeAds) {
        final List<Models.Advertisement> liveBanners = new ArrayList<>();
        if (activeAds != null) {
            for (Models.Advertisement ad : activeAds) {
                if (Models.isLiveBoostedBanner(ad)) {
                    liveBanners.add(ad);
                }
            }
        }
        final int rotSecs = Math.max(3, settings != null ? settings.boostBannerRotationSeconds : 5);
        activeBannerIntervalMs = rotSecs * 1000L;

        if (liveBanners.isEmpty()) {
            activeBannerTicker = null;
            LinearLayout promo = new LinearLayout(this);
            promo.setOrientation(LinearLayout.VERTICAL);
            promo.setBackground(UiHelper.bannerPromoBg(this));
            promo.setPadding(UiHelper.dp(this, 12), UiHelper.dp(this, 9), UiHelper.dp(this, 12), UiHelper.dp(this, 9));

            LinearLayout tagRow = new LinearLayout(this);
            tagRow.setOrientation(LinearLayout.HORIZONTAL);
            tagRow.setGravity(Gravity.CENTER_VERTICAL);
            ImageView fl = new ImageView(this);
            fl.setImageBitmap(UiHelper.drawVectorIcon(this, "flame", Color.parseColor("#FEF3C7"), 12));
            LinearLayout.LayoutParams flLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 12), UiHelper.dp(this, 12));
            flLp.rightMargin = UiHelper.dp(this, 4);
            fl.setLayoutParams(flLp);
            tagRow.addView(fl);

            TextView tagTv = new TextView(this);
            tagTv.setText("FEATURED PROMOTIONAL SPACE");
            tagTv.setTextColor(Color.parseColor("#FEF3C7"));
            tagTv.setTextSize(9.5f);
            tagTv.setTypeface(null, Typeface.BOLD);
            tagRow.addView(tagTv);
            promo.addView(tagRow, UiHelper.marginBottom(this, 3));

            TextView titleTv = new TextView(this);
            titleTv.setText("Boost Your Product to Uganda's Homepage Banner");
            titleTv.setTextColor(Color.WHITE);
            titleTv.setTextSize(13.5f);
            titleTv.setTypeface(null, Typeface.BOLD);
            promo.addView(titleTv, UiHelper.marginBottom(this, 2));

            TextView subTv = new TextView(this);
            subTv.setText("Rotates every " + rotSecs + "s for more calls & WhatsApp orders.");
            subTv.setTextColor(Color.parseColor("#FEF3C7"));
            subTv.setTextSize(10.5f);
            promo.addView(subTv, UiHelper.marginBottom(this, 7));

            Button cta = UiHelper.smallPillButton(this, "Boost Your Ad Now \u2192", Color.WHITE, Color.parseColor("#C2410C"));
            cta.setOnClickListener(v -> {
                if (currentUser != null && !allListings.isEmpty()) {
                    boolean hasOwn = false;
                    for (Models.Advertisement a : allListings) {
                        if (a != null && currentUser.id.equals(a.sellerId) && "active".equals(a.status) && !Models.isExpiredAd(a)) {
                            hasOwn = true;
                            break;
                        }
                    }
                    if (hasOwn) {
                        dashboardSubTab = 0;
                        switchTab(4);
                        Toast.makeText(this, "Tap 'Boost' on any of your active ads below.", Toast.LENGTH_SHORT).show();
                        return;
                    }
                }
                draftBoostSelected = true;
                switchTab(2);
            });
            promo.addView(cta);
            return promo;
        }

        if (bannerIndex < 0 || bannerIndex >= liveBanners.size()) {
            bannerIndex = 0;
        }

        final LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(UiHelper.bannerDarkBg(this));
        card.setPadding(UiHelper.dp(this, 10), UiHelper.dp(this, 8), UiHelper.dp(this, 10), UiHelper.dp(this, 8));

        LinearLayout mainRow = new LinearLayout(this);
        mainRow.setOrientation(LinearLayout.HORIZONTAL);
        mainRow.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout leftCol = new LinearLayout(this);
        leftCol.setOrientation(LinearLayout.VERTICAL);
        leftCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        // Badges row
        LinearLayout topBadges = new LinearLayout(this);
        topBadges.setOrientation(LinearLayout.HORIZONTAL);
        topBadges.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout boostChip = new LinearLayout(this);
        boostChip.setOrientation(LinearLayout.HORIZONTAL);
        boostChip.setGravity(Gravity.CENTER_VERTICAL);
        boostChip.setBackground(UiHelper.roundedBg(this, UiHelper.AMBER_BRIGHT, 4));
        boostChip.setPadding(UiHelper.dp(this, 5), UiHelper.dp(this, 1), UiHelper.dp(this, 5), UiHelper.dp(this, 1));
        ImageView flIcon = new ImageView(this);
        flIcon.setImageBitmap(UiHelper.drawVectorIcon(this, "flame", UiHelper.SLATE_950, 10));
        LinearLayout.LayoutParams fiLp = new LinearLayout.LayoutParams(UiHelper.dp(this, 10), UiHelper.dp(this, 10));
        fiLp.rightMargin = UiHelper.dp(this, 3);
        flIcon.setLayoutParams(fiLp);
        boostChip.addView(flIcon);
        TextView boostChipTv = new TextView(this);
        boostChipTv.setText("BOOSTED");
        boostChipTv.setTextColor(UiHelper.SLATE_950);
        boostChipTv.setTextSize(9f);
        boostChipTv.setTypeface(null, Typeface.BOLD);
        boostChip.addView(boostChipTv);
        topBadges.addView(boostChip);

        final TextView catBadgeTv = UiHelper.badgeBoxTv(this, "Marketplace", Color.parseColor("#334155"), Color.parseColor("#FDE68A"));
        catBadgeTv.setTextSize(9f);
        LinearLayout.LayoutParams cbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cbLp.leftMargin = UiHelper.dp(this, 4);
        catBadgeTv.setLayoutParams(cbLp);
        catBadgeTv.setMaxLines(1);
        catBadgeTv.setEllipsize(TextUtils.TruncateAt.END);
        topBadges.addView(catBadgeTv);

        final TextView verifiedBadgeTv = UiHelper.badgeBoxTv(this, "VERIFIED", Color.parseColor("#065F46"), Color.parseColor("#A7F3D0"));
        verifiedBadgeTv.setTextSize(9f);
        LinearLayout.LayoutParams vbLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        vbLp.leftMargin = UiHelper.dp(this, 4);
        verifiedBadgeTv.setLayoutParams(vbLp);
        topBadges.addView(verifiedBadgeTv);
        leftCol.addView(topBadges, UiHelper.marginBottom(this, 4));

        final TextView titleTv = new TextView(this);
        titleTv.setTextColor(Color.WHITE);
        titleTv.setTextSize(13.5f);
        titleTv.setTypeface(null, Typeface.BOLD);
        titleTv.setMaxLines(1);
        titleTv.setEllipsize(TextUtils.TruncateAt.END);
        leftCol.addView(titleTv, UiHelper.marginBottom(this, 2));

        final TextView priceTv = new TextView(this);
        priceTv.setTextColor(UiHelper.AMBER_GOLD);
        priceTv.setTextSize(14f);
        priceTv.setTypeface(null, Typeface.BOLD);
        leftCol.addView(priceTv, UiHelper.marginBottom(this, 1));

        final TextView locTv = new TextView(this);
        locTv.setTextColor(Color.parseColor("#CBD5E1"));
        locTv.setTextSize(10.5f);
        locTv.setMaxLines(1);
        locTv.setEllipsize(TextUtils.TruncateAt.END);
        leftCol.addView(locTv, UiHelper.marginBottom(this, 6));

        Button viewBtn = UiHelper.smallPillButton(this, "View Product \u2192", UiHelper.AMBER_BRIGHT, UiHelper.SLATE_950);
        viewBtn.setMinHeight(UiHelper.dp(this, 28));
        viewBtn.setMinimumHeight(UiHelper.dp(this, 28));
        viewBtn.setPadding(UiHelper.dp(this, 9), UiHelper.dp(this, 3), UiHelper.dp(this, 9), UiHelper.dp(this, 3));
        leftCol.addView(viewBtn);

        LinearLayout.LayoutParams lcLp = (LinearLayout.LayoutParams) leftCol.getLayoutParams();
        lcLp.rightMargin = UiHelper.dp(this, 8);
        leftCol.setLayoutParams(lcLp);
        mainRow.addView(leftCol);

        final ImageView thumbIv = new ImageView(this);
        thumbIv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        thumbIv.setBackground(UiHelper.outlinedBg(this, UiHelper.SLATE_950, Color.parseColor("#334155"), 8));
        thumbIv.setPadding(UiHelper.dp(this, 2), UiHelper.dp(this, 2), UiHelper.dp(this, 2), UiHelper.dp(this, 2));
        thumbIv.setLayoutParams(new LinearLayout.LayoutParams(UiHelper.dp(this, 84), UiHelper.dp(this, 74)));
        mainRow.addView(thumbIv);

        card.addView(mainRow);

        final View[] dotViews = liveBanners.size() > 1 ? new View[liveBanners.size()] : null;
        final TextView counterTv = new TextView(this);

        final Runnable bindSlide = () -> {
            if (liveBanners.isEmpty()) return;
            if (bannerIndex < 0 || bannerIndex >= liveBanners.size()) bannerIndex = 0;
            final Models.Advertisement currentAd = liveBanners.get(bannerIndex);
            catBadgeTv.setText(Models.nonEmpty(currentAd.categoryName, "Marketplace"));
            verifiedBadgeTv.setVisibility(currentAd.sellerVerified ? View.VISIBLE : View.GONE);
            titleTv.setText(Models.nonEmpty(currentAd.title, "Boosted Deal"));
            if ("contact_for_price".equals(currentAd.priceType)) {
                priceTv.setText("Contact for Price");
            } else {
                priceTv.setText(Models.formatUgx(currentAd.price));
            }
            locTv.setText(Models.nonEmpty(currentAd.district, "Uganda")
                    + " • " + Models.nonEmpty(currentAd.sellerName, "Seller"));
            String imgUrl = (currentAd.images != null && !currentAd.images.isEmpty())
                    ? currentAd.images.get(0) : "";
            ImageLoader.loadContain(imgUrl, thumbIv);

            if (dotViews != null) {
                for (int i = 0; i < dotViews.length; i++) {
                    boolean active = (i == bannerIndex);
                    dotViews[i].setBackground(UiHelper.roundedBg(this,
                            active ? UiHelper.AMBER_GOLD : Color.parseColor("#475569"), 4));
                    LinearLayout.LayoutParams dlp = (LinearLayout.LayoutParams) dotViews[i].getLayoutParams();
                    dlp.width = UiHelper.dp(this, active ? 16 : 6);
                    dotViews[i].setLayoutParams(dlp);
                }
                counterTv.setText((bannerIndex + 1) + "/" + liveBanners.size());
            }

            View.OnClickListener openBannerAd = v -> {
                currentAd.bannerClickCount += 1L;
                FirebaseRestClient.incrementListingMetric(currentAd.id, "bannerClickCount", currentAd.bannerClickCount);
                MarketplaceDialogs.showListingDetail(this, currentAd);
            };
            card.setOnClickListener(openBannerAd);
            viewBtn.setOnClickListener(openBannerAd);

            if (isActivityResumed && activeTab == 0) {
                FirebaseRestClient.recordBannerImpressionOnce(currentAd);
            }
        };

        if (liveBanners.size() > 1) {
            LinearLayout ctrlRow = new LinearLayout(this);
            ctrlRow.setOrientation(LinearLayout.HORIZONTAL);
            ctrlRow.setGravity(Gravity.CENTER_VERTICAL);
            LinearLayout.LayoutParams crLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            crLp.topMargin = UiHelper.dp(this, 8);

            ImageView prevBtn = new ImageView(this);
            prevBtn.setImageBitmap(UiHelper.drawVectorIcon(this, "chevron_left", Color.WHITE, 16));
            prevBtn.setBackground(UiHelper.roundedBg(this, Color.parseColor("#334155"), 6));
            prevBtn.setPadding(UiHelper.dp(this, 6), UiHelper.dp(this, 4), UiHelper.dp(this, 6), UiHelper.dp(this, 4));
            prevBtn.setOnClickListener(v -> {
                bannerIndex = (bannerIndex - 1 + liveBanners.size()) % liveBanners.size();
                bindSlide.run();
                resumeBannerTimerIfNeeded();
            });
            ctrlRow.addView(prevBtn);

            LinearLayout dotsRow = new LinearLayout(this);
            dotsRow.setOrientation(LinearLayout.HORIZONTAL);
            dotsRow.setGravity(Gravity.CENTER);
            dotsRow.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            for (int i = 0; i < liveBanners.size(); i++) {
                final int targetIdx = i;
                View dot = new View(this);
                LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(UiHelper.dp(this, 6), UiHelper.dp(this, 6));
                dlp.leftMargin = UiHelper.dp(this, 3);
                dlp.rightMargin = UiHelper.dp(this, 3);
                dot.setLayoutParams(dlp);
                dot.setOnClickListener(v -> {
                    bannerIndex = targetIdx;
                    bindSlide.run();
                    resumeBannerTimerIfNeeded();
                });
                dotViews[i] = dot;
                dotsRow.addView(dot);
            }
            ctrlRow.addView(dotsRow);

            counterTv.setTextColor(Color.parseColor("#CBD5E1"));
            counterTv.setTextSize(10.5f);
            counterTv.setTypeface(null, Typeface.BOLD);
            counterTv.setPadding(0, 0, UiHelper.dp(this, 8), 0);
            ctrlRow.addView(counterTv);

            ImageView nextBtn = new ImageView(this);
            nextBtn.setImageBitmap(UiHelper.drawVectorIcon(this, "chevron_right", Color.WHITE, 16));
            nextBtn.setBackground(UiHelper.roundedBg(this, Color.parseColor("#334155"), 6));
            nextBtn.setPadding(UiHelper.dp(this, 6), UiHelper.dp(this, 4), UiHelper.dp(this, 6), UiHelper.dp(this, 4));
            nextBtn.setOnClickListener(v -> {
                bannerIndex = (bannerIndex + 1) % liveBanners.size();
                bindSlide.run();
                resumeBannerTimerIfNeeded();
            });
            ctrlRow.addView(nextBtn);

            card.addView(ctrlRow, crLp);

            activeBannerTicker = () -> {
                bannerIndex = (bannerIndex + 1) % liveBanners.size();
                bindSlide.run();
            };
            bindSlide.run();
            resumeBannerTimerIfNeeded();
        } else {
            activeBannerTicker = null;
            bindSlide.run();
        }

        return card;
    }

    public boolean toggleFavorite(Models.Advertisement ad) {
        boolean added = FirebaseRestClient.toggleFavorite(this, ad.id);
        favoriteIds = FirebaseRestClient.getFavoriteIds(this);
        long nextFav = Math.max(0L, ad.favoritesCount + (added ? 1L : -1L));
        ad.favoritesCount = nextFav;
        FirebaseRestClient.incrementListingMetric(ad.id, "favoritesCount", nextFav);
        Toast.makeText(this, added ? "Listing saved." : "Removed from saved items.", Toast.LENGTH_SHORT).show();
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
                        mainHandler.post(() -> {
                            Toast.makeText(MainActivity.this, "Listing deleted.", Toast.LENGTH_SHORT).show();
                            renderCurrentTab();
                        });
                    } catch (Exception ex) {
                        final String errMsg = ex.getMessage() != null && !ex.getMessage().isEmpty()
                                ? ex.getMessage()
                                : "Could not delete listing.";
                        mainHandler.post(() ->
                                Toast.makeText(MainActivity.this, errMsg, Toast.LENGTH_LONG).show()
                        );
                    }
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
