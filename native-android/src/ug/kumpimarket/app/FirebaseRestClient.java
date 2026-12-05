package ug.kumpimarket.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.util.Base64;
import android.util.Log;
import com.kumpimarketuganda.app.R;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public class FirebaseRestClient {
    private static final String TAG = "KumpiCloudflare";
    public static final String GMAIL_ONLY_ERROR = "Only @gmail.com email addresses are allowed.";

    public static boolean isAllowedGmailEmail(String email) {
        if (email == null) return false;
        String clean = email.trim().toLowerCase(Locale.US);
        if (clean.isEmpty() || clean.length() > 254) return false;
        return clean.matches("^[^\\s@]+@gmail\\.com$");
    }

    private static final String DEFAULT_ANDROID_API_KEY = "AIzaSyBJa7XKRfE7MwleW2KTFCdzSbWuQn11rFc";
    private static final String FALLBACK_WEB_API_KEY = "AIzaSyDSro2DcKDIKdWP0pjQySJtSqsn8nT9z0I";
    private static volatile String API_KEY = DEFAULT_ANDROID_API_KEY;
    private static volatile String MOBILE_SDK_APP_ID = "1:467310946718:android:f6a5153dafb3801172ce8f";
    private static volatile String ANDROID_PACKAGE_NAME = "com.kumpimarketuganda.app";
    private static volatile String ANDROID_CERT_SHA1 = "D342B0157AAC6F8555C687D39831C602CC3CD91D";
    private static volatile Context appContext = null;

    private static final String PREFS_NAME = "kumpi_firebase_auth";
    private static final String BUYER_PREFS = "kumpi_buyer_local";
    private static final String REG_USERS_PREFS = "kumpi_registered_users";
    private static final String CACHE_PREFS = "kumpi_listings_cache";
    private static final String SERVER_PREFS = "kumpi_server_config";

    private static volatile String adminUnlockToken = null;
    private static volatile long adminUnlockExpiresAtMs = 0L;

    public static boolean isAdminPanelUnlocked() {
        if (adminUnlockToken == null || adminUnlockToken.trim().isEmpty()) {
            return false;
        }
        if (adminUnlockExpiresAtMs > 0L && System.currentTimeMillis() >= adminUnlockExpiresAtMs - 5000L) {
            adminUnlockToken = null;
            adminUnlockExpiresAtMs = 0L;
            return false;
        }
        return true;
    }

    public static void clearAdminUnlockToken() {
        adminUnlockToken = null;
        adminUnlockExpiresAtMs = 0L;
    }

    private static void setAdminUnlockToken(String token, String expiresAtIso) {
        if (token == null || token.trim().isEmpty()) {
            clearAdminUnlockToken();
            return;
        }
        adminUnlockToken = token.trim();
        long expMs = Models.parseIsoMillis(expiresAtIso);
        adminUnlockExpiresAtMs = expMs > 0L ? expMs : (System.currentTimeMillis() + 12L * 60L * 60L * 1000L);
    }

    private static String getAdminUnlockTokenIfValid() {
        return isAdminPanelUnlocked() ? adminUnlockToken : null;
    }

    private static class ApiStatusException extends Exception {
        public final int status;
        public final String code;

        ApiStatusException(int status, String code, String message) {
            super(message);
            this.status = status;
            this.code = code != null ? code : "";
        }
    }

    private static final String PRIMARY_WEB_BASE = "https://www.kumpimarketuganda.com";
    private static final String ALT_WEB_BASE = "https://kumpimarketuganda.com";
    public static final String DEFAULT_ACCOUNT_WORKER_BASE = "https://kumpimarketaccountworker.saviorquest3.workers.dev";

    public static String getCustomWebBase(Context ctx) {
        Context c = ctx != null ? ctx : appContext;
        if (c == null) return "";
        String raw = c.getSharedPreferences(SERVER_PREFS, Context.MODE_PRIVATE).getString("custom_web_base", "");
        return raw != null ? raw.trim() : "";
    }

    public static void setCustomWebBase(Context ctx, String rawUrl) {
        Context c = ctx != null ? ctx : appContext;
        if (c == null) return;
        String clean = rawUrl == null ? "" : rawUrl.trim();
        while (clean.endsWith("/")) {
            clean = clean.substring(0, clean.length() - 1);
        }
        if (!clean.isEmpty() && !clean.startsWith("http://") && !clean.startsWith("https://")) {
            clean = "https://" + clean;
        }
        SharedPreferences.Editor ed = c.getSharedPreferences(SERVER_PREFS, Context.MODE_PRIVATE).edit();
        if (clean.isEmpty()) {
            ed.remove("custom_web_base");
        } else {
            ed.putString("custom_web_base", clean);
        }
        ed.apply();
    }

    public static String getAccountWorkerBase(Context ctx) {
        Context c = ctx != null ? ctx : appContext;
        if (c != null) {
            String raw = c.getSharedPreferences(SERVER_PREFS, Context.MODE_PRIVATE).getString("custom_account_worker_base", "");
            if (raw != null && !raw.trim().isEmpty()) {
                return raw.trim();
            }
        }
        return DEFAULT_ACCOUNT_WORKER_BASE;
    }

    public static void setCustomAccountWorkerBase(Context ctx, String rawUrl) {
        Context c = ctx != null ? ctx : appContext;
        if (c == null) return;
        String clean = rawUrl == null ? "" : rawUrl.trim();
        while (clean.endsWith("/")) {
            clean = clean.substring(0, clean.length() - 1);
        }
        if (!clean.isEmpty() && !clean.startsWith("http://") && !clean.startsWith("https://")) {
            clean = "https://" + clean;
        }
        SharedPreferences.Editor ed = c.getSharedPreferences(SERVER_PREFS, Context.MODE_PRIVATE).edit();
        if (clean.isEmpty()) {
            ed.remove("custom_account_worker_base");
        } else {
            ed.putString("custom_account_worker_base", clean);
        }
        ed.apply();
    }

    public static String getPrimaryWebBase(Context ctx) {
        String custom = getCustomWebBase(ctx);
        return custom.isEmpty() ? PRIMARY_WEB_BASE : custom;
    }

    public static String[] getWebBases(Context ctx) {
        String custom = getCustomWebBase(ctx);
        if (!custom.isEmpty()) {
            return new String[]{custom};
        }
        return new String[]{PRIMARY_WEB_BASE, ALT_WEB_BASE};
    }

    public static String formatNetworkError(Throwable e, String baseUrl) {
        String raw = (e != null && e.getMessage() != null) ? e.getMessage() : "Connection failed.";
        String low = raw.toLowerCase(Locale.US);
        if ((e instanceof java.net.UnknownHostException)
                || low.contains("unable to resolve host")
                || low.contains("no address associated with hostname")) {
            return "Unable to connect right now. Please check your internet connection and tap Retry.";
        }
        return raw;
    }

    @SuppressWarnings("deprecation")
    public static void initFirebaseConfig(Context ctx) {
        if (ctx == null) return;
        appContext = ctx.getApplicationContext();
        try {
            String pkg = ctx.getPackageName();
            if (pkg != null && !pkg.isEmpty()) {
                ANDROID_PACKAGE_NAME = pkg;
            }
            String k = ctx.getString(R.string.google_api_key);
            if (k != null && !k.isEmpty()) API_KEY = k;
            String a = ctx.getString(R.string.google_app_id);
            if (a != null && !a.isEmpty()) MOBILE_SDK_APP_ID = a;

            Signature[] sigs = null;
            PackageManager pm = ctx.getPackageManager();
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
                PackageInfo pi = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                if (pi != null && pi.signingInfo != null) {
                    sigs = pi.signingInfo.hasMultipleSigners()
                            ? pi.signingInfo.getApkContentsSigners()
                            : pi.signingInfo.getSigningCertificateHistory();
                }
            }
            if (sigs == null || sigs.length == 0) {
                PackageInfo pi = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
                if (pi != null) {
                    sigs = pi.signatures;
                }
            }
            if (sigs != null && sigs.length > 0 && sigs[0] != null) {
                MessageDigest md = MessageDigest.getInstance("SHA-1");
                byte[] digest = md.digest(sigs[0].toByteArray());
                StringBuilder hex = new StringBuilder();
                for (byte b : digest) {
                    hex.append(String.format(Locale.US, "%02X", b));
                }
                if (hex.length() == 40) {
                    ANDROID_CERT_SHA1 = hex.toString();
                }
            }
        } catch (Exception ignored) {
        }
    }

    public static class AccountCheckResult {
        public boolean exists = false;
        public String name = "";
        public String email = "";
    }

    public static class GoogleCallbackResult {
        public boolean cancelled = false;
        public boolean notRegistered = false;
        public boolean needsOnboarding = false;
        public String prefillName = "";
        public String prefillEmail = "";
        public Models.UserProfile user = null;
        public String error = "";
    }

    public static class AuthRequiredException extends Exception {
        public AuthRequiredException(String message) {
            super(message);
        }
    }

    private static class HttpResp {
        int code;
        String body;
        String contentType;
        boolean isHtml;
    }

    // ==================== AUTH & PERSISTENT SESSION ====================

    public static void saveAuthTokens(Context ctx, String uid, String email, String idToken, String refreshToken) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String prevUid = prefs.getString("uid", "");
        boolean uidChanged = uid != null && !uid.trim().isEmpty() && prevUid != null && !prevUid.trim().isEmpty() && !prevUid.trim().equals(uid.trim());
        SharedPreferences.Editor ed = prefs.edit();
        if (uidChanged) {
            ed.remove("idToken");
            ed.remove("refreshToken");
            ed.remove("tokenSavedAt");
        }
        if (uid != null && !uid.trim().isEmpty()) ed.putString("uid", uid.trim());
        if (email != null && !email.trim().isEmpty()) ed.putString("email", email.trim().toLowerCase(Locale.US));
        if (idToken != null && !idToken.trim().isEmpty()) {
            ed.putString("idToken", idToken.trim());
            ed.putLong("tokenSavedAt", System.currentTimeMillis());
        }
        if (refreshToken != null && !refreshToken.trim().isEmpty()) {
            ed.putString("refreshToken", refreshToken.trim());
        }
        ed.apply();
    }

    public static void savePersistedUser(Context ctx, Models.UserProfile user) {
        if (ctx == null) ctx = appContext;
        if (ctx == null || user == null || Models.nonEmpty(user.id, "").isEmpty()) return;
        try {
            JSONObject obj = userToJson(user);
            ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                    .putString("uid", user.id)
                    .putString("email", Models.nonEmpty(user.email, "").toLowerCase(Locale.US))
                    .putString("saved_user_json", obj.toString())
                    .apply();
            saveToLocalRegistry(ctx, user, null);
        } catch (Exception ignored) {
        }
    }

    public static String getSavedUid(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString("uid", null);
    }

    public static String getSavedIdToken(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString("idToken", null);
    }

    private static String extractJwtSub(String jwt) {
        if (jwt == null) return "";
        String clean = jwt.trim();
        if (clean.isEmpty()) return "";
        String[] parts = clean.split("\\.");
        if (parts.length != 3) return "";
        try {
            byte[] decoded = Base64.decode(parts[1], Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            JSONObject payload = new JSONObject(new String(decoded, StandardCharsets.UTF_8));
            String sub = safeOptString(payload, "sub", "");
            if (sub.isEmpty()) sub = safeOptString(payload, "user_id", "");
            return sub.trim();
        } catch (Exception e) {
            return "";
        }
    }

    private static boolean isJwtExpiredOrSoon(String jwt, long bufferSeconds) {
        if (jwt == null) return true;
        String clean = jwt.trim();
        if (clean.isEmpty()) return true;
        String[] parts = clean.split("\\.");
        if (parts.length != 3) return true;
        try {
            byte[] decoded = Base64.decode(parts[1], Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            JSONObject payload = new JSONObject(new String(decoded, StandardCharsets.UTF_8));
            long exp = payload.optLong("exp", 0L);
            if (exp <= 0L) return true;
            long nowSec = System.currentTimeMillis() / 1000L;
            return exp <= (nowSec + bufferSeconds);
        } catch (Exception e) {
            return true;
        }
    }

    public static boolean hasValidOrRefreshableAuth(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return false;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String uid = Models.nonEmpty(prefs.getString("uid", ""), "");
        if (uid.isEmpty()) return false;
        String idToken = Models.nonEmpty(prefs.getString("idToken", ""), "");
        String refreshToken = Models.nonEmpty(prefs.getString("refreshToken", ""), "");
        if (!refreshToken.isEmpty()) return true;
        return !idToken.isEmpty() && !isJwtExpiredOrSoon(idToken, 30L);
    }

    public static synchronized String forceRefreshIdToken(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String refreshToken = Models.nonEmpty(prefs.getString("refreshToken", ""), "");
        String uid = Models.nonEmpty(prefs.getString("uid", ""), "");
        String email = Models.nonEmpty(prefs.getString("email", ""), "");
        if (refreshToken.isEmpty()) {
            return null;
        }
        String[] keysToTry = API_KEY.equals(FALLBACK_WEB_API_KEY)
                ? new String[]{FALLBACK_WEB_API_KEY}
                : new String[]{API_KEY, FALLBACK_WEB_API_KEY};
        for (String key : keysToTry) {
            try {
                String form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refreshToken, "UTF-8");
                HttpResp hr = executeSingleHttp(
                        "POST",
                        "https://securetoken.googleapis.com/v1/token?key=" + key,
                        form,
                        "application/x-www-form-urlencoded",
                        null,
                        null,
                        8000,
                        10000
                );
                if (hr.code >= 200 && hr.code < 300 && !hr.isHtml && hr.body != null && !hr.body.isEmpty()) {
                    JSONObject json = parseJsonObjectSafe(hr.body, "Firebase token refresh");
                    String newIdToken = safeOptString(json, "id_token", "");
                    String newRefresh = safeOptString(json, "refresh_token", refreshToken);
                    String newUid = safeOptString(json, "user_id", uid);
                    if (!newIdToken.isEmpty()) {
                        saveAuthTokens(ctx, newUid, email, newIdToken, newRefresh);
                        if (FALLBACK_WEB_API_KEY.equals(key)) {
                            API_KEY = FALLBACK_WEB_API_KEY;
                        }
                        return newIdToken;
                    }
                } else if ((hr.code == 400 || hr.code == 403) && hr.body != null
                        && (hr.body.contains("TOKEN_EXPIRED")
                        || hr.body.contains("INVALID_REFRESH_TOKEN")
                        || hr.body.contains("USER_DISABLED")
                        || hr.body.contains("USER_NOT_FOUND"))) {
                    Log.w(TAG, "Firebase refresh token invalidated (" + hr.code + "): clearing stale session.");
                    prefs.edit().remove("idToken").remove("refreshToken").remove("tokenSavedAt").apply();
                    return null;
                } else {
                    Log.w(TAG, "Firebase token refresh HTTP " + hr.code);
                }
            } catch (Exception e) {
                Log.w(TAG, "Firebase token refresh error: " + e.getMessage());
            }
        }
        return null;
    }

    public static String ensureFreshIdToken(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String idToken = Models.nonEmpty(prefs.getString("idToken", ""), "");
        String refreshToken = Models.nonEmpty(prefs.getString("refreshToken", ""), "");
        long savedAt = prefs.getLong("tokenSavedAt", 0L);
        long nowMs = System.currentTimeMillis();
        boolean savedWindowValid = savedAt > 0L && nowMs >= savedAt - 60000L && (nowMs - savedAt) < 45L * 60L * 1000L;
        if (!idToken.isEmpty() && !isJwtExpiredOrSoon(idToken, 90L) && (savedWindowValid || refreshToken.isEmpty())) {
            return idToken;
        }
        String refreshed = forceRefreshIdToken(ctx);
        if (refreshed != null && !refreshed.isEmpty()) {
            return refreshed;
        }
        if (!idToken.isEmpty() && !isJwtExpiredOrSoon(idToken, 0L)) {
            return idToken;
        }
        return null;
    }

    public static void signOut(Context ctx) {
        clearAdminUnlockToken();
        ImageLoader.clearCache();
        if (ctx == null) ctx = appContext;
        if (ctx == null) return;
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply();
    }

    /**
     * Immediately restores the locally persisted signed-in user without waiting for network,
     * provided valid or refreshable Firebase tokens exist so ghost sessions are never restored.
     */
    public static Models.UserProfile restoreSavedSessionSync(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
        if (!hasValidOrRefreshableAuth(ctx)) {
            ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .remove("uid")
                    .remove("email")
                    .remove("idToken")
                    .remove("refreshToken")
                    .remove("tokenSavedAt")
                    .remove("saved_user_json")
                    .apply();
            return null;
        }
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String savedJson = prefs.getString("saved_user_json", null);
        if (savedJson != null && !savedJson.trim().isEmpty()) {
            try {
                Models.UserProfile parsed = userFromJson(new JSONObject(savedJson));
                if (parsed != null && !Models.nonEmpty(parsed.id, "").isEmpty()) {
                    return parsed;
                }
            } catch (Exception ignored) {
            }
        }

        String uid = prefs.getString("uid", null);
        String email = Models.nonEmpty(prefs.getString("email", ""), "");
        if (uid == null || uid.trim().isEmpty()) {
            return null;
        }
        if (!isAllowedGmailEmail(email)) {
            signOut(ctx);
            return null;
        }

        if (!email.isEmpty()) {
            JSONObject local = findLocalRegistryRecord(ctx, email);
            if (local != null) {
                Models.UserProfile prof = userFromJson(local);
                if (prof != null) {
                    if (Models.nonEmpty(prof.id, "").isEmpty()) prof.id = uid.trim();
                    savePersistedUser(ctx, prof);
                    return prof;
                }
            }
        }

        Models.UserProfile fallback = new Models.UserProfile();
        fallback.id = uid.trim();
        fallback.email = email.toLowerCase(Locale.US);
        fallback.name = email.contains("@") ? email.substring(0, email.indexOf('@')) : "Kumpi User";
        fallback.ownerFullName = fallback.name;
        boolean isAdm = Models.ADMIN_EMAIL.equalsIgnoreCase(fallback.email);
        fallback.role = isAdm ? "admin" : "seller";
        fallback.accountType = "regular";
        fallback.district = LocationHelper.loadSavedDistrict(ctx);
        fallback.region = Models.inferRegionFromDistrict(fallback.district);
        fallback.joinedDate = Models.formatTodayDate();
        fallback.onboardingCompleted = isAdm;
        fallback.accountStatus = isAdm ? "active" : "pending_onboarding";
        fallback.verificationStatus = isAdm ? "approved" : "unsubmitted";
        fallback.isVerified = isAdm;
        savePersistedUser(ctx, fallback);
        return fallback;
    }

    public static Models.UserProfile restoreSavedSession(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
        Models.UserProfile syncProfile = restoreSavedSessionSync(ctx);
        if (syncProfile == null) return null;

        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String uid = Models.nonEmpty(prefs.getString("uid", syncProfile.id), syncProfile.id);
        String email = Models.nonEmpty(prefs.getString("email", syncProfile.email), syncProfile.email);

        String activeToken = ensureFreshIdToken(ctx);
        if ((activeToken == null || activeToken.isEmpty()) && !hasValidOrRefreshableAuth(ctx)) {
            signOut(ctx);
            return null;
        }

        try {
            Models.UserProfile remote = fetchUserProfile(uid, activeToken);
            if (remote == null && !email.isEmpty()) {
                remote = fetchUserByEmail(email, activeToken);
            }
            if (remote != null) {
                if (Models.nonEmpty(remote.email, "").isEmpty() && !email.isEmpty()) remote.email = email;
                savePersistedUser(ctx, remote);
                return remote;
            }
        } catch (Exception ignored) {
        }

        return hasValidOrRefreshableAuth(ctx) ? syncProfile : null;
    }

    private static JSONObject userToJson(Models.UserProfile user) throws Exception {
        JSONObject obj = new JSONObject();
        obj.put("id", Models.nonEmpty(user.id, ""));
        String cleanEmail = Models.nonEmpty(user.email, "").toLowerCase(Locale.US);
        obj.put("email", cleanEmail);
        obj.put("name", Models.nonEmpty(user.name, "Kumpi User"));
        obj.put("ownerFullName", Models.nonEmpty(user.ownerFullName, Models.nonEmpty(user.name, "")));
        boolean isAdm = Models.ADMIN_EMAIL.equalsIgnoreCase(cleanEmail);
        String role = Models.nonEmpty(user.role, "seller");
        obj.put("role", isAdm ? "admin" : role);
        obj.put("accountType", "business".equalsIgnoreCase(user.accountType) ? "business" : "regular");
        obj.put("phone", Models.nonEmpty(user.phone, ""));
        obj.put("whatsapp", Models.nonEmpty(user.whatsapp, ""));
        String dist = Models.nonEmpty(user.district, "Kampala Capital City");
        obj.put("region", Models.nonEmpty(user.region, Models.inferRegionFromDistrict(dist)));
        obj.put("district", dist);
        obj.put("locationDetails", Models.nonEmpty(user.locationDetails, ""));
        obj.put("businessName", Models.nonEmpty(user.businessName, ""));
        obj.put("isVerified", isAdm || user.isVerified);
        obj.put("joinedDate", Models.nonEmpty(user.joinedDate, Models.formatTodayDate()));
        obj.put("avatarUrl", Models.nonEmpty(user.avatarUrl, ""));
        obj.put("nationalIdNumber", Models.nonEmpty(user.nationalIdNumber, ""));
        obj.put("nationalIdUrl", Models.nonEmpty(user.nationalIdUrl, ""));
        obj.put("allowDocumentUpdate", user.allowDocumentUpdate);
        obj.put("onboardingCompleted", isAdm || user.onboardingCompleted);
        obj.put("documentsSubmittedAt", Models.nonEmpty(user.documentsSubmittedAt, ""));
        obj.put("accountStatus", isAdm ? "active" : Models.nonEmpty(user.accountStatus, "active"));
        obj.put("suspensionReason", Models.nonEmpty(user.suspensionReason, ""));
        obj.put("verificationStatus", isAdm ? "approved" : Models.nonEmpty(user.verificationStatus, "unsubmitted"));
        obj.put("verificationNote", Models.nonEmpty(user.verificationNote, ""));
        obj.put("deletionRequestedAt", Models.nonEmpty(user.deletionRequestedAt, ""));
        obj.put("deletionReason", Models.nonEmpty(user.deletionReason, ""));
        JSONObject perms = new JSONObject();
        perms.put("canPostAds", user.canPostAds);
        perms.put("canMessage", user.canMessage);
        perms.put("canPostWanted", user.canPostWanted);
        obj.put("permissions", perms);
        return obj;
    }

    public static void saveToLocalRegistry(Context ctx, Models.UserProfile user, String ignoredUnused) {
        if (ctx == null) ctx = appContext;
        if (ctx == null || user == null) return;
        try {
            JSONObject obj = userToJson(user);
            SharedPreferences.Editor ed = ctx.getSharedPreferences(REG_USERS_PREFS, Context.MODE_PRIVATE).edit();
            String json = obj.toString();
            if (!Models.nonEmpty(user.email, "").isEmpty()) {
                ed.putString("email_" + user.email.trim().toLowerCase(Locale.US), json);
            }
            if (!Models.nonEmpty(user.id, "").isEmpty()) {
                ed.putString("uid_" + user.id.trim(), json);
            }
            ed.apply();
        } catch (Exception ignored) {
        }
    }

    private static JSONObject findLocalRegistryRecord(Context ctx, String identifier) {
        if (ctx == null || identifier == null) return null;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(REG_USERS_PREFS, Context.MODE_PRIVATE);
            String clean = identifier.trim();
            if (clean.contains("@")) {
                String raw = prefs.getString("email_" + clean.toLowerCase(Locale.US), null);
                if (raw != null) return new JSONObject(raw);
            } else {
                String raw = prefs.getString("uid_" + clean, null);
                if (raw != null) return new JSONObject(raw);
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    public static Models.UserProfile userFromJson(JSONObject obj) {
        if (obj == null) return null;
        Models.UserProfile u = new Models.UserProfile();
        u.id = safeOptString(obj, "id", "");
        u.email = safeOptString(obj, "email", "").toLowerCase(Locale.US);
        u.name = safeOptString(obj, "name", "Kumpi User");
        u.ownerFullName = safeOptStringMulti(obj, u.name, "ownerFullName", "owner_full_name");
        boolean isAdm = Models.ADMIN_EMAIL.equalsIgnoreCase(u.email);
        String role = safeOptString(obj, "role", "seller");
        u.role = isAdm ? "admin" : (role.isEmpty() ? "seller" : role);
        String acctType = safeOptStringMulti(obj, "regular", "accountType", "account_type");
        u.accountType = "business".equalsIgnoreCase(acctType) ? "business" : "regular";
        u.phone = safeOptString(obj, "phone", "");
        u.whatsapp = safeOptString(obj, "whatsapp", "");
        u.district = safeOptString(obj, "district", "Kampala Capital City");
        u.region = safeOptStringMulti(obj, Models.inferRegionFromDistrict(u.district), "region");
        u.locationDetails = safeOptStringMulti(obj, "", "locationDetails", "location_details");
        u.businessName = safeOptStringMulti(obj, "", "businessName", "business_name");
        u.isVerified = isAdm || safeOptBool(obj, false, "isVerified", "is_verified");
        u.joinedDate = safeOptStringMulti(obj, Models.formatTodayDate(), "joinedDate", "joined_date");
        u.avatarUrl = safeOptStringMulti(obj, "", "avatarUrl", "avatar_url");
        u.nationalIdNumber = safeOptStringMulti(obj, "", "nationalIdNumber", "national_id_number");
        u.nationalIdUrl = safeOptStringMulti(obj, "", "nationalIdUrl", "national_id_url");
        u.allowDocumentUpdate = safeOptBool(obj, false, "allowDocumentUpdate", "allow_document_update");
        boolean hasRequiredContact = !u.phone.isEmpty() && !u.district.isEmpty();
        u.onboardingCompleted = isAdm || safeOptBool(obj, hasRequiredContact, "onboardingCompleted", "onboarding_completed");
        u.documentsSubmittedAt = safeOptStringMulti(obj, "", "documentsSubmittedAt", "documents_submitted_at");
        u.accountStatus = isAdm ? "active" : safeOptStringMulti(obj, "active", "accountStatus", "account_status");
        u.suspensionReason = safeOptStringMulti(obj, "", "suspensionReason", "suspension_reason");
        u.verificationStatus = isAdm ? "approved" : safeOptStringMulti(obj, "unsubmitted", "verificationStatus", "verification_status");
        u.verificationNote = safeOptStringMulti(obj, "", "verificationNote", "verification_note");
        u.deletionRequestedAt = safeOptStringMulti(obj, "", "deletionRequestedAt", "deletion_requested_at");
        u.deletionReason = safeOptStringMulti(obj, "", "deletionReason", "deletion_reason");

        JSONObject perms = obj.optJSONObject("permissions");
        if (perms == null) {
            String ps = safeOptString(obj, "permissions_json", "");
            if (ps.startsWith("{")) {
                try { perms = new JSONObject(ps); } catch (Exception ignored) {}
            }
        }
        if (perms != null) {
            u.canPostAds = perms.optBoolean("canPostAds", true);
            u.canMessage = perms.optBoolean("canMessage", true);
            u.canPostWanted = perms.optBoolean("canPostWanted", true);
        } else {
            u.canPostAds = true;
            u.canMessage = true;
            u.canPostWanted = true;
        }
        return u;
    }

    public static AccountCheckResult checkAccountExists(Context ctx, String identifier) {
        AccountCheckResult res = new AccountCheckResult();
        if (identifier == null || identifier.trim().isEmpty()) return res;
        String clean = identifier.trim().toLowerCase(Locale.US);
        if (clean.equalsIgnoreCase(Models.ADMIN_EMAIL)) {
            res.exists = true;
            res.name = "Admin";
            res.email = Models.ADMIN_EMAIL;
            return res;
        }
        if (clean.contains("@")) {
            try {
                JSONObject payload = new JSONObject();
                payload.put("identifier", clean);
                payload.put("continueUri", getPrimaryWebBase(ctx) + "/");
                HttpResp hr = rawRequestWithTimeouts(
                        "POST",
                        "https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=" + API_KEY,
                        payload.toString(),
                        "application/json; charset=UTF-8",
                        null,
                        null,
                        3500,
                        4500
                );
                if (hr.code >= 200 && hr.code < 300 && !hr.isHtml && hr.body != null && !hr.body.isEmpty()) {
                    JSONObject json = parseJsonObjectSafe(hr.body, "Firebase auth lookup");
                    if (json.optBoolean("registered", false)) {
                        res.exists = true;
                        res.email = clean;
                        res.name = clean.substring(0, clean.indexOf('@'));
                        return res;
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return res;
    }

    public static Models.UserProfile signIn(Context ctx, String email, String password) throws Exception {
        return signIn(ctx, email, password, null);
    }

    public static Models.UserProfile signIn(Context ctx, String email, String password, String deviceDistrict) throws Exception {
        String cleanEmailInput = email != null ? email.trim().toLowerCase(Locale.US) : "";
        if (!cleanEmailInput.contains("@")) {
            throw new Exception("Sign in with your registered @gmail.com Address & Password, or tap Continue with Google.");
        }
        if (!isAllowedGmailEmail(cleanEmailInput)) {
            throw new Exception(GMAIL_ONLY_ERROR);
        }
        JSONObject req = new JSONObject();
        req.put("email", cleanEmailInput);
        req.put("password", password);
        req.put("returnSecureToken", true);

        HttpResp hr = jsonRequest(
                "POST",
                "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY,
                req.toString(),
                null,
                null
        );
        JSONObject json = parseJsonObjectSafe(hr.body, "Firebase Sign-In");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception(parseFirebaseError(json, "Sign-in failed. Check email and password."));
        }
        String uid = json.getString("localId");
        String idToken = json.getString("idToken");
        String refreshToken = safeOptString(json, "refreshToken", "");
        String cleanEmail = safeOptString(json, "email", cleanEmailInput).toLowerCase(Locale.US);
        if (!isAllowedGmailEmail(cleanEmail)) {
            signOut(ctx);
            throw new Exception(GMAIL_ONLY_ERROR);
        }
        saveAuthTokens(ctx, uid, cleanEmail, idToken, refreshToken);

        // Automatically recognize existing D1 profile without overwriting saved district/account fields
        Models.UserProfile profile = fetchUserProfile(uid, idToken);
        if (profile == null && !cleanEmail.isEmpty()) {
            profile = fetchUserByEmail(cleanEmail, idToken);
        }
        if (profile != null) {
            savePersistedUser(ctx, profile);
            return profile;
        }

        // Firebase Auth account exists without D1 onboarding record yet -> route to simple profile completion
        boolean isAdm = Models.ADMIN_EMAIL.equalsIgnoreCase(cleanEmail);
        Models.UserProfile pending = new Models.UserProfile();
        pending.id = uid;
        pending.email = cleanEmail;
        pending.name = cleanEmail.contains("@") ? cleanEmail.substring(0, email.indexOf('@')) : "Kumpi User";
        pending.ownerFullName = pending.name;
        pending.role = isAdm ? "admin" : "seller";
        pending.accountType = "regular";
        pending.district = (deviceDistrict != null && !deviceDistrict.trim().isEmpty()) ? deviceDistrict.trim() : "Kampala Capital City";
        pending.region = Models.inferRegionFromDistrict(pending.district);
        pending.joinedDate = Models.formatTodayDate();
        pending.onboardingCompleted = isAdm;
        pending.accountStatus = isAdm ? "active" : "pending_onboarding";
        pending.verificationStatus = isAdm ? "approved" : "unsubmitted";
        pending.isVerified = isAdm;
        savePersistedUser(ctx, pending);
        if (isAdm) {
            final Models.UserProfile admCopy = pending;
            new Thread(() -> {
                try { saveAdminBootstrapToD1(admCopy); } catch (Exception ignored) {}
            }).start();
        }
        return pending;
    }

    public static Models.UserProfile registerWithEmailAndProfile(
            Context ctx,
            String accountType,
            String businessName,
            String ownerFullName,
            String fullName,
            String email,
            String password,
            String phone,
            String whatsapp,
            String region,
            String district,
            String locationDetails,
            String avatarDataUri
    ) throws Exception {
        String cleanEmail = email != null ? email.trim().toLowerCase(Locale.US) : "";
        if (!isAllowedGmailEmail(cleanEmail)) {
            throw new Exception(GMAIL_ONLY_ERROR);
        }
        JSONObject req = new JSONObject();
        req.put("email", cleanEmail);
        req.put("password", password);
        req.put("returnSecureToken", true);

        HttpResp hr = jsonRequest(
                "POST",
                "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + API_KEY,
                req.toString(),
                null,
                null
        );
        JSONObject json = parseJsonObjectSafe(hr.body, "Firebase Registration");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception(parseFirebaseError(json, "Could not create account."));
        }
        String uid = json.getString("localId");
        String idToken = json.getString("idToken");
        String refreshToken = safeOptString(json, "refreshToken", "");
        saveAuthTokens(ctx, uid, cleanEmail, idToken, refreshToken);

        return submitOnboardingProfile(
                ctx,
                idToken,
                accountType,
                businessName,
                ownerFullName,
                fullName,
                cleanEmail,
                phone,
                whatsapp,
                region,
                district,
                locationDetails,
                avatarDataUri
        );
    }

    public static Models.UserProfile submitOnboardingProfile(
            Context ctx,
            String explicitIdToken,
            String accountType,
            String businessName,
            String ownerFullName,
            String fullName,
            String email,
            String phone,
            String whatsapp,
            String region,
            String district,
            String locationDetails,
            String avatarDataUri
    ) throws Exception {
        String token = (explicitIdToken != null && !explicitIdToken.isEmpty())
                ? explicitIdToken
                : ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Authentication session expired. Please sign in again.");
        }
        String resolvedEmail = Models.nonEmpty(
                email,
                ctx != null ? ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString("email", "") : ""
        ).trim().toLowerCase(Locale.US);
        if (!isAllowedGmailEmail(resolvedEmail)) {
            signOut(ctx);
            throw new Exception(GMAIL_ONLY_ERROR);
        }

        String uploadedAvatar = avatarDataUri;
        if (avatarDataUri != null && avatarDataUri.startsWith("data:")) {
            uploadedAvatar = uploadSingleIdentityImage(ctx, avatarDataUri, "avatar", token);
        }

        String normPhone = JjumaPayClient.normalizeUgandaPhone(phone);
        String normWa = (whatsapp == null || whatsapp.trim().isEmpty())
                ? normPhone
                : JjumaPayClient.normalizeUgandaPhone(whatsapp);
        boolean isBiz = "business".equalsIgnoreCase(accountType);
        String resolvedDistrict = Models.nonEmpty(district, "Kampala Capital City");
        String resolvedRegion = Models.nonEmpty(region, Models.inferRegionFromDistrict(resolvedDistrict));
        String resolvedName = (fullName != null && !fullName.trim().isEmpty())
                ? fullName.trim()
                : (ownerFullName != null ? ownerFullName.trim() : "Kumpi User");

        JSONObject body = new JSONObject();
        body.put("accountType", isBiz ? "business" : "regular");
        body.put("businessName", isBiz && businessName != null ? businessName.trim() : "");
        body.put("ownerFullName", isBiz && ownerFullName != null && !ownerFullName.trim().isEmpty() ? ownerFullName.trim() : resolvedName);
        body.put("name", resolvedName);
        body.put("email", email != null ? email.trim().toLowerCase(Locale.US) : "");
        body.put("phone", normPhone);
        body.put("whatsapp", normWa);
        body.put("region", resolvedRegion);
        body.put("district", resolvedDistrict);
        body.put("locationDetails", Models.nonEmpty(locationDetails, ""));
        if (uploadedAvatar != null && !uploadedAvatar.trim().isEmpty()) {
            body.put("avatarUrl", uploadedAvatar.trim());
        }

        JSONObject res = requestAccountWorkerJsonWithToken("POST", "?action=register-profile", body.toString(), token, 10000, 15000, true);
        JSONObject uObj = res.optJSONObject("user");
        if (uObj == null) {
            throw new Exception("Account profile could not be loaded yet. Please try again.");
        }
        Models.UserProfile saved = userFromJson(uObj);
        if (saved != null) {
            savePersistedUser(ctx, saved);
        }
        return saved;
    }

    public static Models.UserProfile submitSellerVerification(
            Context ctx,
            String nationalIdDataUri,
            String nationalIdNumber
    ) throws Exception {
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Authentication session expired. Please sign in again.");
        }
        String uploadedNationalId = nationalIdDataUri;
        if (nationalIdDataUri != null && nationalIdDataUri.startsWith("data:")) {
            uploadedNationalId = uploadSingleIdentityImage(ctx, nationalIdDataUri, "kyc", token);
        }
        JSONObject body = new JSONObject();
        body.put("nationalIdUrl", Models.nonEmpty(uploadedNationalId, ""));
        body.put("nationalIdNumber", Models.nonEmpty(nationalIdNumber, ""));

        JSONObject res = requestAccountWorkerJsonWithToken("POST", "?action=submit-verification", body.toString(), token, 10000, 15000, false);
        JSONObject uObj = res.optJSONObject("user");
        if (uObj == null) {
            throw new Exception("Verification status could not be loaded yet. Please try again.");
        }
        Models.UserProfile saved = userFromJson(uObj);
        if (saved != null) {
            savePersistedUser(ctx, saved);
        }
        return saved;
    }

    public static GoogleCallbackResult completeGoogleAuthCallback(Context ctx, Uri uri, String fallbackDistrict) {
        GoogleCallbackResult res = new GoogleCallbackResult();
        if (uri == null) {
            res.error = "Empty authentication callback.";
            return res;
        }
        if ("1".equals(uri.getQueryParameter("cancelled"))) {
            res.cancelled = true;
            return res;
        }
        if ("1".equals(uri.getQueryParameter("notRegistered"))) {
            res.notRegistered = true;
            String n = uri.getQueryParameter("name");
            String e = uri.getQueryParameter("email");
            if (e != null && !e.trim().isEmpty() && !isAllowedGmailEmail(e)) {
                signOut(ctx);
                res.notRegistered = false;
                res.error = GMAIL_ONLY_ERROR;
                return res;
            }
            res.prefillName = n != null ? n : "";
            res.prefillEmail = e != null ? e : "";
            res.error = "Please complete your account details below to continue.";
            return res;
        }

        String uid = uri.getQueryParameter("uid");
        String email = uri.getQueryParameter("email");
        if (uid == null || uid.isEmpty() || email == null || email.isEmpty()) {
            res.error = "Incomplete Google authentication response.";
            return res;
        }

        String cleanEmail = email.trim().toLowerCase(Locale.US);
        if (!isAllowedGmailEmail(cleanEmail)) {
            signOut(ctx);
            res.error = GMAIL_ONLY_ERROR;
            return res;
        }
        String name = uri.getQueryParameter("name");
        String ownerFullName = uri.getQueryParameter("ownerFullName");
        String accountType = uri.getQueryParameter("accountType");
        String role = uri.getQueryParameter("role");
        String region = uri.getQueryParameter("region");
        String district = uri.getQueryParameter("district");
        String phone = uri.getQueryParameter("phone");
        String whatsapp = uri.getQueryParameter("whatsapp");
        String businessName = uri.getQueryParameter("businessName");
        String verified = uri.getQueryParameter("verified");
        String onboardingParam = uri.getQueryParameter("onboardingCompleted");
        String accountStatus = uri.getQueryParameter("accountStatus");
        String verificationStatus = uri.getQueryParameter("verificationStatus");
        String hasNationalId = uri.getQueryParameter("hasNationalId");
        String avatar = uri.getQueryParameter("avatar");
        String idToken = uri.getQueryParameter("idToken");
        String refreshToken = uri.getQueryParameter("refreshToken");
        String cleanIdToken = idToken != null ? idToken.trim() : "";
        String cleanRefreshToken = refreshToken != null ? refreshToken.trim() : "";
        if (cleanIdToken.isEmpty() && cleanRefreshToken.isEmpty()) {
            res.error = "Google sign-in did not include a security token. Please tap Continue with Google again.";
            return res;
        }
        if (!cleanIdToken.isEmpty()) {
            String tokenSub = extractJwtSub(cleanIdToken);
            if (tokenSub.isEmpty() || !tokenSub.equals(uid.trim())) {
                res.error = "Google authentication token did not match the signed-in account. Please sign in again.";
                return res;
            }
        }

        saveAuthTokens(ctx, uid, cleanEmail, cleanIdToken, cleanRefreshToken);

        boolean isAdm = Models.ADMIN_EMAIL.equalsIgnoreCase(cleanEmail);
        Models.UserProfile u = new Models.UserProfile();
        u.id = uid;
        u.email = cleanEmail;
        u.name = (name != null && !name.trim().isEmpty())
                ? name.trim()
                : (cleanEmail.contains("@") ? cleanEmail.substring(0, cleanEmail.indexOf('@')) : "Google User");
        u.ownerFullName = Models.nonEmpty(ownerFullName, u.name);
        u.accountType = "business".equalsIgnoreCase(accountType) ? "business" : "regular";
        u.role = isAdm ? "admin" : ("buyer".equalsIgnoreCase(role) ? "buyer" : "seller");
        u.district = (district != null && !district.trim().isEmpty())
                ? district.trim()
                : (fallbackDistrict != null && !fallbackDistrict.trim().isEmpty() ? fallbackDistrict.trim() : "Kampala Capital City");
        u.region = Models.nonEmpty(region, Models.inferRegionFromDistrict(u.district));
        u.phone = Models.nonEmpty(phone, "");
        u.whatsapp = Models.nonEmpty(whatsapp, "");
        u.businessName = Models.nonEmpty(businessName, "");
        u.isVerified = isAdm || "1".equals(verified) || "true".equalsIgnoreCase(verified);
        u.onboardingCompleted = isAdm || "1".equals(onboardingParam) || "true".equalsIgnoreCase(onboardingParam);
        u.accountStatus = isAdm ? "active" : Models.nonEmpty(accountStatus, u.onboardingCompleted ? "active" : "pending_onboarding");
        u.verificationStatus = isAdm ? "approved" : Models.nonEmpty(verificationStatus, "unsubmitted");
        if ("1".equals(hasNationalId)) {
            u.nationalIdUrl = "kyc_submitted";
        }
        u.joinedDate = Models.formatTodayDate();
        u.avatarUrl = Models.nonEmpty(avatar, "");

        savePersistedUser(ctx, u);
        if (!u.isAdmin() && u.needsOnboarding()) {
            res.needsOnboarding = true;
        }
        res.user = u;
        return res;
    }

    public static String resolveApkGoogleAuthBaseUrl() {
        return getPrimaryWebBase(appContext);
    }

    public static String resolveApkGoogleAuthBaseUrl(Context ctx) {
        return getPrimaryWebBase(ctx != null ? ctx : appContext);
    }

    public static void sendPasswordReset(String email) throws Exception {
        String cleanEmail = email != null ? email.trim().toLowerCase(Locale.US) : "";
        if (!isAllowedGmailEmail(cleanEmail)) {
            throw new Exception(GMAIL_ONLY_ERROR);
        }
        JSONObject req = new JSONObject();
        req.put("requestType", "PASSWORD_RESET");
        req.put("email", cleanEmail);
        HttpResp hr = jsonRequest(
                "POST",
                "https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=" + API_KEY,
                req.toString(),
                null,
                null
        );
        JSONObject json = parseJsonObjectSafe(hr.body, "Password Reset");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception(parseFirebaseError(json, "Could not send password reset email."));
        }
    }

    public static Models.UserProfile fetchUserProfile(String uid, String idToken) {
        if (uid == null || uid.trim().isEmpty()) return null;
        try {
            String encId = URLEncoder.encode(uid.trim(), "UTF-8");
            String token = (idToken != null && !idToken.isEmpty()) ? idToken : ensureFreshIdToken(appContext);
            JSONObject res = requestAccountWorkerJsonWithToken("GET", "?action=user&id=" + encId, null, token, 4500, 6000, false);
            JSONObject u = res.optJSONObject("user");
            return u != null ? userFromJson(u) : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static Models.UserProfile fetchUserByEmail(String email, String idToken) {
        if (email == null || email.trim().isEmpty()) return null;
        try {
            String encEmail = URLEncoder.encode(email.trim().toLowerCase(Locale.US), "UTF-8");
            String token = (idToken != null && !idToken.isEmpty()) ? idToken : ensureFreshIdToken(appContext);
            JSONObject res = requestAccountWorkerJsonWithToken("GET", "?action=user&email=" + encEmail, null, token, 4500, 6000, false);
            JSONObject u = res.optJSONObject("user");
            return u != null ? userFromJson(u) : null;
        } catch (Exception e) {
            return null;
        }
    }

    public static Models.UserProfile updateUserProfile(Context ctx, Models.UserProfile user) throws Exception {
        if (user == null || Models.nonEmpty(user.id, "").isEmpty()) {
            throw new Exception("Please sign in before editing your profile.");
        }
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Session expired. Please sign in again.");
        }
        String avatarToSend = user.avatarUrl;
        if (avatarToSend != null && avatarToSend.startsWith("data:")) {
            avatarToSend = uploadSingleIdentityImage(ctx, avatarToSend, "avatar", token);
        }

        JSONObject body = new JSONObject();
        if (user.isAdmin()) {
            body.put("accountType", user.isBusinessAccount() ? "business" : "regular");
        }
        body.put("phone", Models.nonEmpty(user.phone, ""));
        body.put("whatsapp", Models.nonEmpty(user.whatsapp, ""));
        String dist = Models.nonEmpty(user.district, "Kampala Capital City");
        body.put("region", Models.nonEmpty(user.region, Models.inferRegionFromDistrict(dist)));
        body.put("district", dist);
        body.put("locationDetails", Models.nonEmpty(user.locationDetails, ""));
        body.put("name", Models.nonEmpty(user.name, "Kumpi User"));
        body.put("ownerFullName", Models.nonEmpty(user.ownerFullName, Models.nonEmpty(user.name, "")));
        if (user.isBusinessAccount()) {
            body.put("businessName", Models.nonEmpty(user.businessName, ""));
        } else {
            body.put("businessName", "");
        }
        if (avatarToSend != null && !avatarToSend.trim().isEmpty()) {
            body.put("avatarUrl", avatarToSend.trim());
        }

        JSONObject res = requestAccountWorkerJsonWithToken("POST", "?action=update-profile", body.toString(), token, 8000, 12000, true);
        JSONObject uObj = res.optJSONObject("user");
        Models.UserProfile updated = uObj != null ? userFromJson(uObj) : user;
        if (updated != null) {
            savePersistedUser(ctx, updated);
        }
        return updated;
    }

    private static void saveAdminBootstrapToD1(Models.UserProfile user) throws Exception {
        String token = ensureFreshIdToken(appContext);
        if (token == null || token.isEmpty()) return;
        JSONObject payload = new JSONObject();
        payload.put("type", "user");
        payload.put("data", userToJson(user));
        requestAccountWorkerJsonWithToken("POST", "?action=push-item", payload.toString(), token, 6000, 8000, false);
    }

    // ==================== PAYMENTS & ADMIN ACCOUNT MANAGEMENT (CLOUDFLARE D1) ====================

    public static List<Models.PaymentRecord> fetchMyPayments(Context ctx) {
        List<Models.PaymentRecord> out = new ArrayList<>();
        try {
            String token = ensureFreshIdToken(ctx);
            if (token == null || token.isEmpty()) return out;
            JSONObject res = requestD1JsonWithToken("GET", "?action=payments", null, token, 5000, 8000, false);
            JSONArray arr = res.optJSONArray("payments");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.optJSONObject(i);
                    if (o == null) continue;
                    Models.PaymentRecord p = new Models.PaymentRecord();
                    p.id = safeOptString(o, "id", "");
                    p.reference = safeOptString(o, "reference", "");
                    p.listingId = safeOptStringMulti(o, "", "listingId", "listing_id");
                    p.listingTitle = safeOptStringMulti(o, "Marketplace Listing", "listingTitle", "listing_title");
                    p.amountUgx = safeOptLong(o, 0L, "amountUgx", "amount_ugx");
                    p.currency = safeOptString(o, "currency", "UGX");
                    p.provider = safeOptString(o, "provider", "jjuma_pay");
                    p.accountOrPhone = safeOptStringMulti(o, "", "accountOrPhone", "account_or_phone");
                    p.status = safeOptString(o, "status", "successful");
                    p.packageId = safeOptStringMulti(o, "standard", "packageId", "package_id");
                    p.packageName = safeOptStringMulti(o, "Standard Ad", "packageName", "package_name");
                    p.createdAt = safeOptStringMulti(o, "", "createdAt", "created_at");
                    p.receiptNumber = safeOptStringMulti(o, "", "receiptNumber", "receipt_number");
                    if (!p.id.isEmpty()) out.add(p);
                }
            }
        } catch (Exception ignored) {
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
        return out;
    }

    public static List<Models.UserProfile> fetchAllUsersForAdmin(Context ctx) throws Exception {
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Admin sign-in session required.");
        }
        JSONObject res = requestAccountWorkerJsonWithToken("GET", "?action=users", null, token, 6000, 10000, false);
        JSONArray arr = res.optJSONArray("users");
        List<Models.UserProfile> out = new ArrayList<>();
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                Models.UserProfile u = userFromJson(o);
                if (u != null && !u.id.isEmpty()) out.add(u);
            }
        }
        return out;
    }

    public static Models.UserProfile adminUpdateUser(Context ctx, String userId, JSONObject patch) throws Exception {
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Admin sign-in session required.");
        }
        JSONObject body = new JSONObject(patch != null ? patch.toString() : "{}");
        body.put("userId", userId);
        JSONObject res = requestAccountWorkerJsonWithToken("POST", "?action=admin-update-user", body.toString(), token, 8000, 12000, false);
        JSONObject uObj = res.optJSONObject("user");
        Models.UserProfile updated = uObj != null ? userFromJson(uObj) : null;
        if (updated != null && patch != null && (patch.has("isVerified") || patch.has("verificationStatus") || patch.has("accountStatus"))) {
            try {
                JSONObject syncBody = new JSONObject();
                syncBody.put("sellerId", userId);
                syncBody.put("isVerified", updated.isVerified);
                syncBody.put("accountStatus", Models.nonEmpty(updated.accountStatus, "active"));
                requestD1JsonWithToken("POST", "?action=sync-seller-badge", syncBody.toString(), token, 5000, 7000, false);
            } catch (Exception ignored) {
            }
        }
        return updated;
    }

    // ==================== PRIVACY, DATA EXPORT & ACCOUNT DELETION ====================

    public static List<Models.PrivacyRequest> fetchPrivacyRequests(Context ctx, boolean all) {
        List<Models.PrivacyRequest> out = new ArrayList<>();
        try {
            String token = ensureFreshIdToken(ctx);
            if (token == null || token.isEmpty()) return out;
            String q = all ? "?action=privacy-requests&all=1" : "?action=privacy-requests";
            JSONObject res = requestAccountWorkerJsonWithToken("GET", q, null, token, 5000, 8000, false);
            JSONArray arr = res.optJSONArray("privacyRequests");
            if (arr == null) arr = res.optJSONArray("requests");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    Models.PrivacyRequest pr = privacyRequestFromJson(arr.optJSONObject(i));
                    if (pr != null) out.add(pr);
                }
            }
        } catch (Exception ignored) {
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
        return out;
    }

    private static Models.PrivacyRequest privacyRequestFromJson(JSONObject o) {
        if (o == null) return null;
        Models.PrivacyRequest pr = new Models.PrivacyRequest();
        pr.id = safeOptString(o, "id", "");
        if (pr.id.isEmpty()) return null;
        pr.userId = safeOptStringMulti(o, "", "userId", "user_id");
        pr.email = safeOptString(o, "email", "");
        pr.name = safeOptString(o, "name", "");
        pr.phone = safeOptString(o, "phone", "");
        pr.type = safeOptString(o, "type", "complaint");
        pr.subject = safeOptString(o, "subject", "");
        pr.message = safeOptString(o, "message", "");
        pr.status = safeOptString(o, "status", "pending");
        pr.adminNote = safeOptStringMulti(o, "", "adminNote", "admin_note", "adminNotes");
        pr.createdAt = safeOptStringMulti(o, "", "createdAt", "created_at");
        pr.updatedAt = safeOptStringMulti(o, "", "updatedAt", "updated_at");
        return pr;
    }

    public static String exportMyDataJson(Context ctx) throws Exception {
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Sign in required before exporting your account data.");
        }
        JSONObject res = requestAccountWorkerJsonWithToken("GET", "?action=export-my-data", null, token, 8000, 15000, false);
        try {
            JSONObject pubRes = requestD1JsonWithToken("GET", "?action=payments", null, token, 5000, 7000, false);
            JSONArray paymentsArr = pubRes.optJSONArray("payments");
            if (paymentsArr != null) {
                JSONObject dataObj = res.optJSONObject("data");
                if (dataObj == null) {
                    dataObj = new JSONObject();
                    res.put("data", dataObj);
                }
                dataObj.put("payments", paymentsArr);
            }
        } catch (Exception ignored) {
        }
        return res.toString(2);
    }

    public static Models.UserProfile requestAccountDeletion(Context ctx, String reason) throws Exception {
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Sign in required before requesting account deletion.");
        }
        JSONObject body = new JSONObject();
        body.put("reason", Models.nonEmpty(reason, "User requested account & personal data deletion"));
        JSONObject res = requestAccountWorkerJsonWithToken("POST", "?action=request-account-deletion", body.toString(), token, 8000, 12000, false);
        JSONObject uObj = res.optJSONObject("user");
        Models.UserProfile updated = uObj != null ? userFromJson(uObj) : null;
        if (updated != null) {
            savePersistedUser(ctx, updated);
        }
        return updated;
    }

    public static Models.PrivacyRequest submitPrivacyComplaint(
            Context ctx,
            String type,
            String name,
            String email,
            String subject,
            String message
    ) throws Exception {
        String token = ensureFreshIdToken(ctx);
        JSONObject body = new JSONObject();
        body.put("type", Models.nonEmpty(type, "complaint"));
        body.put("name", Models.nonEmpty(name, "Member"));
        body.put("email", Models.nonEmpty(email, ""));
        body.put("subject", Models.nonEmpty(subject, "Privacy / Support Inquiry"));
        body.put("message", Models.nonEmpty(message, ""));
        JSONObject res = requestAccountWorkerJsonWithToken("POST", "?action=privacy-complaint", body.toString(), token, 8000, 12000, false);
        JSONObject prObj = res.optJSONObject("privacyRequest");
        if (prObj == null) prObj = res.optJSONObject("request");
        return privacyRequestFromJson(prObj);
    }

    public static Models.PrivacyRequest adminUpdatePrivacyRequest(
            Context ctx,
            String id,
            String status,
            String adminNote
    ) throws Exception {
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new Exception("Admin sign-in session required.");
        }
        JSONObject body = new JSONObject();
        body.put("id", id);
        body.put("status", status);
        if (adminNote != null) body.put("adminNote", adminNote.trim());
        JSONObject res = requestAccountWorkerJsonWithToken("POST", "?action=admin-update-privacy-request", body.toString(), token, 8000, 12000, false);
        JSONObject prObj = res.optJSONObject("privacyRequest");
        if (prObj == null) prObj = res.optJSONObject("request");
        return privacyRequestFromJson(prObj);
    }

    // ==================== ADMIN PANEL PASSCODE SECURITY ====================

    private static JSONObject requestAdminPasscodeJson(
            Context ctx,
            String method,
            String pathAndQuery,
            String jsonBody
    ) throws Exception {
        String token = ensureFreshIdToken(ctx);
        if (token == null || token.isEmpty()) {
            throw new AuthRequiredException("Admin sign-in session required.");
        }
        String passcodeToken = getAdminUnlockTokenIfValid();
        try {
            return requestWorkerD1JsonWithToken(
                    new String[]{getAccountWorkerBase(ctx)},
                    method,
                    pathAndQuery,
                    jsonBody,
                    token,
                    passcodeToken,
                    7000,
                    12000,
                    false
            );
        } catch (AuthRequiredException authErr) {
            throw authErr;
        } catch (ApiStatusException apiErr) {
            String msg = apiErr.getMessage() != null ? apiErr.getMessage().toLowerCase(Locale.US) : "";
            boolean isPasscodeOrLimitError =
                    apiErr.status == 429
                            || apiErr.status == 400
                            || "INVALID_PASSCODE".equals(apiErr.code)
                            || "PASSCODE_REQUIRED".equals(apiErr.code)
                            || "RATE_LIMITED".equals(apiErr.code);
            if (isPasscodeOrLimitError) {
                throw apiErr;
            }
            boolean isRouteUnsupported =
                    apiErr.status == 404
                            || (apiErr.status == 403 && (msg.contains("not permitted") || msg.contains("only serves")));
            if (!isRouteUnsupported) {
                throw apiErr;
            }
        } catch (Exception ignored) {
            // Fall back to main worker / Pages /api/d1 when account worker cannot be reached or lacks route
        }
        return requestWorkerD1JsonWithToken(
                getWebBases(ctx),
                method,
                pathAndQuery,
                jsonBody,
                token,
                passcodeToken,
                7000,
                12000,
                false
        );
    }

    private static Models.AdminPasscodeInfo parseAdminPasscodeJson(JSONObject o) {
        Models.AdminPasscodeInfo info = new Models.AdminPasscodeInfo();
        if (o == null) return info;
        info.id = safeOptString(o, "id", "");
        info.label = safeOptString(o, "label", "Admin Passcode");
        info.isActive = o.optBoolean("isActive", true);
        info.createdAt = safeOptStringMulti(o, "", "createdAt", "created_at");
        info.updatedAt = safeOptStringMulti(o, "", "updatedAt", "updated_at");
        info.lastUsedAt = safeOptStringMulti(o, "", "lastUsedAt", "last_used_at");
        info.createdBy = safeOptStringMulti(o, "", "createdBy", "created_by");
        return info;
    }

    public static Models.AdminPasscodeStatus fetchAdminPasscodeStatus(Context ctx) throws Exception {
        JSONObject res = requestAdminPasscodeJson(ctx, "GET", "?action=admin-passcode-status", null);
        Models.AdminPasscodeStatus st = new Models.AdminPasscodeStatus();
        st.hasPasscode = res.optBoolean("hasPasscode", true);
        st.passcodeCount = res.optInt("passcodeCount", 0);
        st.activeCount = res.optInt("activeCount", st.passcodeCount);
        st.envPasscodeConfigured = res.optBoolean("envPasscodeConfigured", false);
        st.unlocked = res.optBoolean("unlocked", false);
        if (!st.unlocked && adminUnlockToken != null) {
            clearAdminUnlockToken();
        }
        return st;
    }

    public static void verifyAdminPasscode(Context ctx, String passcode) throws Exception {
        JSONObject body = new JSONObject();
        body.put("passcode", passcode == null ? "" : passcode.trim());
        JSONObject res = requestAdminPasscodeJson(ctx, "POST", "?action=admin-passcode-verify", body.toString());
        String unlockToken = safeOptString(res, "unlockToken", "");
        if (unlockToken.isEmpty()) {
            throw new Exception(safeOptString(res, "error", "Could not verify admin passcode."));
        }
        setAdminUnlockToken(unlockToken, safeOptString(res, "expiresAt", ""));
    }

    public static List<Models.AdminPasscodeInfo> fetchAdminPasscodes(Context ctx) throws Exception {
        JSONObject res = requestAdminPasscodeJson(ctx, "GET", "?action=admin-passcodes", null);
        JSONArray arr = res.optJSONArray("passcodes");
        List<Models.AdminPasscodeInfo> out = new ArrayList<>();
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                Models.AdminPasscodeInfo item = parseAdminPasscodeJson(o);
                if (!item.id.isEmpty()) out.add(item);
            }
        }
        return out;
    }

    public static Models.AdminPasscodeInfo createAdminPasscode(Context ctx, String label, String passcode) throws Exception {
        JSONObject body = new JSONObject();
        body.put("label", label == null ? "" : label.trim());
        body.put("passcode", passcode == null ? "" : passcode.trim());
        JSONObject res = requestAdminPasscodeJson(ctx, "POST", "?action=admin-passcode-create", body.toString());
        String unlockToken = safeOptString(res, "unlockToken", "");
        if (!unlockToken.isEmpty()) {
            setAdminUnlockToken(unlockToken, safeOptString(res, "expiresAt", ""));
        }
        return parseAdminPasscodeJson(res.optJSONObject("passcode"));
    }

    public static Models.AdminPasscodeInfo toggleAdminPasscode(Context ctx, String id, boolean isActive) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", id);
        body.put("isActive", isActive);
        JSONObject res = requestAdminPasscodeJson(ctx, "POST", "?action=admin-passcode-toggle", body.toString());
        return parseAdminPasscodeJson(res.optJSONObject("passcode"));
    }

    public static void deleteAdminPasscode(Context ctx, String id) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", id);
        requestAdminPasscodeJson(ctx, "POST", "?action=admin-passcode-delete", body.toString());
    }

    // ==================== SETTINGS & CATEGORIES (CLOUDFLARE D1) ====================

    public static Models.PlatformSettings loadCachedSettings(Context ctx) {
        if (ctx == null) ctx = appContext;
        Models.PlatformSettings ps = new Models.PlatformSettings();
        if (ctx == null) return ps;
        try {
            String cached = ctx.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                    .getString("d1_settings_json", null);
            if (cached != null && !cached.isEmpty()) {
                applySettingsJson(ps, new JSONObject(cached));
            }
        } catch (Exception ignored) {
        }
        return ps;
    }

    public static Models.PlatformSettings fetchPlatformSettings() {
        Models.PlatformSettings ps = new Models.PlatformSettings();
        try {
            JSONObject res = requestD1Json("GET", "?action=settings", null, 5000, 7000);
            JSONObject s = res.optJSONObject("settings");
            if (s != null) {
                applySettingsJson(ps, s);
                if (appContext != null) {
                    appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .edit().putString("d1_settings_json", s.toString()).apply();
                }
                return ps;
            }
        } catch (Exception ignored) {
        }
        if (appContext != null) {
            try {
                String cached = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                        .getString("d1_settings_json", null);
                if (cached != null && !cached.isEmpty()) {
                    applySettingsJson(ps, new JSONObject(cached));
                }
            } catch (Exception ignored) {
            }
        }
        return ps;
    }

    private static void applySettingsJson(Models.PlatformSettings ps, JSONObject s) {
        if (ps == null || s == null) return;
        String site = safeOptStringMulti(s, "", "siteName", "site_name");
        if (!site.isEmpty()) ps.siteName = site;
        ps.standardListingFeeUgx = safeOptLong(s, ps.standardListingFeeUgx, "standardListingFeeUgx", "standard_listing_fee_ugx");
        ps.renewalFeeUgx = safeOptLong(s, ps.renewalFeeUgx, "renewalFeeUgx", "renewal_fee_ugx");
        ps.standardDurationDays = (int) safeOptLong(s, ps.standardDurationDays, "standardDurationDays", "standard_duration_days");
        ps.freePostingEnabled = safeOptBool(s, ps.freePostingEnabled, "freePostingEnabled", "free_posting_enabled");
        ps.freeRenewalEnabled = safeOptBool(s, ps.freeRenewalEnabled, "freeRenewalEnabled", "free_renewal_enabled");
        ps.freeRenewalLimitPerUser = Math.max(1, (int) safeOptLong(s, ps.freeRenewalLimitPerUser, "freeRenewalLimitPerUser", "free_renewal_limit_per_user"));
        ps.freeRenewalPromoId = safeOptStringMulti(s, ps.freeRenewalPromoId, "freeRenewalPromoId", "free_renewal_promo_id");
        ps.freeRenewalCampaignClaims = (int) safeOptLong(s, ps.freeRenewalCampaignClaims, "freeRenewalCampaignClaims", "free_renewal_campaign_claims");
        ps.freeBoostEnabled = safeOptBool(s, ps.freeBoostEnabled, "freeBoostEnabled", "free_boost_enabled");
        ps.boostPriceUgx = Math.max(0L, safeOptLong(s, ps.boostPriceUgx, "boostPriceUgx", "boost_price_ugx"));
        ps.boostBannerDurationDays = Math.max(1, (int) safeOptLong(s, ps.boostBannerDurationDays, "boostBannerDurationDays", "boost_banner_duration_days"));
        ps.boostBannerRotationSeconds = Math.max(3, (int) safeOptLong(s, ps.boostBannerRotationSeconds, "boostBannerRotationSeconds", "boost_banner_rotation_seconds"));
        ps.autoApprovePaidListings = safeOptBool(s, ps.autoApprovePaidListings, "autoApprovePaidListings", "auto_approve_paid_listings");
        ps.sandboxMode = safeOptBool(s, ps.sandboxMode, "sandboxMode", "sandbox_mode");
        String notice = safeOptStringMulti(s, "", "heroNotice", "hero_notice");
        if (!notice.isEmpty()) ps.heroNotice = notice;
        JSONObject pkgs = s.optJSONObject("packages");
        if (pkgs == null) {
            String pkgsStr = safeOptString(s, "packages_json", "");
            if (!pkgsStr.isEmpty() && pkgsStr.startsWith("{")) {
                try { pkgs = new JSONObject(pkgsStr); } catch (Exception ignored) {}
            }
        }
        java.util.Map<String, Models.ListingPackage> merged = Models.buildDefaultPackages();
        if (pkgs != null) {
            java.util.Iterator<String> keys = pkgs.keys();
            while (keys.hasNext()) {
                String rawKey = keys.next();
                if ("urgent".equals(rawKey) || "boosted".equals(rawKey)) continue;
                String key = "business".equals(rawKey) ? "business_pro" : rawKey;
                JSONObject rawVal = pkgs.optJSONObject(rawKey);
                if (rawVal == null) continue;
                Models.ListingPackage base = merged.containsKey(key) ? merged.get(key) : new Models.ListingPackage();
                Models.ListingPackage p = new Models.ListingPackage();
                p.id = key;
                p.name = safeOptString(rawVal, "name", Models.nonEmpty(base.name, key));
                p.tagline = safeOptString(rawVal, "tagline", Models.nonEmpty(base.tagline, ""));
                p.feeUgx = safeOptLong(rawVal, base.feeUgx > 0 ? base.feeUgx : 5000L, "feeUgx", "fee_ugx");
                p.renewalFeeUgx = safeOptLong(rawVal, base.renewalFeeUgx > 0 ? base.renewalFeeUgx : 2000L, "renewalFeeUgx", "renewal_fee_ugx");
                p.durationDays = (int) safeOptLong(rawVal, base.durationDays > 0 ? base.durationDays : 30, "durationDays", "duration_days");
                p.listingQuantity = Math.max(1, (int) safeOptLong(rawVal, base.listingQuantity > 0 ? base.listingQuantity : 1, "listingQuantity", "listing_quantity"));
                boolean isBizDef = "business_pro".equals(key) || "business_golden".equals(key) || "diamond".equals(key);
                p.allowedAccountTypes = safeOptStringMulti(rawVal, isBizDef ? "business" : Models.nonEmpty(base.allowedAccountTypes, "all"),
                        "allowedAccountTypes", "allowed_account_types");
                p.isActive = safeOptBool(rawVal, base.isActive, "isActive", "is_active");
                p.isRenewal = safeOptBool(rawVal, base.isRenewal || "renew".equals(key), "isRenewal", "is_renewal");
                p.badge = safeOptString(rawVal, "badge", Models.nonEmpty(base.badge, p.name));
                p.boostPriceUgx = safeOptLong(rawVal, base.boostPriceUgx > 0 ? base.boostPriceUgx : 5000L, "boostPriceUgx", "boost_price_ugx");
                p.featuredPriceUgx = safeOptLong(rawVal, base.featuredPriceUgx > 0 ? base.featuredPriceUgx : 10000L, "featuredPriceUgx", "featured_price_ugx");
                List<String> parsedFeat = safeOptStringArray(rawVal, "features");
                p.features = !parsedFeat.isEmpty() ? parsedFeat : new ArrayList<>(base.features);
                merged.put(key, p);
            }
        }
        if (merged.containsKey("standard")) {
            ps.standardListingFeeUgx = merged.get("standard").feeUgx;
        }
        if (merged.containsKey("renew")) {
            ps.renewalFeeUgx = merged.get("renew").feeUgx > 0 ? merged.get("renew").feeUgx : merged.get("renew").renewalFeeUgx;
        }
        if (merged.containsKey("featured")) {
            ps.featuredListingFeeUgx = merged.get("featured").feeUgx;
        }
        if (merged.containsKey("boosted")) {
            ps.boostedListingFeeUgx = merged.get("boosted").feeUgx;
        }
        if (merged.containsKey("agent")) {
            ps.agentListingFeeUgx = merged.get("agent").feeUgx;
        }
        if (merged.containsKey("business_pro")) {
            ps.businessListingFeeUgx = merged.get("business_pro").feeUgx;
        }
        if (merged.containsKey("business_golden")) {
            ps.businessGoldenFeeUgx = merged.get("business_golden").feeUgx;
        }
        if (merged.containsKey("diamond")) {
            ps.diamondListingFeeUgx = merged.get("diamond").feeUgx;
        }
        ps.packages = merged;
    }

    public static void savePlatformSettings(Models.PlatformSettings ps) throws Exception {
        if (ps.packages == null || ps.packages.isEmpty()) {
            ps.packages = Models.buildDefaultPackages();
        }
        if (ps.packages.containsKey("standard")) {
            ps.packages.get("standard").feeUgx = ps.standardListingFeeUgx;
        }
        if (ps.packages.containsKey("renew")) {
            ps.packages.get("renew").feeUgx = ps.renewalFeeUgx;
            ps.packages.get("renew").renewalFeeUgx = ps.renewalFeeUgx;
        }
        if (ps.packages.containsKey("featured")) {
            ps.packages.get("featured").feeUgx = ps.featuredListingFeeUgx;
        }

        JSONObject pkgs = new JSONObject();
        for (Models.ListingPackage p : ps.packages.values()) {
            if (p == null || Models.nonEmpty(p.id, "").isEmpty()) continue;
            pkgs.put(p.id, pkgToJson(p));
        }

        JSONObject s = new JSONObject();
        s.put("siteName", Models.nonEmpty(ps.siteName, "Kumpi Market Uganda"));
        s.put("site_name", Models.nonEmpty(ps.siteName, "Kumpi Market Uganda"));
        s.put("standardListingFeeUgx", ps.standardListingFeeUgx);
        s.put("standard_listing_fee_ugx", ps.standardListingFeeUgx);
        s.put("renewalFeeUgx", ps.renewalFeeUgx);
        s.put("renewal_fee_ugx", ps.renewalFeeUgx);
        s.put("featuredListingFeeUgx", ps.featuredListingFeeUgx);
        s.put("featured_listing_fee_ugx", ps.featuredListingFeeUgx);
        s.put("boostedListingFeeUgx", ps.boostedListingFeeUgx);
        s.put("agentListingFeeUgx", ps.agentListingFeeUgx);
        s.put("businessListingFeeUgx", ps.businessListingFeeUgx);
        s.put("businessGoldenFeeUgx", ps.businessGoldenFeeUgx);
        s.put("diamondListingFeeUgx", ps.diamondListingFeeUgx);
        s.put("standardDurationDays", ps.standardDurationDays);
        s.put("standard_duration_days", ps.standardDurationDays);
        s.put("freePostingEnabled", ps.freePostingEnabled);
        s.put("free_posting_enabled", ps.freePostingEnabled);
        s.put("freeRenewalEnabled", ps.freeRenewalEnabled);
        s.put("free_renewal_enabled", ps.freeRenewalEnabled);
        s.put("freeRenewalLimitPerUser", Math.max(1, ps.freeRenewalLimitPerUser));
        s.put("free_renewal_limit_per_user", Math.max(1, ps.freeRenewalLimitPerUser));
        s.put("freeRenewalPromoId", Models.nonEmpty(ps.freeRenewalPromoId, "promo_1"));
        s.put("free_renewal_promo_id", Models.nonEmpty(ps.freeRenewalPromoId, "promo_1"));
        s.put("freeRenewalCampaignClaims", ps.freeRenewalCampaignClaims);
        s.put("freeBoostEnabled", ps.freeBoostEnabled);
        s.put("free_boost_enabled", ps.freeBoostEnabled);
        s.put("boostPriceUgx", Math.max(0L, ps.boostPriceUgx));
        s.put("boost_price_ugx", Math.max(0L, ps.boostPriceUgx));
        s.put("boostBannerDurationDays", Math.max(1, ps.boostBannerDurationDays));
        s.put("boost_banner_duration_days", Math.max(1, ps.boostBannerDurationDays));
        s.put("boostBannerRotationSeconds", Math.max(3, ps.boostBannerRotationSeconds));
        s.put("boost_banner_rotation_seconds", Math.max(3, ps.boostBannerRotationSeconds));
        s.put("autoApprovePaidListings", ps.autoApprovePaidListings);
        s.put("sandboxMode", ps.sandboxMode);
        s.put("heroNotice", Models.nonEmpty(ps.heroNotice, ""));
        s.put("hero_notice", Models.nonEmpty(ps.heroNotice, ""));
        s.put("packages", pkgs);
        s.put("packages_json", pkgs.toString());
        s.put("updatedAt", Models.formatIsoNow());

        JSONObject body = new JSONObject();
        body.put("type", "settings");
        body.put("data", s);

        requestD1Json("POST", "?action=push-item", body.toString(), 7000, 10000);
        if (appContext != null) {
            appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                    .edit().putString("d1_settings_json", s.toString()).apply();
        }
    }

    private static JSONObject pkgToJson(Models.ListingPackage p) throws Exception {
        JSONObject f = new JSONObject();
        f.put("id", p.id);
        f.put("name", Models.nonEmpty(p.name, p.id));
        f.put("tagline", Models.nonEmpty(p.tagline, ""));
        f.put("feeUgx", p.feeUgx);
        f.put("fee_ugx", p.feeUgx);
        f.put("renewalFeeUgx", p.renewalFeeUgx > 0 ? p.renewalFeeUgx : 2000L);
        f.put("renewal_fee_ugx", p.renewalFeeUgx > 0 ? p.renewalFeeUgx : 2000L);
        f.put("durationDays", p.durationDays);
        f.put("duration_days", p.durationDays);
        f.put("listingQuantity", Math.max(1, p.listingQuantity));
        f.put("listing_quantity", Math.max(1, p.listingQuantity));
        f.put("allowedAccountTypes", Models.nonEmpty(p.allowedAccountTypes, "all"));
        f.put("allowed_account_types", Models.nonEmpty(p.allowedAccountTypes, "all"));
        f.put("isActive", p.isActive);
        f.put("is_active", p.isActive);
        f.put("isRenewal", p.isRenewal);
        f.put("is_renewal", p.isRenewal);
        f.put("badge", Models.nonEmpty(p.badge, p.name));
        f.put("boostPriceUgx", p.boostPriceUgx > 0 ? p.boostPriceUgx : 5000L);
        f.put("boost_price_ugx", p.boostPriceUgx > 0 ? p.boostPriceUgx : 5000L);
        f.put("featuredPriceUgx", p.featuredPriceUgx > 0 ? p.featuredPriceUgx : 10000L);
        f.put("featured_price_ugx", p.featuredPriceUgx > 0 ? p.featuredPriceUgx : 10000L);
        JSONArray featArr = new JSONArray();
        if (p.features != null) {
            for (String feat : p.features) featArr.put(feat);
        }
        f.put("features", featArr);
        return f;
    }

    public static List<Models.CategoryOption> loadCachedCategories(Context ctx) {
        if (ctx == null) ctx = appContext;
        Map<String, Models.CategoryOption> byId = new LinkedHashMap<>();
        for (Models.CategoryOption def : Models.DEFAULT_CATEGORIES) {
            byId.put(def.id, def);
        }
        if (ctx != null) {
            try {
                String cached = ctx.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                        .getString("d1_categories_json", null);
                if (cached != null && cached.startsWith("[")) {
                    JSONArray arr = new JSONArray(cached);
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject o = arr.optJSONObject(i);
                        if (o == null) continue;
                        String id = safeOptString(o, "id", "");
                        String name = safeOptString(o, "name", "");
                        if (id.isEmpty() || name.isEmpty() || "all".equals(id)) continue;
                        List<String> subs = safeOptStringArray(o, "subcategories", "subcategories_json");
                        if (subs.isEmpty() && byId.containsKey(id)) {
                            subs = byId.get(id).subcategories;
                        }
                        byId.put(id, new Models.CategoryOption(id, name, subs));
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return new ArrayList<>(byId.values());
    }

    public static List<Models.CategoryOption> fetchCategories() {
        Map<String, Models.CategoryOption> byId = new LinkedHashMap<>();
        for (Models.CategoryOption def : Models.DEFAULT_CATEGORIES) {
            byId.put(def.id, def);
        }
        try {
            JSONObject res = requestD1Json("GET", "?action=categories", null, 5000, 7000);
            JSONArray arr = res.optJSONArray("categories");
            if (arr != null && arr.length() > 0) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.optJSONObject(i);
                    if (o == null) continue;
                    String id = safeOptString(o, "id", "");
                    String name = safeOptString(o, "name", "");
                    if (id.isEmpty() || name.isEmpty() || "all".equals(id)) continue;
                    List<String> subs = safeOptStringArray(o, "subcategories", "subcategories_json");
                    if (subs.isEmpty() && byId.containsKey(id)) {
                        subs = byId.get(id).subcategories;
                    }
                    byId.put(id, new Models.CategoryOption(id, name, subs));
                }
                if (appContext != null) {
                    appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .edit().putString("d1_categories_json", arr.toString()).apply();
                }
                return new ArrayList<>(byId.values());
            }
        } catch (Exception ignored) {
        }
        return loadCachedCategories(appContext);
    }

    // ==================== LISTINGS CRUD (CLOUDFLARE D1 + R2) ====================

    private static JSONObject requestD1Json(String method, String pathAndQuery, String jsonBody) throws Exception {
        return requestD1Json(method, pathAndQuery, jsonBody, 7000, 12000);
    }

    private static JSONObject requestD1Json(String method, String pathAndQuery, String jsonBody, int connectMs, int readMs) throws Exception {
        String token = ensureFreshIdToken(appContext);
        return requestD1JsonWithToken(method, pathAndQuery, jsonBody, token, connectMs, readMs, false);
    }

    private static JSONObject requestD1JsonWithToken(
            String method,
            String pathAndQuery,
            String jsonBody,
            String bearerToken,
            int connectMs,
            int readMs,
            boolean returnOnConflictUser
    ) throws Exception {
        return requestWorkerD1JsonWithToken(
                getWebBases(appContext),
                method,
                pathAndQuery,
                jsonBody,
                bearerToken,
                connectMs,
                readMs,
                returnOnConflictUser
        );
    }

    private static JSONObject requestAccountWorkerJsonWithToken(
            String method,
            String pathAndQuery,
            String jsonBody,
            String bearerToken,
            int connectMs,
            int readMs,
            boolean returnOnConflictUser
    ) throws Exception {
        return requestWorkerD1JsonWithToken(
                new String[]{getAccountWorkerBase(appContext)},
                method,
                pathAndQuery,
                jsonBody,
                bearerToken,
                connectMs,
                readMs,
                returnOnConflictUser
        );
    }

    private static JSONObject requestWorkerD1JsonWithToken(
            String[] bases,
            String method,
            String pathAndQuery,
            String jsonBody,
            String bearerToken,
            int connectMs,
            int readMs,
            boolean returnOnConflictUser
    ) throws Exception {
        return requestWorkerD1JsonWithToken(
                bases,
                method,
                pathAndQuery,
                jsonBody,
                bearerToken,
                null,
                connectMs,
                readMs,
                returnOnConflictUser
        );
    }

    private static JSONObject requestWorkerD1JsonWithToken(
            String[] bases,
            String method,
            String pathAndQuery,
            String jsonBody,
            String bearerToken,
            String adminPasscodeToken,
            int connectMs,
            int readMs,
            boolean returnOnConflictUser
    ) throws Exception {
        Exception lastErr = null;
        String activeToken = bearerToken;
        boolean attemptedTokenRefresh = false;
        for (String base : bases) {
            try {
                boolean retryThisBase = true;
                while (retryThisBase) {
                    retryThisBase = false;
                    HttpResp hr = rawRequestWithTimeouts(
                            method,
                            base + "/api/d1" + pathAndQuery,
                            jsonBody,
                            "application/json; charset=UTF-8",
                            activeToken,
                            null,
                            adminPasscodeToken,
                            connectMs,
                            readMs
                    );
                    if (hr.isHtml) {
                        lastErr = new Exception("Marketplace connection returned an unexpected response (" + base + ").");
                        continue;
                    }
                    if (hr.body == null || hr.body.trim().isEmpty()) {
                        lastErr = new Exception("Empty response from marketplace data service (HTTP " + hr.code + ").");
                        continue;
                    }
                    JSONObject json = parseJsonObjectSafe(hr.body, "Cloudflare D1");
                    if (hr.code >= 200 && hr.code < 300) {
                        if (json.has("configured") && !json.optBoolean("configured", true)) {
                            lastErr = new Exception("Marketplace database service is temporarily unavailable.");
                            continue;
                        }
                        if (json.optBoolean("success", false)) {
                            return json;
                        }
                        lastErr = new Exception(safeOptString(json, "error", "Cloudflare D1 request failed."));
                    } else if (returnOnConflictUser && hr.code == 409 && json.optJSONObject("user") != null) {
                        return json;
                    } else if (hr.code == 401) {
                        if (!attemptedTokenRefresh) {
                            attemptedTokenRefresh = true;
                            String refreshed = forceRefreshIdToken(appContext);
                            if (refreshed != null && !refreshed.trim().isEmpty() && !refreshed.equals(activeToken)) {
                                activeToken = refreshed.trim();
                                retryThisBase = true;
                                continue;
                            }
                        }
                        String errMsg = safeOptString(json, "error", "Authentication required. Please sign in.");
                        throw new AuthRequiredException(errMsg);
                    } else {
                        if (json.has("configured") && !json.optBoolean("configured", true)) {
                            lastErr = new Exception("Marketplace database service is temporarily unavailable.");
                        } else {
                            String errMsg = safeOptString(json, "error", "Cloudflare D1 HTTP " + hr.code);
                            String errCode = safeOptString(json, "code", "");
                            if (hr.code == 400 || hr.code == 402 || hr.code == 403 || hr.code == 404 || hr.code == 409 || hr.code == 429) {
                                throw new ApiStatusException(hr.code, errCode, errMsg);
                            }
                            lastErr = new ApiStatusException(hr.code, errCode, errMsg);
                        }
                    }
                }
            } catch (AuthRequiredException authErr) {
                throw authErr;
            } catch (ApiStatusException apiErr) {
                throw apiErr;
            } catch (Exception e) {
                if (e instanceof java.net.UnknownHostException) {
                    lastErr = new Exception(formatNetworkError(e, base));
                } else {
                    lastErr = e;
                }
            }
        }
        throw (lastErr != null ? lastErr : new Exception("Unable to reach Cloudflare D1 backend."));
    }

    private static Models.Advertisement parsePlainListingJson(JSONObject src) {
        if (src == null) return null;
        JSONObject o = src;
        // Support rows returned directly from SQLite with raw_json string
        if (!o.has("title") && o.has("raw_json")) {
            String rawStr = safeOptString(o, "raw_json", "");
            if (rawStr.startsWith("{")) {
                try {
                    o = new JSONObject(rawStr);
                } catch (Exception ignored) {
                }
            }
        }
        Models.Advertisement ad = new Models.Advertisement();
        ad.id = safeOptString(o, "id", "");
        if (ad.id.isEmpty()) return null;
        ad.sellerId = safeOptStringMulti(o, "", "sellerId", "seller_id");
        ad.sellerName = safeOptStringMulti(o, "Verified Seller", "sellerName", "seller_name");
        ad.sellerPhone = safeOptStringMulti(o, "", "sellerPhone", "seller_phone");
        ad.sellerWhatsapp = safeOptStringMulti(o, "", "sellerWhatsapp", "seller_whatsapp");
        ad.sellerVerified = safeOptBool(o, false, "sellerVerified", "seller_verified");
        ad.categoryId = safeOptStringMulti(o, "", "categoryId", "category_id");
        ad.categoryName = safeOptStringMulti(o, "General", "categoryName", "category_name");
        ad.subcategory = safeOptString(o, "subcategory", "");
        ad.title = safeOptString(o, "title", "Untitled Listing");
        ad.description = safeOptString(o, "description", "");
        ad.price = safeOptLong(o, 0L, "price");
        ad.priceType = safeOptStringMulti(o, "negotiable", "priceType", "price_type");
        ad.condition = safeOptString(o, "condition", "used_good");
        ad.district = safeOptString(o, "district", "Kampala Capital City");
        ad.town = safeOptString(o, "town", "");
        ad.images = safeOptImages(o);
        ad.status = safeOptString(o, "status", "active");
        ad.packageId = safeOptStringMulti(o, "standard", "packageId", "package_id");
        ad.feePaidUgx = safeOptLong(o, 0L, "feePaidUgx", "fee_paid_ugx");
        ad.viewsCount = safeOptLong(o, 0L, "viewsCount", "views_count");
        ad.phoneClicksCount = safeOptLong(o, 0L, "phoneClicksCount", "phone_clicks_count");
        ad.whatsappClicksCount = safeOptLong(o, 0L, "whatsappClicksCount", "whatsapp_clicks_count");
        ad.favoritesCount = safeOptLong(o, 0L, "favoritesCount", "favorites_count");
        ad.createdAt = safeOptStringMulti(o, "", "createdAt", "created_at");
        ad.expiresAt = safeOptStringMulti(o, "", "expiresAt", "expires_at");
        ad.isPromoted = safeOptBool(o, false, "isPromoted", "is_promoted");
        ad.isFeatured = safeOptBool(o, "featured".equalsIgnoreCase(ad.packageId), "isFeatured", "is_featured");
        ad.isBoosted = safeOptBool(o, false, "isBoosted", "is_boosted");
        ad.boostedAt = safeOptStringMulti(o, "", "boostedAt", "boosted_at");
        ad.boostExpiresAt = safeOptStringMulti(o, "", "boostExpiresAt", "boost_expires_at");
        ad.boostDurationDays = (int) safeOptLong(o, 14L, "boostDurationDays", "boost_duration_days");
        ad.isBannerActive = safeOptBool(o, true, "isBannerActive", "is_banner_active");
        ad.bannerClickCount = safeOptLong(o, 0L, "bannerClickCount", "banner_click_count");
        ad.bannerViewCount = safeOptLong(o, 0L, "bannerViewCount", "banner_view_count");
        ad.freeRenewalCount = (int) safeOptLong(o, 0L, "freeRenewalCount", "free_renewal_count");
        ad.freeRenewalPromoId = safeOptStringMulti(o, "", "freeRenewalPromoId", "free_renewal_promo_id");
        ad.freeRenewalClaimedAt = safeOptStringMulti(o, "", "freeRenewalClaimedAt", "free_renewal_claimed_at");
        ad.inquiriesCount = safeOptLong(o, 0L, "inquiriesCount", "inquiries_count");
        ad.impressionsCount = safeOptLong(o, 0L, "impressionsCount", "impressions_count");
        ad.sharesCount = safeOptLong(o, 0L, "sharesCount", "shares_count");
        ad.rejectionReason = safeOptStringMulti(o, "", "rejectionReason", "rejection_reason");
        ad.paymentPhone = safeOptStringMulti(o, "", "paymentPhone", "payment_phone");
        ad.paymentProvider = safeOptStringMulti(o, "", "paymentProvider", "payment_provider");
        ad.isFreeListing = safeOptBool(o, false, "isFreeListing", "is_free_listing");
        return ad;
    }

    private static List<Models.Advertisement> sortValidAds(List<Models.Advertisement> input) {
        List<Models.Advertisement> valid = new ArrayList<>();
        for (Models.Advertisement ad : input) {
            if (ad == null) continue;
            if (!Models.isLegitimateListing(ad) || Models.isPastGracePeriod(ad)) {
                continue;
            }
            valid.add(ad);
        }
        Collections.sort(valid, new Comparator<Models.Advertisement>() {
            @Override
            public int compare(Models.Advertisement a, Models.Advertisement b) {
                boolean fa = a.isFeatured || "featured".equalsIgnoreCase(a.packageId);
                boolean fb = b.isFeatured || "featured".equalsIgnoreCase(b.packageId);
                if (fa != fb) {
                    return fa ? -1 : 1;
                }
                if (a.isPromoted != b.isPromoted) {
                    return a.isPromoted ? -1 : 1;
                }
                long ta = Models.parseIsoMillis(a.createdAt);
                long tb = Models.parseIsoMillis(b.createdAt);
                return Long.compare(tb, ta);
            }
        });
        return valid;
    }

    private static List<Models.Advertisement> parseAndSortPlainListings(JSONArray arr) {
        List<Models.Advertisement> list = new ArrayList<>();
        if (arr == null) return list;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            Models.Advertisement ad = parsePlainListingJson(o);
            if (ad != null) list.add(ad);
        }
        return sortValidAds(list);
    }

    public static List<Models.Advertisement> loadCachedListings(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return new ArrayList<>();
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE);
            String d1Raw = prefs.getString("d1_listings_json", null);
            if (d1Raw != null && !d1Raw.isEmpty()) {
                return parseAndSortPlainListings(new JSONArray(d1Raw));
            }
        } catch (Exception ignored) {
        }
        return new ArrayList<>();
    }

    private static void saveCachedListingsArray(Context ctx, JSONArray arr) {
        if (ctx == null) ctx = appContext;
        if (ctx == null || arr == null) return;
        try {
            JSONArray capped = new JSONArray();
            int approxLen = 2;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject d = arr.optJSONObject(i);
                if (d == null) continue;
                String s = d.toString();
                if (approxLen + s.length() > 1400000) break;
                capped.put(d);
                approxLen += s.length() + 1;
            }
            ctx.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                    .edit()
                    .putString("d1_listings_json", capped.toString())
                    .apply();
        } catch (Throwable ignored) {
        }
    }

    public static List<Models.Advertisement> fetchListingsAndCache(Context ctx) throws Exception {
        if (ctx == null) ctx = appContext;
        try {
            JSONObject res = requestD1Json("GET", "?action=listings", null);
            JSONArray arr = res.optJSONArray("listings");
            if (arr == null) arr = new JSONArray();
            saveCachedListingsArray(ctx, arr);
            return parseAndSortPlainListings(arr);
        } catch (Exception e) {
            List<Models.Advertisement> cached = loadCachedListings(ctx);
            if (!cached.isEmpty()) {
                Log.w(TAG, "D1 listings unavailable, using cached listings: " + e.getMessage());
                return cached;
            }
            throw e;
        }
    }

    public static List<Models.Advertisement> fetchListings() throws Exception {
        JSONObject res = requestD1Json("GET", "?action=listings", null);
        JSONArray arr = res.optJSONArray("listings");
        return parseAndSortPlainListings(arr);
    }

    public static String uploadSingleIdentityImage(Context ctx, String dataUri, String prefix, String explicitToken) throws Exception {
        if (dataUri == null || !dataUri.startsWith("data:image/")) {
            return dataUri;
        }
        Context targetCtx = ctx != null ? ctx : appContext;
        String token = (explicitToken != null && !explicitToken.isEmpty()) ? explicitToken : ensureFreshIdToken(targetCtx);
        if (token == null || token.isEmpty()) {
            throw new AuthRequiredException("Authentication required. Please sign in before uploading identity photos.");
        }
        String[] bases = new String[]{getAccountWorkerBase(targetCtx)};
        Exception lastErr = null;
        boolean refreshedToken = false;
        for (String base : bases) {
            try {
                JSONObject payload = new JSONObject();
                JSONArray arr = new JSONArray();
                arr.put(dataUri);
                payload.put("images", arr);
                payload.put("prefix", prefix != null ? prefix : "avatar");

                HttpResp hr = rawRequestWithTimeouts(
                        "POST",
                        base + "/api/uploads",
                        payload.toString(),
                        "application/json; charset=UTF-8",
                        token,
                        null,
                        10000,
                        18000
                );
                if (hr.code == 401 && !refreshedToken) {
                    refreshedToken = true;
                    String nextToken = forceRefreshIdToken(targetCtx);
                    if (nextToken != null && !nextToken.isEmpty()) {
                        token = nextToken;
                        hr = rawRequestWithTimeouts(
                                "POST",
                                base + "/api/uploads",
                                payload.toString(),
                                "application/json; charset=UTF-8",
                                token,
                                null,
                                10000,
                                18000
                        );
                    }
                }
                if (hr.isHtml) {
                    lastErr = new Exception("Upload endpoint returned HTML instead of JSON (" + base + ").");
                    continue;
                }
                JSONObject json = parseJsonObjectSafe(hr.body, "Image Upload");
                if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                    JSONArray urlsArr = json.optJSONArray("urls");
                    if (urlsArr != null && urlsArr.length() > 0) {
                        String url = Models.nonEmpty(urlsArr.optString(0, ""), "");
                        if (!url.isEmpty()) {
                            return url;
                        }
                    }
                } else {
                    String errMsg = safeOptString(json, "error", "Image upload failed (HTTP " + hr.code + ")");
                    if (hr.code == 401) {
                        throw new AuthRequiredException(errMsg);
                    }
                    if (hr.code == 400 || hr.code == 403) {
                        throw new Exception(errMsg);
                    }
                    lastErr = new Exception(errMsg);
                }
            } catch (AuthRequiredException authEx) {
                throw authEx;
            } catch (Exception e) {
                lastErr = (e instanceof java.net.UnknownHostException)
                        ? new Exception(formatNetworkError(e, base))
                        : e;
            }
        }
        throw lastErr != null ? lastErr : new Exception("Unable to upload image.");
    }

    public static List<String> uploadImagesToCloudflareR2(List<String> images, String prefix) throws Exception {
        return uploadImagesToCloudflareR2(appContext, images, prefix);
    }

    public static List<String> uploadImagesToCloudflareR2(Context ctx, List<String> images, String prefix) throws Exception {
        if (images == null || images.isEmpty()) return new ArrayList<>();
        boolean hasDataUri = false;
        for (String img : images) {
            if (img != null && img.startsWith("data:image/")) {
                hasDataUri = true;
                break;
            }
        }
        if (!hasDataUri) return new ArrayList<>(images);

        Context targetCtx = ctx != null ? ctx : appContext;
        String token = ensureFreshIdToken(targetCtx);
        if (token == null || token.trim().isEmpty()) {
            throw new AuthRequiredException("Authentication required. Please sign in with Google before uploading product photos.");
        }

        String[] bases = getWebBases(targetCtx);
        boolean refreshedUploadToken = false;
        Exception lastErr = null;
        for (String base : bases) {
            try {
                JSONObject payload = new JSONObject();
                JSONArray arr = new JSONArray();
                for (String img : images) {
                    if (img != null && !img.isEmpty()) arr.put(img);
                }
                payload.put("images", arr);
                payload.put("prefix", prefix != null ? prefix : "ad");

                HttpResp hr = rawRequestWithTimeouts(
                        "POST",
                        base + "/api/uploads",
                        payload.toString(),
                        "application/json; charset=UTF-8",
                        token,
                        null,
                        8000,
                        15000
                );
                if (hr.code == 401 && !refreshedUploadToken) {
                    refreshedUploadToken = true;
                    String nextToken = forceRefreshIdToken(targetCtx);
                    if (nextToken != null && !nextToken.trim().isEmpty()) {
                        token = nextToken.trim();
                        hr = rawRequestWithTimeouts(
                                "POST",
                                base + "/api/uploads",
                                payload.toString(),
                                "application/json; charset=UTF-8",
                                token,
                                null,
                                8000,
                                15000
                        );
                    }
                }
                if (hr.isHtml) {
                    lastErr = new Exception("Image upload endpoint returned HTML instead of JSON (" + base + ").");
                    continue;
                }
                JSONObject json = parseJsonObjectSafe(hr.body, "Cloudflare R2 Upload");
                if (hr.code >= 200 && hr.code < 300) {
                    String provider = safeOptString(json, "provider", "");
                    JSONArray urlsArr = json.optJSONArray("urls");
                    if (urlsArr != null && urlsArr.length() > 0) {
                        List<String> out = new ArrayList<>();
                        boolean anyDataUri = false;
                        for (int i = 0; i < urlsArr.length(); i++) {
                            String u = Models.nonEmpty(urlsArr.optString(i, ""), "");
                            if (!u.isEmpty()) {
                                if (u.startsWith("data:image/")) {
                                    anyDataUri = true;
                                } else {
                                    u = ImageLoader.resolveImageUrl(targetCtx, u);
                                }
                                out.add(u);
                            }
                        }
                        if (!out.isEmpty() && ("cloudflare_r2".equals(provider) || !anyDataUri)) {
                            return out;
                        }
                    }
                    lastErr = new Exception(safeOptString(json, "error", "Cloudflare R2 did not return uploaded photo URLs."));
                } else {
                    String errMsg = safeOptString(json, "error", "Photo upload failed (HTTP " + hr.code + ")");
                    if (hr.code == 401) {
                        throw new AuthRequiredException(errMsg);
                    }
                    if (hr.code == 400 || hr.code == 403 || hr.code == 413) {
                        throw new Exception(errMsg);
                    }
                    lastErr = new Exception(errMsg);
                }
            } catch (AuthRequiredException authEx) {
                throw authEx;
            } catch (Exception e) {
                lastErr = e;
            }
        }
        throw lastErr != null ? lastErr : new Exception("Unable to upload product photos to Cloudflare R2.");
    }

    public static Models.Advertisement publishVerifiedListing(
            Models.UserProfile seller,
            String title,
            String description,
            long priceUgx,
            String priceType,
            String condition,
            Models.CategoryOption category,
            String subcategory,
            String district,
            String sellerPhone,
            List<String> pickedImages,
            String packageId,
            long feePaidUgx,
            int durationDays,
            String paymentPhone,
            boolean isFree,
            String jjumaTransactionId,
            String jjumaReference,
            String clientRequestId
    ) throws Exception {
        return publishVerifiedListing(
                seller, title, description, priceUgx, priceType, condition,
                category, subcategory, district, sellerPhone, pickedImages,
                packageId, feePaidUgx, durationDays, paymentPhone, isFree,
                "featured".equalsIgnoreCase(packageId),
                jjumaTransactionId, jjumaReference, clientRequestId
        );
    }

    public static Models.Advertisement publishVerifiedListing(
            Models.UserProfile seller,
            String title,
            String description,
            long priceUgx,
            String priceType,
            String condition,
            Models.CategoryOption category,
            String subcategory,
            String district,
            String sellerPhone,
            List<String> pickedImages,
            String packageId,
            long feePaidUgx,
            int durationDays,
            String paymentPhone,
            boolean isFree,
            boolean isFeatured,
            String jjumaTransactionId,
            String jjumaReference,
            String clientRequestId
    ) throws Exception {
        return publishVerifiedListing(
                seller, title, description, priceUgx, priceType, condition,
                category, subcategory, district, sellerPhone, pickedImages,
                packageId, feePaidUgx, durationDays, paymentPhone, isFree,
                isFeatured, false, 14, jjumaTransactionId, jjumaReference, clientRequestId
        );
    }

    public static Models.Advertisement publishVerifiedListing(
            Models.UserProfile seller,
            String title,
            String description,
            long priceUgx,
            String priceType,
            String condition,
            Models.CategoryOption category,
            String subcategory,
            String district,
            String sellerPhone,
            List<String> pickedImages,
            String packageId,
            long feePaidUgx,
            int durationDays,
            String paymentPhone,
            boolean isFree,
            boolean isFeatured,
            boolean isBoosted,
            int boostDurationDays,
            String jjumaTransactionId,
            String jjumaReference,
            String clientRequestId
    ) throws Exception {
        String liveToken = ensureFreshIdToken(appContext);
        if (liveToken == null || liveToken.trim().isEmpty()) {
            throw new AuthRequiredException("Your Google sign-in session expired or is missing a security token. Please sign in with Google again to publish.");
        }
        String adId = "ad-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 6);
        String nowIso = Models.formatIsoNow();
        String expIso = Models.formatIsoNowPlusDays(durationDays);
        String cleanPhone = JjumaPayClient.normalizeUgandaPhone(sellerPhone);
        String cleanPayPhone = JjumaPayClient.normalizeUgandaPhone(paymentPhone);
        boolean isPromoted = true;
        int effBoostDays = Math.max(1, boostDurationDays);

        Models.Advertisement ad = new Models.Advertisement();
        ad.id = adId;
        ad.sellerId = seller != null ? Models.nonEmpty(seller.id, "guest-" + cleanPhone.replaceAll("\\D", "")) : ("guest-" + cleanPhone.replaceAll("\\D", ""));
        ad.sellerName = (seller != null && !Models.nonEmpty(seller.name, "").isEmpty()) ? seller.name.trim() : "Kumpi Seller";
        ad.sellerPhone = cleanPhone;
        ad.sellerWhatsapp = (seller != null && !Models.nonEmpty(seller.whatsapp, "").isEmpty()) ? seller.whatsapp.trim() : cleanPhone;
        ad.sellerVerified = seller != null && seller.isVerified;
        ad.categoryId = category != null ? category.id : "cat_other";
        ad.categoryName = category != null ? category.name : "General";
        ad.subcategory = (subcategory != null && !subcategory.isEmpty()) ? subcategory : (category != null ? category.getDefaultSubcategory() : "General");
        ad.title = title.trim();
        ad.description = description.trim();
        ad.price = priceUgx;
        ad.priceType = (priceType != null && !priceType.isEmpty()) ? priceType : "negotiable";
        ad.condition = (condition != null && !condition.isEmpty()) ? condition : "used_good";
        ad.district = Models.nonEmpty(district, "Kampala Capital City");
        ad.town = ad.district;

        List<String> uploadedImgs = uploadImagesToCloudflareR2(appContext, pickedImages, "ad");
        List<String> safeImgs = new ArrayList<>();
        if (uploadedImgs != null) {
            for (String img : uploadedImgs) {
                String cleanImg = Models.nonEmpty(img, "");
                if (!cleanImg.isEmpty()) {
                    safeImgs.add(cleanImg);
                }
            }
        }
        ad.images = safeImgs;
        ad.status = "active";
        ad.packageId = packageId;
        ad.feePaidUgx = isFree ? 0L : feePaidUgx;
        ad.createdAt = nowIso;
        ad.expiresAt = expIso;
        ad.isPromoted = isPromoted;
        ad.isFeatured = isFeatured || "featured".equalsIgnoreCase(packageId);
        ad.isBoosted = isBoosted;
        if (isBoosted) {
            ad.boostedAt = nowIso;
            ad.boostDurationDays = effBoostDays;
            ad.boostExpiresAt = Models.formatIsoNowPlusDays(effBoostDays);
            ad.isBannerActive = true;
        }
        ad.paymentPhone = cleanPayPhone;
        ad.paymentProvider = isFree ? "free_posting" : "jjuma_pay";
        ad.isFreeListing = isFree;

        JSONArray imgArray = new JSONArray();
        for (String imgUrl : ad.images) {
            imgArray.put(imgUrl);
        }

        JSONObject listingObj = new JSONObject();
        listingObj.put("id", ad.id);
        listingObj.put("sellerId", ad.sellerId);
        listingObj.put("sellerName", ad.sellerName);
        listingObj.put("sellerPhone", ad.sellerPhone);
        listingObj.put("sellerWhatsapp", ad.sellerWhatsapp);
        listingObj.put("sellerVerified", ad.sellerVerified);
        listingObj.put("categoryId", ad.categoryId);
        listingObj.put("categoryName", ad.categoryName);
        listingObj.put("subcategory", ad.subcategory);
        listingObj.put("title", ad.title);
        listingObj.put("description", ad.description);
        listingObj.put("price", ad.price);
        listingObj.put("priceType", ad.priceType);
        listingObj.put("condition", ad.condition);
        listingObj.put("district", ad.district);
        listingObj.put("town", ad.town);
        listingObj.put("images", imgArray);
        listingObj.put("status", ad.status);
        listingObj.put("packageId", ad.packageId);
        listingObj.put("feePaidUgx", ad.feePaidUgx);
        listingObj.put("viewsCount", 0L);
        listingObj.put("impressionsCount", 0L);
        listingObj.put("phoneClicksCount", 0L);
        listingObj.put("whatsappClicksCount", 0L);
        listingObj.put("inquiriesCount", 0L);
        listingObj.put("favoritesCount", 0L);
        listingObj.put("sharesCount", 0L);
        listingObj.put("createdAt", ad.createdAt);
        listingObj.put("expiresAt", ad.expiresAt);
        listingObj.put("updatedAt", nowIso);
        listingObj.put("isPromoted", ad.isPromoted);
        listingObj.put("isFeatured", ad.isFeatured);
        listingObj.put("isBoosted", ad.isBoosted);
        if (ad.isBoosted) {
            listingObj.put("boostedAt", ad.boostedAt);
            listingObj.put("boostDurationDays", ad.boostDurationDays);
            listingObj.put("boostExpiresAt", ad.boostExpiresAt);
            listingObj.put("isBannerActive", true);
            listingObj.put("bannerViewCount", 0L);
            listingObj.put("bannerClickCount", 0L);
        }
        listingObj.put("paymentPhone", ad.paymentPhone);
        listingObj.put("paymentProvider", ad.paymentProvider);
        listingObj.put("isFreeListing", ad.isFreeListing);
        if (jjumaTransactionId != null && !jjumaTransactionId.trim().isEmpty()) {
            listingObj.put("jjumaTransactionId", jjumaTransactionId.trim());
        }
        if (jjumaReference != null && !jjumaReference.trim().isEmpty()) {
            listingObj.put("jjumaReference", jjumaReference.trim());
        }
        if (clientRequestId != null && !clientRequestId.trim().isEmpty()) {
            listingObj.put("clientRequestId", clientRequestId.trim());
        }

        JSONObject body = new JSONObject();
        body.put("listing", listingObj);
        body.put("wantsBoost", ad.isBoosted);
        if (jjumaTransactionId != null && !jjumaTransactionId.trim().isEmpty()) {
            body.put("jjumaTransactionId", jjumaTransactionId.trim());
        }
        if (jjumaReference != null && !jjumaReference.trim().isEmpty()) {
            body.put("jjumaReference", jjumaReference.trim());
        }
        if (clientRequestId != null && !clientRequestId.trim().isEmpty()) {
            body.put("clientRequestId", clientRequestId.trim());
        }

        JSONObject res = requestD1Json("POST", "?action=create-listing", body.toString());
        JSONObject savedObj = res.optJSONObject("listing");
        if (savedObj != null) {
            Models.Advertisement parsed = parsePlainListingJson(savedObj);
            if (parsed != null) {
                return parsed;
            }
        }
        return ad;
    }

    public static void updateListingFields(
            Models.Advertisement ad,
            String title,
            long price,
            String status,
            String description
    ) throws Exception {
        String nowIso = Models.formatIsoNow();
        JSONObject patch = new JSONObject();
        patch.put("title", title.trim());
        patch.put("price", price);
        patch.put("status", status);
        patch.put("description", description.trim());
        patch.put("updatedAt", nowIso);

        JSONObject body = new JSONObject();
        body.put("id", ad.id);
        body.put("patch", patch);

        requestD1Json("POST", "?action=update-listing", body.toString());
        ad.title = title.trim();
        ad.price = price;
        ad.status = status;
        ad.description = description.trim();
    }

    public static void adminPatchListing(Models.Advertisement ad, JSONObject patchFields) throws Exception {
        if (ad == null || patchFields == null) return;
        JSONObject patch = new JSONObject(patchFields.toString());
        patch.put("updatedAt", Models.formatIsoNow());
        JSONObject body = new JSONObject();
        body.put("id", ad.id);
        body.put("patch", patch);
        JSONObject res = requestD1Json("POST", "?action=update-listing", body.toString());
        JSONObject saved = res.optJSONObject("listing");
        if (saved != null) {
            Models.Advertisement parsed = parsePlainListingJson(saved);
            if (parsed != null) {
                ad.status = parsed.status;
                ad.price = parsed.price;
                ad.rejectionReason = parsed.rejectionReason;
                ad.isFeatured = parsed.isFeatured;
                ad.isPromoted = parsed.isPromoted;
                return;
            }
        }
        if (patch.has("status")) ad.status = patch.optString("status", ad.status);
        if (patch.has("price")) ad.price = patch.optLong("price", ad.price);
        if (patch.has("rejectionReason")) ad.rejectionReason = patch.optString("rejectionReason", ad.rejectionReason);
    }

    public static Models.Advertisement boostListing(
            Models.Advertisement ad,
            int durationDays,
            long feePaidUgx,
            String jjumaTransactionId,
            String jjumaReference,
            String clientRequestId
    ) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", ad.id);
        if (durationDays > 0) body.put("durationDays", durationDays);
        if (feePaidUgx > 0) body.put("feePaidUgx", feePaidUgx);
        if (jjumaTransactionId != null && !jjumaTransactionId.trim().isEmpty()) {
            body.put("jjumaTransactionId", jjumaTransactionId.trim());
        }
        if (jjumaReference != null && !jjumaReference.trim().isEmpty()) {
            body.put("jjumaReference", jjumaReference.trim());
        }
        if (clientRequestId != null && !clientRequestId.trim().isEmpty()) {
            body.put("clientRequestId", clientRequestId.trim());
        }
        JSONObject res = requestD1Json("POST", "?action=boost-listing", body.toString(), 8000, 12000);
        JSONObject saved = res.optJSONObject("listing");
        if (saved != null) {
            Models.Advertisement parsed = parsePlainListingJson(saved);
            if (parsed != null) {
                ad.isBoosted = parsed.isBoosted;
                ad.boostedAt = parsed.boostedAt;
                ad.boostExpiresAt = parsed.boostExpiresAt;
                ad.boostDurationDays = parsed.boostDurationDays;
                ad.isBannerActive = parsed.isBannerActive;
                ad.feePaidUgx = parsed.feePaidUgx;
                return ad;
            }
        }
        ad.isBoosted = true;
        ad.isBannerActive = true;
        ad.boostDurationDays = Math.max(1, durationDays);
        ad.boostExpiresAt = Models.formatIsoNowPlusDays(ad.boostDurationDays);
        return ad;
    }

    public static Models.Advertisement adminToggleBanner(
            Models.Advertisement ad,
            Boolean isBannerActive,
            Integer durationDays,
            boolean removeBoost
    ) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", ad.id);
        if (removeBoost) {
            body.put("removeBoost", true);
        } else {
            if (isBannerActive != null) body.put("isBannerActive", isBannerActive.booleanValue());
            if (durationDays != null && durationDays > 0) body.put("durationDays", durationDays.intValue());
        }
        JSONObject res = requestD1Json("POST", "?action=admin-banner-toggle", body.toString(), 7000, 10000);
        JSONObject saved = res.optJSONObject("listing");
        if (saved != null) {
            Models.Advertisement parsed = parsePlainListingJson(saved);
            if (parsed != null) {
                ad.isBoosted = parsed.isBoosted;
                ad.boostedAt = parsed.boostedAt;
                ad.boostExpiresAt = parsed.boostExpiresAt;
                ad.boostDurationDays = parsed.boostDurationDays;
                ad.isBannerActive = parsed.isBannerActive;
                return ad;
            }
        }
        if (removeBoost) {
            ad.isBoosted = false;
            ad.isBannerActive = false;
            ad.boostExpiresAt = "";
        } else {
            if (isBannerActive != null) ad.isBannerActive = isBannerActive;
            if (durationDays != null && durationDays > 0) {
                ad.isBoosted = true;
                ad.boostDurationDays = durationDays;
                ad.boostExpiresAt = Models.formatIsoNowPlusDays(durationDays);
            }
        }
        return ad;
    }

    public static int purgeExpiredListings() throws Exception {
        JSONObject res = requestD1Json("POST", "?action=purge-expired", "{}", 10000, 18000);
        return res.optInt("purgedCount", res.optInt("purgedDb", 0));
    }

    public static void saveCategory(Models.CategoryOption cat) throws Exception {
        JSONObject d = new JSONObject();
        d.put("id", cat.id);
        d.put("name", cat.name);
        JSONArray subs = new JSONArray();
        if (cat.subcategories != null) {
            for (String s : cat.subcategories) {
                if (s != null && !s.trim().isEmpty()) subs.put(s.trim());
            }
        }
        d.put("subcategories", subs);
        d.put("subcategories_json", subs.toString());
        JSONObject body = new JSONObject();
        body.put("type", "category");
        body.put("data", d);
        requestD1Json("POST", "?action=push-item", body.toString(), 6000, 9000);
    }

    public static void deleteCategory(String categoryId) throws Exception {
        String encId = URLEncoder.encode(categoryId, "UTF-8");
        requestD1Json("DELETE", "?action=delete&type=category&id=" + encId, null, 6000, 9000);
    }

    public static Models.AdminStats fetchAdminStats(Context ctx) {
        try {
            String token = ensureFreshIdToken(ctx);
            if (token == null || token.isEmpty()) return null;
            JSONObject res = requestD1JsonWithToken("GET", "?action=admin-stats", null, token, 5000, 8000, false);
            JSONObject st = res.optJSONObject("stats");
            if (st == null) return null;
            Models.AdminStats stats = new Models.AdminStats();
            stats.totalUsers = st.optInt("totalUsers", 0);
            stats.activeListingsCount = st.optInt("activeListingsCount", 0);
            stats.paidListingsCount = st.optInt("paidListingsCount", 0);
            stats.totalRevenueUgx = st.optLong("totalRevenueUgx", 0L);
            stats.pendingReviewCount = st.optInt("pendingReviewCount", 0);
            stats.reportedListingsCount = st.optInt("reportedListingsCount", 0);
            stats.totalWantedCount = st.optInt("totalWantedCount", 0);
            JSONArray revArr = st.optJSONArray("revenueByPackage");
            if (revArr != null) {
                for (int i = 0; i < revArr.length(); i++) {
                    JSONObject ro = revArr.optJSONObject(i);
                    if (ro == null) continue;
                    Models.PackageRevenueStat prs = new Models.PackageRevenueStat();
                    prs.packageName = safeOptString(ro, "packageName", "Standard");
                    prs.amountUgx = safeOptLong(ro, 0L, "amountUgx");
                    prs.count = ro.optInt("count", 0);
                    stats.revenueByPackage.add(prs);
                }
            }
            JSONArray catArr = st.optJSONArray("categoryDistribution");
            if (catArr != null) {
                for (int i = 0; i < catArr.length(); i++) {
                    JSONObject co = catArr.optJSONObject(i);
                    if (co == null) continue;
                    Models.CategoryCountStat ccs = new Models.CategoryCountStat();
                    ccs.categoryName = safeOptString(co, "categoryName", "General");
                    ccs.count = co.optInt("count", 0);
                    stats.categoryDistribution.add(ccs);
                }
            }
            return stats;
        } catch (Exception ignored) {
            return null;
        }
    }

    public static List<Models.AuditLog> fetchAuditLogs(Context ctx) {
        List<Models.AuditLog> out = new ArrayList<>();
        try {
            String token = ensureFreshIdToken(ctx);
            if (token == null || token.isEmpty()) return out;
            JSONObject res = requestD1JsonWithToken("GET", "?action=audit-logs", null, token, 5000, 8000, false);
            JSONArray arr = res.optJSONArray("auditLogs");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.optJSONObject(i);
                    if (o == null) continue;
                    Models.AuditLog log = new Models.AuditLog();
                    log.id = safeOptString(o, "id", "");
                    log.action = safeOptString(o, "action", "");
                    log.actorName = safeOptStringMulti(o, "Admin", "actorName", "actor_name", "actorEmail");
                    log.actorRole = safeOptStringMulti(o, "admin", "actorRole", "actor_role");
                    log.targetId = safeOptStringMulti(o, "", "targetId", "target_id");
                    log.details = safeOptString(o, "details", "");
                    log.timestamp = safeOptStringMulti(o, "", "timestamp", "createdAt", "created_at");
                    out.add(log);
                }
            }
        } catch (Exception ignored) {
        }
        return out;
    }

    private static final Set<String> SESSION_VIEWED_BANNERS = Collections.synchronizedSet(new HashSet<>());

    public static void recordBannerImpressionOnce(final Models.Advertisement ad) {
        if (ad == null || ad.id == null || ad.id.isEmpty()) return;
        if (!SESSION_VIEWED_BANNERS.add(ad.id)) return;
        ad.bannerViewCount += 1L;
        incrementListingMetric(ad.id, "bannerViewCount", ad.bannerViewCount);
    }

    public static void incrementListingMetric(final String adId, final String fieldName, final long newValue) {
        if (adId == null || adId.isEmpty() || fieldName == null || fieldName.isEmpty()) return;
        new Thread(() -> {
            try {
                JSONObject body = new JSONObject();
                body.put("id", adId);
                body.put("field", fieldName);
                body.put("delta", 1);
                requestD1Json("POST", "?action=increment-metric", body.toString());
            } catch (Exception ignored) {
            }
        }).start();
    }

    public static Models.Advertisement renewExpiredListing(
            Models.Advertisement ad,
            long renewalFeeUgx,
            int durationDays,
            String paymentPhone,
            boolean isFree,
            String jjumaTransactionId,
            String jjumaReference,
            String clientRequestId
    ) throws Exception {
        return renewExpiredListing(ad, renewalFeeUgx, durationDays, paymentPhone, isFree, "", jjumaTransactionId, jjumaReference, clientRequestId);
    }

    public static Models.Advertisement renewExpiredListing(
            Models.Advertisement ad,
            long renewalFeeUgx,
            int durationDays,
            String paymentPhone,
            boolean isFree,
            String freePromoId,
            String jjumaTransactionId,
            String jjumaReference,
            String clientRequestId
    ) throws Exception {
        String newExp = Models.formatIsoNowPlusDays(durationDays);
        String nowIso = Models.formatIsoNow();
        long updatedFee = isFree ? ad.feePaidUgx : Math.max(ad.feePaidUgx, renewalFeeUgx);
        String normPay = JjumaPayClient.normalizeUgandaPhone(paymentPhone);
        String provider = isFree ? "free_posting" : "jjuma_pay";

        JSONObject patch = new JSONObject();
        patch.put("status", "active");
        patch.put("expiresAt", newExp);
        patch.put("updatedAt", nowIso);
        patch.put("feePaidUgx", updatedFee);
        patch.put("paymentPhone", normPay);
        patch.put("paymentProvider", provider);
        patch.put("isFreeListing", isFree);
        if (isFree) {
            String round = Models.nonEmpty(freePromoId, "promo_1");
            int nextCnt = round.equals(ad.freeRenewalPromoId) ? (ad.freeRenewalCount + 1) : 1;
            patch.put("freeRenewalCount", nextCnt);
            patch.put("freeRenewalPromoId", round);
            patch.put("freeRenewalClaimedAt", nowIso);
        }
        if (jjumaTransactionId != null && !jjumaTransactionId.trim().isEmpty()) {
            patch.put("jjumaTransactionId", jjumaTransactionId.trim());
        }
        if (jjumaReference != null && !jjumaReference.trim().isEmpty()) {
            patch.put("jjumaReference", jjumaReference.trim());
        }
        if (clientRequestId != null && !clientRequestId.trim().isEmpty()) {
            patch.put("clientRequestId", clientRequestId.trim());
        }

        JSONObject body = new JSONObject();
        body.put("id", ad.id);
        body.put("patch", patch);
        if (jjumaTransactionId != null && !jjumaTransactionId.trim().isEmpty()) {
            body.put("jjumaTransactionId", jjumaTransactionId.trim());
        }
        if (jjumaReference != null && !jjumaReference.trim().isEmpty()) {
            body.put("jjumaReference", jjumaReference.trim());
        }
        if (clientRequestId != null && !clientRequestId.trim().isEmpty()) {
            body.put("clientRequestId", clientRequestId.trim());
        }

        requestD1Json("POST", "?action=update-listing", body.toString());
        ad.status = "active";
        ad.expiresAt = newExp;
        ad.feePaidUgx = updatedFee;
        ad.paymentPhone = normPay;
        ad.paymentProvider = provider;
        ad.isFreeListing = isFree;
        if (isFree) {
            String round = Models.nonEmpty(freePromoId, "promo_1");
            ad.freeRenewalCount = round.equals(ad.freeRenewalPromoId) ? (ad.freeRenewalCount + 1) : 1;
            ad.freeRenewalPromoId = round;
            ad.freeRenewalClaimedAt = nowIso;
        }
        return ad;
    }

    public static void deleteListing(String listingId) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", listingId);
        requestD1Json("POST", "?action=delete-listing", body.toString());
    }

    // ==================== WANTED REQUESTS (CLOUDFLARE D1) ====================

    public static List<Models.WantedRequest> loadCachedWantedRequests(Context ctx) {
        if (ctx == null) ctx = appContext;
        List<Models.WantedRequest> out = new ArrayList<>();
        if (ctx == null) return out;
        try {
            String cached = ctx.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                    .getString("d1_wanted_json", null);
            if (cached != null && cached.startsWith("[")) {
                parseWantedArray(new JSONArray(cached), out);
            }
        } catch (Exception ignored) {
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
        return out;
    }

    public static List<Models.WantedRequest> fetchWantedRequests() {
        List<Models.WantedRequest> out = new ArrayList<>();
        try {
            JSONObject res = requestD1Json("GET", "?action=wanted", null, 5000, 7000);
            JSONArray arr = res.optJSONArray("wantedRequests");
            if (arr != null) {
                parseWantedArray(arr, out);
                if (appContext != null) {
                    appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .edit().putString("d1_wanted_json", arr.toString()).apply();
                }
                Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
                return out;
            }
        } catch (Exception ignored) {
        }
        return loadCachedWantedRequests(appContext);
    }

    private static void parseWantedArray(JSONArray arr, List<Models.WantedRequest> out) {
        if (arr == null) return;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            Models.WantedRequest wr = new Models.WantedRequest();
            wr.id = safeOptString(o, "id", "");
            if (wr.id.isEmpty()) continue;
            wr.buyerId = safeOptStringMulti(o, "", "buyerId", "buyer_id");
            wr.buyerName = safeOptStringMulti(o, "Kumpi Buyer", "buyerName", "buyer_name");
            wr.buyerPhone = safeOptStringMulti(o, "", "buyerPhone", "buyer_phone");
            wr.buyerWhatsapp = safeOptStringMulti(o, wr.buyerPhone, "buyerWhatsapp", "buyer_whatsapp");
            wr.title = safeOptString(o, "title", "Buyer Request");
            wr.description = safeOptString(o, "description", "");
            wr.categoryId = safeOptStringMulti(o, "", "categoryId", "category_id");
            wr.categoryName = safeOptStringMulti(o, "General", "categoryName", "category_name");
            wr.district = safeOptString(o, "district", "Kampala Capital City");
            wr.budgetUgx = safeOptLong(o, 0L, "budgetUgx", "budget_ugx");
            wr.status = safeOptString(o, "status", "active");
            wr.createdAt = safeOptStringMulti(o, "", "createdAt", "created_at");
            wr.responsesCount = safeOptLong(o, 0L, "responsesCount", "responses_count");
            out.add(wr);
        }
    }

    public static Models.WantedRequest createWantedRequest(
            Models.UserProfile buyer,
            String title,
            String description,
            Models.CategoryOption cat,
            String district,
            String phone,
            long budgetUgx
    ) throws Exception {
        String liveToken = ensureFreshIdToken(appContext);
        if (liveToken == null || liveToken.trim().isEmpty()) {
            throw new AuthRequiredException("Your Google sign-in session expired or is missing a security token. Please sign in with Google again before posting.");
        }
        Models.WantedRequest wr = new Models.WantedRequest();
        wr.id = "wr-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 5);
        String cleanPhone = JjumaPayClient.normalizeUgandaPhone(phone);
        wr.buyerId = buyer != null ? Models.nonEmpty(buyer.id, "guest-" + cleanPhone.replaceAll("\\D", "")) : ("guest-" + cleanPhone.replaceAll("\\D", ""));
        wr.buyerName = (buyer != null && !Models.nonEmpty(buyer.name, "").isEmpty()) ? buyer.name.trim() : "Kumpi Buyer";
        wr.buyerPhone = cleanPhone;
        wr.buyerWhatsapp = cleanPhone;
        wr.title = title.trim();
        wr.description = description.trim();
        wr.categoryId = cat != null ? cat.id : "cat_other";
        wr.categoryName = cat != null ? cat.name : "General";
        wr.district = Models.nonEmpty(district, "Kampala Capital City");
        wr.budgetUgx = budgetUgx;
        wr.status = "active";
        wr.createdAt = Models.formatIsoNow();
        wr.responsesCount = 0L;

        JSONObject w = new JSONObject();
        w.put("id", wr.id);
        w.put("buyerId", wr.buyerId);
        w.put("buyerName", wr.buyerName);
        w.put("buyerPhone", wr.buyerPhone);
        w.put("buyerWhatsapp", wr.buyerWhatsapp);
        w.put("title", wr.title);
        w.put("description", wr.description);
        w.put("categoryId", wr.categoryId);
        w.put("categoryName", wr.categoryName);
        w.put("district", wr.district);
        w.put("budgetUgx", wr.budgetUgx);
        w.put("status", wr.status);
        w.put("createdAt", wr.createdAt);
        w.put("responsesCount", 0L);

        JSONObject body = new JSONObject();
        body.put("type", "wanted_request");
        body.put("data", w);

        requestD1Json("POST", "?action=push-item", body.toString());
        return wr;
    }

    public static void updateWantedStatus(String id, String status) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", id);
        body.put("status", status);
        requestD1Json("POST", "?action=update-wanted", body.toString());
    }

    public static void deleteWantedRequest(String id) throws Exception {
        String encId = URLEncoder.encode(id, "UTF-8");
        requestD1Json("DELETE", "?action=delete&type=wanted_request&id=" + encId, null);
    }

    // ==================== REPORTS (CLOUDFLARE D1) ====================

    public static List<Models.ListingReport> fetchReports() {
        List<Models.ListingReport> out = new ArrayList<>();
        try {
            JSONObject res = requestD1Json("GET", "?action=reports", null, 5000, 7000);
            JSONArray arr = res.optJSONArray("reports");
            if (arr != null) {
                parseReportsArray(arr, out);
                if (appContext != null) {
                    appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .edit().putString("d1_reports_json", arr.toString()).apply();
                }
            }
        } catch (Exception ignored) {
            if (appContext != null) {
                try {
                    String cached = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .getString("d1_reports_json", null);
                    if (cached != null && cached.startsWith("[")) {
                        parseReportsArray(new JSONArray(cached), out);
                    }
                } catch (Exception ignored2) {
                }
            }
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
        return out;
    }

    private static void parseReportsArray(JSONArray arr, List<Models.ListingReport> out) {
        if (arr == null) return;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            Models.ListingReport r = new Models.ListingReport();
            r.id = safeOptString(o, "id", "");
            if (r.id.isEmpty()) continue;
            r.listingId = safeOptStringMulti(o, "", "listingId", "listing_id");
            r.listingTitle = safeOptStringMulti(o, "Reported Listing", "listingTitle", "listing_title");
            r.reporterId = safeOptStringMulti(o, "", "reporterId", "reporter_id");
            r.reporterName = safeOptStringMulti(o, "Kumpi User", "reporterName", "reporter_name");
            r.reason = safeOptString(o, "reason", "other");
            r.details = safeOptString(o, "details", "");
            r.status = safeOptString(o, "status", "pending");
            r.createdAt = safeOptStringMulti(o, "", "createdAt", "created_at");
            out.add(r);
        }
    }

    public static void createReport(Models.Advertisement ad, Models.UserProfile reporter, String reason, String details) throws Exception {
        String id = "rep-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 5);
        JSONObject r = new JSONObject();
        r.put("id", id);
        r.put("listingId", ad != null ? Models.nonEmpty(ad.id, "") : "");
        r.put("listingTitle", ad != null ? Models.nonEmpty(ad.title, "Listing") : "Listing");
        r.put("reporterId", reporter != null ? Models.nonEmpty(reporter.id, "guest") : "guest");
        r.put("reporterName", reporter != null ? Models.nonEmpty(reporter.name, "Android User") : "Android User");
        r.put("reason", Models.nonEmpty(reason, "other"));
        r.put("details", details != null ? details.trim() : "");
        r.put("status", "pending");
        r.put("createdAt", Models.formatIsoNow());

        JSONObject body = new JSONObject();
        body.put("type", "report");
        body.put("data", r);

        requestD1Json("POST", "?action=push-item", body.toString());
    }

    public static void updateReportStatus(String reportId, String status) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", reportId);
        body.put("status", status);
        requestD1Json("POST", "?action=update-report", body.toString());
    }

    // ==================== CONVERSATIONS / IN-APP CHAT (CLOUDFLARE D1) ====================

    public static List<Models.Conversation> fetchConversationsForUser(String userId) {
        List<Models.Conversation> out = new ArrayList<>();
        if (userId == null || userId.trim().isEmpty()) return out;
        String cleanUid = userId.trim();
        try {
            String encUid = URLEncoder.encode(cleanUid, "UTF-8");
            JSONObject res = requestD1Json("GET", "?action=conversations&userId=" + encUid, null, 3500, 5500);
            JSONArray arr = res.optJSONArray("conversations");
            if (arr != null) {
                parseConversationsArray(arr, cleanUid, out);
                if (appContext != null) {
                    appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .edit().putString("d1_convs_" + cleanUid, arr.toString()).apply();
                }
            }
        } catch (Exception ignored) {
            if (appContext != null) {
                try {
                    String cached = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .getString("d1_convs_" + cleanUid, null);
                    if (cached != null && cached.startsWith("[")) {
                        parseConversationsArray(new JSONArray(cached), cleanUid, out);
                    }
                } catch (Exception ignored2) {
                }
            }
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.updatedAt), Models.parseIsoMillis(a.updatedAt)));
        return out;
    }

    public static Models.Conversation fetchSingleConversation(String convId, String userId) {
        if (convId == null || convId.trim().isEmpty()) return null;
        try {
            String encId = URLEncoder.encode(convId.trim(), "UTF-8");
            JSONObject res = requestD1Json("GET", "?action=conversation&id=" + encId, null, 3000, 4500);
            JSONObject convObj = res.optJSONObject("conversation");
            if (convObj != null) {
                return parseConversationObject(convObj, userId);
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private static Models.Conversation parseConversationObject(JSONObject o, String userId) {
        if (o == null) return null;
        Models.Conversation c = new Models.Conversation();
        c.id = safeOptString(o, "id", "");
        if (c.id.isEmpty()) return null;
        c.listingId = safeOptStringMulti(o, "", "listingId", "listing_id");
        c.listingTitle = safeOptStringMulti(o, "Listing Chat", "listingTitle", "listing_title");
        c.listingPrice = safeOptLong(o, 0L, "listingPrice", "listing_price");
        c.buyerId = safeOptStringMulti(o, "", "buyerId", "buyer_id");
        c.buyerName = safeOptStringMulti(o, "Buyer", "buyerName", "buyer_name");
        c.sellerId = safeOptStringMulti(o, "", "sellerId", "seller_id");
        c.sellerName = safeOptStringMulti(o, "Seller", "sellerName", "seller_name");
        c.updatedAt = safeOptStringMulti(o, "", "updatedAt", "updated_at");
        if (userId != null && !userId.isEmpty() && !userId.equals(c.buyerId) && !userId.equals(c.sellerId)) {
            return null;
        }
        JSONArray msgArr = o.optJSONArray("messages");
        if (msgArr == null) {
            String ms = safeOptString(o, "messages_json", "");
            if (ms.startsWith("[")) {
                try { msgArr = new JSONArray(ms); } catch (Exception ignored) {}
            }
        }
        if (msgArr != null) {
            for (int j = 0; j < msgArr.length(); j++) {
                JSONObject mo = msgArr.optJSONObject(j);
                if (mo == null) continue;
                Models.ChatMessage m = new Models.ChatMessage();
                m.id = safeOptString(mo, "id", "msg-" + j);
                m.senderId = safeOptString(mo, "senderId", "");
                m.senderName = safeOptString(mo, "senderName", "User");
                m.text = safeOptString(mo, "text", "");
                m.timestamp = safeOptString(mo, "timestamp", "");
                if (!m.text.isEmpty()) c.messages.add(m);
            }
        }
        return c;
    }

    private static void parseConversationsArray(JSONArray arr, String userId, List<Models.Conversation> out) {
        if (arr == null) return;
        for (int i = 0; i < arr.length(); i++) {
            Models.Conversation c = parseConversationObject(arr.optJSONObject(i), userId);
            if (c != null) out.add(c);
        }
    }

    public static Models.Conversation findOrCreateLocalConversation(
            List<Models.Conversation> inMemory,
            Models.Advertisement ad,
            Models.UserProfile buyer
    ) {
        if (inMemory != null && ad != null && buyer != null) {
            for (Models.Conversation c : inMemory) {
                if (ad.id.equals(c.listingId) && buyer.id.equals(c.buyerId)) {
                    return c;
                }
            }
        }
        if (appContext != null && ad != null && buyer != null) {
            try {
                String cached = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                        .getString("d1_convs_" + buyer.id.trim(), null);
                if (cached != null && cached.startsWith("[")) {
                    List<Models.Conversation> list = new ArrayList<>();
                    parseConversationsArray(new JSONArray(cached), buyer.id.trim(), list);
                    for (Models.Conversation c : list) {
                        if (ad.id.equals(c.listingId) && buyer.id.equals(c.buyerId)) {
                            return c;
                        }
                    }
                }
            } catch (Exception ignored) {}
        }
        Models.Conversation c = new Models.Conversation();
        c.id = "conv-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 5);
        c.listingId = Models.nonEmpty(ad != null ? ad.id : "", "");
        c.listingTitle = Models.nonEmpty(ad != null ? ad.title : "", "Listing Inquiry");
        c.listingPrice = ad != null ? ad.price : 0L;
        c.buyerId = Models.nonEmpty(buyer != null ? buyer.id : "", "");
        c.buyerName = Models.nonEmpty(buyer != null ? buyer.displayLabel() : "", "Buyer");
        c.sellerId = Models.nonEmpty(ad != null ? ad.sellerId : "", "");
        c.sellerName = Models.nonEmpty(ad != null ? ad.sellerName : "", "Seller");
        c.updatedAt = Models.formatIsoNow();
        c.messages = new ArrayList<>();
        return c;
    }

    public static Models.Conversation startOrGetConversation(Models.Advertisement ad, Models.UserProfile buyer) throws Exception {
        List<Models.Conversation> existing = fetchConversationsForUser(buyer.id);
        for (Models.Conversation c : existing) {
            if (ad.id.equals(c.listingId) && buyer.id.equals(c.buyerId)) {
                return c;
            }
        }
        Models.Conversation c = findOrCreateLocalConversation(null, ad, buyer);
        saveConversation(c);
        return c;
    }

    public static Models.Conversation sendMessage(Models.Conversation conv, Models.UserProfile sender, String text) throws Exception {
        Models.ChatMessage msg = new Models.ChatMessage();
        msg.id = "msg-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 5);
        msg.senderId = Models.nonEmpty(sender.id, "");
        msg.senderName = Models.nonEmpty(sender.displayLabel(), "User");
        msg.text = text.trim();
        msg.timestamp = Models.formatIsoNow();
        conv.messages.add(msg);
        conv.updatedAt = msg.timestamp;
        return sendMessageFast(conv, sender, msg);
    }

    public static Models.Conversation sendMessageFast(
            Models.Conversation conv,
            Models.UserProfile sender,
            Models.ChatMessage msg
    ) throws Exception {
        try {
            JSONObject body = new JSONObject();
            body.put("conversationId", Models.nonEmpty(conv.id, ""));
            body.put("messageId", Models.nonEmpty(msg.id, ""));
            body.put("text", Models.nonEmpty(msg.text, ""));
            body.put("listingId", Models.nonEmpty(conv.listingId, ""));
            body.put("listingTitle", Models.nonEmpty(conv.listingTitle, "Listing Inquiry"));
            body.put("listingPrice", conv.listingPrice);
            body.put("buyerId", Models.nonEmpty(conv.buyerId, ""));
            body.put("buyerName", Models.nonEmpty(conv.buyerName, "Buyer"));
            body.put("sellerId", Models.nonEmpty(conv.sellerId, ""));
            body.put("sellerName", Models.nonEmpty(conv.sellerName, "Seller"));
            body.put("senderName", Models.nonEmpty(sender != null ? sender.displayLabel() : msg.senderName, "User"));

            JSONObject res = requestD1Json("POST", "?action=send-message", body.toString(), 4000, 6000);
            JSONObject serverConvObj = res.optJSONObject("conversation");
            if (serverConvObj != null) {
                Models.Conversation parsed = parseConversationObject(serverConvObj, sender != null ? sender.id : null);
                if (parsed != null) {
                    return parsed;
                }
            }
            return conv;
        } catch (Exception primaryErr) {
            saveConversation(conv);
            return conv;
        }
    }

    private static void saveConversation(Models.Conversation c) throws Exception {
        JSONObject obj = new JSONObject();
        obj.put("id", Models.nonEmpty(c.id, ""));
        obj.put("listingId", Models.nonEmpty(c.listingId, ""));
        obj.put("listingTitle", Models.nonEmpty(c.listingTitle, "Listing Inquiry"));
        obj.put("listingPrice", c.listingPrice);
        obj.put("buyerId", Models.nonEmpty(c.buyerId, ""));
        obj.put("buyerName", Models.nonEmpty(c.buyerName, "Buyer"));
        obj.put("sellerId", Models.nonEmpty(c.sellerId, ""));
        obj.put("sellerName", Models.nonEmpty(c.sellerName, "Seller"));
        obj.put("updatedAt", Models.nonEmpty(c.updatedAt, Models.formatIsoNow()));

        JSONArray parts = new JSONArray();
        if (!Models.nonEmpty(c.buyerId, "").isEmpty()) parts.put(c.buyerId);
        if (!Models.nonEmpty(c.sellerId, "").isEmpty()) parts.put(c.sellerId);
        obj.put("participants", parts);

        JSONArray msgArr = new JSONArray();
        for (Models.ChatMessage m : c.messages) {
            JSONObject mo = new JSONObject();
            mo.put("id", Models.nonEmpty(m.id, ""));
            mo.put("senderId", Models.nonEmpty(m.senderId, ""));
            mo.put("senderName", Models.nonEmpty(m.senderName, "User"));
            mo.put("text", Models.nonEmpty(m.text, ""));
            mo.put("timestamp", Models.nonEmpty(m.timestamp, ""));
            msgArr.put(mo);
        }
        obj.put("messages", msgArr);

        JSONObject body = new JSONObject();
        body.put("type", "conversation");
        body.put("data", obj);

        requestD1Json("POST", "?action=push-item", body.toString(), 4000, 6500);
    }

    // ==================== USER-SCOPED FAVORITES & SAVED SEARCHES ====================

    private static String getUserScopeSuffix(Context ctx) {
        String uid = getSavedUid(ctx);
        return (uid == null || uid.trim().isEmpty()) ? "guest" : uid.trim();
    }

    public static Set<String> getFavoriteIds(Context ctx) {
        String key = "fav_ids_" + getUserScopeSuffix(ctx);
        Set<String> s = ctx.getSharedPreferences(BUYER_PREFS, Context.MODE_PRIVATE).getStringSet(key, null);
        return s != null ? new HashSet<>(s) : new HashSet<>();
    }

    public static boolean toggleFavorite(Context ctx, String adId) {
        String key = "fav_ids_" + getUserScopeSuffix(ctx);
        Set<String> current = getFavoriteIds(ctx);
        boolean added;
        if (current.contains(adId)) {
            current.remove(adId);
            added = false;
        } else {
            current.add(adId);
            added = true;
        }
        ctx.getSharedPreferences(BUYER_PREFS, Context.MODE_PRIVATE).edit().putStringSet(key, current).apply();
        return added;
    }

    public static List<Models.SavedSearch> getSavedSearches(Context ctx) {
        String key = "saved_searches_" + getUserScopeSuffix(ctx);
        List<Models.SavedSearch> list = new ArrayList<>();
        try {
            String raw = ctx.getSharedPreferences(BUYER_PREFS, Context.MODE_PRIVATE).getString(key, "[]");
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                Models.SavedSearch ss = new Models.SavedSearch();
                ss.id = safeOptString(o, "id", "");
                ss.query = safeOptString(o, "query", "");
                ss.categoryId = safeOptString(o, "categoryId", "all");
                ss.district = safeOptString(o, "district", "All Districts");
                ss.createdAt = safeOptString(o, "createdAt", "");
                list.add(ss);
            }
        } catch (Exception ignored) {
        }
        return list;
    }

    public static void addSavedSearch(Context ctx, String query, String catId, String district) {
        List<Models.SavedSearch> list = getSavedSearches(ctx);
        Models.SavedSearch ss = new Models.SavedSearch();
        ss.id = "ss-" + System.currentTimeMillis();
        ss.query = query == null ? "" : query.trim();
        ss.categoryId = catId == null ? "all" : catId;
        ss.district = district == null ? "All Districts" : district;
        ss.createdAt = Models.formatTodayDate();
        list.add(0, ss);
        saveSavedSearchesList(ctx, list);
    }

    public static void removeSavedSearch(Context ctx, String id) {
        List<Models.SavedSearch> list = getSavedSearches(ctx);
        List<Models.SavedSearch> kept = new ArrayList<>();
        for (Models.SavedSearch s : list) {
            if (!id.equals(s.id)) kept.add(s);
        }
        saveSavedSearchesList(ctx, kept);
    }

    private static void saveSavedSearchesList(Context ctx, List<Models.SavedSearch> list) {
        String key = "saved_searches_" + getUserScopeSuffix(ctx);
        try {
            JSONArray arr = new JSONArray();
            for (Models.SavedSearch s : list) {
                JSONObject o = new JSONObject();
                o.put("id", s.id);
                o.put("query", s.query);
                o.put("categoryId", s.categoryId);
                o.put("district", s.district);
                o.put("createdAt", s.createdAt);
                arr.put(o);
            }
            ctx.getSharedPreferences(BUYER_PREFS, Context.MODE_PRIVATE).edit()
                    .putString(key, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    // ==================== SAFE JSON & HTTP HELPERS ====================

    private static String safeOptString(JSONObject o, String key, String fallback) {
        if (o == null || key == null || !o.has(key) || o.isNull(key)) {
            return fallback;
        }
        Object raw = o.opt(key);
        if (raw == null || raw == JSONObject.NULL) {
            return fallback;
        }
        String s = String.valueOf(raw).trim();
        if (s.isEmpty() || "null".equalsIgnoreCase(s) || "undefined".equalsIgnoreCase(s) || "(null)".equalsIgnoreCase(s)) {
            return fallback;
        }
        return s;
    }

    private static String safeOptStringMulti(JSONObject o, String fallback, String... keys) {
        if (o == null || keys == null) return fallback;
        for (String k : keys) {
            String v = safeOptString(o, k, "");
            if (!v.isEmpty()) return v;
        }
        return fallback;
    }

    private static long safeOptLong(JSONObject o, long fallback, String... keys) {
        if (o == null || keys == null) return fallback;
        for (String k : keys) {
            if (k == null || !o.has(k) || o.isNull(k)) continue;
            Object raw = o.opt(k);
            if (raw == null || raw == JSONObject.NULL) continue;
            if (raw instanceof Number) {
                return ((Number) raw).longValue();
            }
            String s = String.valueOf(raw).trim();
            if (s.isEmpty() || "null".equalsIgnoreCase(s)) continue;
            try {
                return (long) Double.parseDouble(s);
            } catch (Exception ignored) {
            }
        }
        return fallback;
    }

    private static boolean safeOptBool(JSONObject o, boolean fallback, String... keys) {
        if (o == null || keys == null) return fallback;
        for (String k : keys) {
            if (k == null || !o.has(k) || o.isNull(k)) continue;
            Object raw = o.opt(k);
            if (raw == null || raw == JSONObject.NULL) continue;
            if (raw instanceof Boolean) return (Boolean) raw;
            if (raw instanceof Number) return ((Number) raw).intValue() != 0;
            String s = String.valueOf(raw).trim().toLowerCase(Locale.US);
            if ("true".equals(s) || "1".equals(s) || "yes".equals(s)) return true;
            if ("false".equals(s) || "0".equals(s) || "no".equals(s)) return false;
        }
        return fallback;
    }

    private static List<String> safeOptStringArray(JSONObject o, String... keys) {
        List<String> out = new ArrayList<>();
        if (o == null || keys == null) return out;
        for (String k : keys) {
            if (k == null || !o.has(k) || o.isNull(k)) continue;
            JSONArray arr = o.optJSONArray(k);
            if (arr == null) {
                String raw = safeOptString(o, k, "");
                if (raw.startsWith("[")) {
                    try { arr = new JSONArray(raw); } catch (Exception ignored) {}
                }
            }
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    if (arr.isNull(i)) continue;
                    String s = Models.nonEmpty(arr.optString(i, ""), "");
                    if (!s.isEmpty()) out.add(s);
                }
                if (!out.isEmpty()) return out;
            }
        }
        return out;
    }

    private static List<String> safeOptImages(JSONObject o) {
        List<String> rawList = safeOptStringArray(o, "images", "images_json");
        List<String> out = new ArrayList<>();
        for (String u : rawList) {
            String clean = Models.nonEmpty(u, "");
            if (!clean.isEmpty()) {
                out.add(clean);
            }
        }
        return out;
    }

    private static JSONObject parseJsonObjectSafe(String body, String context) throws Exception {
        if (body == null) {
            throw new Exception(context + " returned an empty response.");
        }
        String trimmed = body.trim();
        if (trimmed.isEmpty()) {
            throw new Exception(context + " returned an empty response.");
        }
        String lower = trimmed.toLowerCase(Locale.US);
        if (lower.startsWith("<!doctype") || lower.startsWith("<html") || lower.startsWith("<")) {
            throw new Exception(context + " returned an HTML error page instead of JSON. Please check your connection or try again.");
        }
        try {
            return new JSONObject(trimmed);
        } catch (Exception e) {
            throw new Exception(context + " returned invalid JSON data.");
        }
    }

    private static String parseFirebaseError(JSONObject json, String fallback) {
        try {
            String msg = safeOptString(json.getJSONObject("error"), "message", "");
            if ("INVALID_LOGIN_CREDENTIALS".equals(msg) || "INVALID_PASSWORD".equals(msg) || "EMAIL_NOT_FOUND".equals(msg)) {
                return "Invalid email or password.";
            }
            if ("EMAIL_EXISTS".equals(msg)) {
                return "An account with this email already exists. Please Sign In instead.";
            }
            if (!msg.isEmpty()) return msg.replace('_', ' ');
        } catch (Exception ignored) {
        }
        return fallback;
    }

    private static HttpResp jsonRequest(String method, String urlString, String jsonBody, String bearerToken, String methodOverride) throws Exception {
        return rawRequest(method, urlString, jsonBody, "application/json; charset=UTF-8", bearerToken, methodOverride);
    }

    private static HttpResp rawRequest(String method, String urlString, String body, String contentType, String bearerToken, String methodOverride) throws Exception {
        return rawRequestWithTimeouts(method, urlString, body, contentType, bearerToken, methodOverride, 5000, 8000);
    }

    private static String appendApiKeyIfGoogle(String urlString, String keyToUse) {
        if (urlString == null) return "";
        if ((urlString.contains("identitytoolkit.googleapis.com")
                || urlString.contains("securetoken.googleapis.com"))
                && !urlString.contains("key=")) {
            return urlString + (urlString.contains("?") ? "&key=" : "?key=") + keyToUse;
        }
        return urlString;
    }

    private static String replaceApiKeyInUrl(String urlString, String newKey) {
        if (urlString == null) return "";
        return urlString.replaceAll("([?&])key=[^&]*", "$1key=" + newKey);
    }

    private static HttpResp rawRequestWithTimeouts(String method, String urlString, String body, String contentType, String bearerToken, String methodOverride, int connectMs, int readMs) throws Exception {
        return rawRequestWithTimeouts(method, urlString, body, contentType, bearerToken, methodOverride, null, connectMs, readMs);
    }

    private static HttpResp rawRequestWithTimeouts(String method, String urlString, String body, String contentType, String bearerToken, String methodOverride, String adminPasscodeToken, int connectMs, int readMs) throws Exception {
        String targetUrl = appendApiKeyIfGoogle(urlString, API_KEY);
        HttpResp hr = executeSingleHttp(method, targetUrl, body, contentType, bearerToken, methodOverride, adminPasscodeToken, connectMs, readMs);
        boolean isCredentialErr = hr.body != null && (hr.body.contains("INVALID_LOGIN_CREDENTIALS")
                || hr.body.contains("INVALID_PASSWORD")
                || hr.body.contains("EMAIL_NOT_FOUND")
                || hr.body.contains("EMAIL_EXISTS")
                || hr.body.contains("INVALID_REFRESH_TOKEN")
                || hr.body.contains("TOKEN_EXPIRED"));
        if ((hr.code == 400 || hr.code == 403)
                && targetUrl.contains("googleapis.com")
                && !API_KEY.equals(FALLBACK_WEB_API_KEY)
                && !isCredentialErr) {
            String fallbackUrl = replaceApiKeyInUrl(targetUrl, FALLBACK_WEB_API_KEY);
            HttpResp retry = executeSingleHttp(method, fallbackUrl, body, contentType, bearerToken, methodOverride, adminPasscodeToken, connectMs, readMs);
            if (retry.code >= 200 && retry.code < 300) {
                API_KEY = FALLBACK_WEB_API_KEY;
            }
            return retry;
        }
        return hr;
    }

    private static HttpResp executeSingleHttp(String method, String urlString, String body, String contentType, String bearerToken, String methodOverride, int connectMs, int readMs) throws Exception {
        return executeSingleHttp(method, urlString, body, contentType, bearerToken, methodOverride, null, connectMs, readMs);
    }

    private static HttpResp executeSingleHttp(String method, String urlString, String body, String contentType, String bearerToken, String methodOverride, String adminPasscodeToken, int connectMs, int readMs) throws Exception {
        String currentUrl = urlString;
        String currentMethod = method;
        for (int hops = 0; hops < 5; hops++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod(currentMethod);
            conn.setConnectTimeout(connectMs);
            conn.setReadTimeout(readMs);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "KumpiMarketApp/Android");
            if (currentUrl.contains("googleapis.com")) {
                if (currentUrl.contains(FALLBACK_WEB_API_KEY)) {
                    conn.setRequestProperty("Referer", PRIMARY_WEB_BASE + "/");
                    conn.setRequestProperty("Origin", PRIMARY_WEB_BASE);
                } else {
                    conn.setRequestProperty("X-Android-Package", ANDROID_PACKAGE_NAME);
                    conn.setRequestProperty("X-Android-Cert", ANDROID_CERT_SHA1);
                    conn.setRequestProperty("X-Firebase-GMPID", MOBILE_SDK_APP_ID);
                }
            }
            if (bearerToken != null && !bearerToken.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + bearerToken);
            }
            if (adminPasscodeToken != null && !adminPasscodeToken.isEmpty()) {
                conn.setRequestProperty("X-Admin-Passcode-Token", adminPasscodeToken);
            }
            if (methodOverride != null && !methodOverride.isEmpty()) {
                conn.setRequestProperty("X-HTTP-Method-Override", methodOverride);
            }
            if (body != null && !"GET".equalsIgnoreCase(currentMethod) && !"DELETE".equalsIgnoreCase(currentMethod)) {
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", contentType);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(body.getBytes(StandardCharsets.UTF_8));
                    os.flush();
                }
            }
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.trim().isEmpty()) {
                    throw new Exception("Connection returned an invalid redirect.");
                }
                currentUrl = new URL(new URL(currentUrl), loc.trim()).toString();
                if (code == 303) {
                    currentMethod = "GET";
                }
                continue;
            }
            String ctype = conn.getContentType();
            InputStream stream = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
            if (stream == null && code >= 200 && code < 300) stream = conn.getInputStream();
            StringBuilder sb = new StringBuilder();
            if (stream != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) {
                        sb.append(line);
                    }
                }
            }
            conn.disconnect();
            HttpResp r = new HttpResp();
            r.code = code;
            r.body = sb.toString();
            r.contentType = ctype != null ? ctype : "";
            String lowerType = r.contentType.toLowerCase(Locale.US);
            String trimmed = r.body.trim().toLowerCase(Locale.US);
            r.isHtml = lowerType.contains("text/html")
                    || trimmed.startsWith("<!doctype")
                    || trimmed.startsWith("<html")
                    || trimmed.startsWith("<");
            return r;
        }
        throw new Exception("Too many HTTP redirects while contacting backend.");
    }
}
