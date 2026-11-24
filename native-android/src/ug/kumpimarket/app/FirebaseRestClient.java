package ug.kumpimarket.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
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

    private static final String PRIMARY_WEB_BASE = "https://www.kumpimarketuganda.com";
    private static final String ALT_WEB_BASE = "https://kumpimarketuganda.com";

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

            PackageInfo pi = ctx.getPackageManager().getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
            if (pi != null && pi.signatures != null && pi.signatures.length > 0) {
                Signature sig = pi.signatures[0];
                MessageDigest md = MessageDigest.getInstance("SHA-1");
                byte[] digest = md.digest(sig.toByteArray());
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
        public String prefillName = "";
        public String prefillEmail = "";
        public Models.UserProfile user = null;
        public String error = "";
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
        SharedPreferences.Editor ed = prefs.edit();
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

    public static String ensureFreshIdToken(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String idToken = prefs.getString("idToken", "");
        String refreshToken = prefs.getString("refreshToken", "");
        String uid = prefs.getString("uid", "");
        String email = prefs.getString("email", "");
        long savedAt = prefs.getLong("tokenSavedAt", 0L);
        if (!idToken.isEmpty() && (System.currentTimeMillis() - savedAt) < 45L * 60L * 1000L) {
            return idToken;
        }
        if (refreshToken.isEmpty()) {
            return idToken.isEmpty() ? null : idToken;
        }
        try {
            String form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refreshToken, "UTF-8");
            HttpResp hr = rawRequest(
                    "POST",
                    "https://securetoken.googleapis.com/v1/token?key=" + API_KEY,
                    form,
                    "application/x-www-form-urlencoded",
                    null,
                    null
            );
            if (hr.code >= 200 && hr.code < 300 && !hr.isHtml && hr.body != null && !hr.body.isEmpty()) {
                JSONObject json = parseJsonObjectSafe(hr.body, "Firebase token refresh");
                String newIdToken = safeOptString(json, "id_token", "");
                String newRefresh = safeOptString(json, "refresh_token", refreshToken);
                String newUid = safeOptString(json, "user_id", uid);
                if (!newIdToken.isEmpty()) {
                    saveAuthTokens(ctx, newUid, email, newIdToken, newRefresh);
                    return newIdToken;
                }
            }
        } catch (Exception ignored) {
        }
        return idToken.isEmpty() ? null : idToken;
    }

    public static void signOut(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return;
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply();
    }

    /**
     * Immediately restores the locally persisted signed-in user without waiting for network.
     * Session remains active across app restarts until the user explicitly taps Sign Out.
     */
    public static Models.UserProfile restoreSavedSessionSync(Context ctx) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return null;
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
        fallback.role = Models.ADMIN_EMAIL.equalsIgnoreCase(fallback.email) ? "admin" : "buyer";
        fallback.district = LocationHelper.loadSavedDistrict(ctx);
        fallback.joinedDate = Models.formatTodayDate();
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
        String refreshToken = Models.nonEmpty(prefs.getString("refreshToken", ""), "");
        String email = Models.nonEmpty(prefs.getString("email", syncProfile.email), syncProfile.email);

        String activeToken = prefs.getString("idToken", "");
        if (!refreshToken.isEmpty()) {
            try {
                String form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refreshToken, "UTF-8");
                HttpResp hr = rawRequest(
                        "POST",
                        "https://securetoken.googleapis.com/v1/token?key=" + API_KEY,
                        form,
                        "application/x-www-form-urlencoded",
                        null,
                        null
                );
                if (hr.code >= 200 && hr.code < 300 && !hr.isHtml && hr.body != null && !hr.body.isEmpty()) {
                    JSONObject json = parseJsonObjectSafe(hr.body, "Firebase token refresh");
                    String newIdToken = safeOptString(json, "id_token", "");
                    String newRefresh = safeOptString(json, "refresh_token", refreshToken);
                    String newUid = safeOptString(json, "user_id", uid);
                    if (!newIdToken.isEmpty()) {
                        saveAuthTokens(ctx, newUid, email, newIdToken, newRefresh);
                        activeToken = newIdToken;
                        uid = newUid;
                    }
                }
            } catch (Exception ignored) {
            }
        }

        try {
            Models.UserProfile remote = fetchUserProfile(uid, activeToken);
            if (remote != null) {
                if (Models.nonEmpty(remote.email, "").isEmpty() && !email.isEmpty()) remote.email = email;
                if (Models.nonEmpty(remote.phone, "").isEmpty() && !syncProfile.phone.isEmpty()) remote.phone = syncProfile.phone;
                if (Models.nonEmpty(remote.whatsapp, "").isEmpty() && !syncProfile.whatsapp.isEmpty()) remote.whatsapp = syncProfile.whatsapp;
                savePersistedUser(ctx, remote);
                return remote;
            }
        } catch (Exception ignored) {
        }

        return syncProfile;
    }

    private static JSONObject userToJson(Models.UserProfile user) throws Exception {
        JSONObject obj = new JSONObject();
        obj.put("id", Models.nonEmpty(user.id, ""));
        obj.put("email", Models.nonEmpty(user.email, "").toLowerCase(Locale.US));
        obj.put("name", Models.nonEmpty(user.name, "Kumpi User"));
        String role = Models.nonEmpty(user.role, "buyer");
        obj.put("role", Models.ADMIN_EMAIL.equalsIgnoreCase(user.email) ? "admin" : role);
        obj.put("phone", Models.nonEmpty(user.phone, ""));
        obj.put("whatsapp", Models.nonEmpty(user.whatsapp, ""));
        obj.put("district", Models.nonEmpty(user.district, "Kampala Capital City"));
        obj.put("businessName", Models.nonEmpty(user.businessName, ""));
        obj.put("isVerified", user.isVerified);
        obj.put("joinedDate", Models.nonEmpty(user.joinedDate, Models.formatTodayDate()));
        obj.put("avatarUrl", Models.nonEmpty(user.avatarUrl, ""));
        return obj;
    }

    public static void saveToLocalRegistry(Context ctx, Models.UserProfile user, String password) {
        if (ctx == null) ctx = appContext;
        if (ctx == null || user == null) return;
        try {
            JSONObject obj = userToJson(user);
            if (password != null && !password.isEmpty()) {
                obj.put("password", password);
            } else {
                JSONObject existing = findLocalRegistryRecord(ctx, !Models.nonEmpty(user.email, "").isEmpty() ? user.email : user.phone);
                if (existing != null) {
                    String prevPw = safeOptString(existing, "password", "");
                    if (!prevPw.isEmpty()) obj.put("password", prevPw);
                }
            }
            SharedPreferences.Editor ed = ctx.getSharedPreferences(REG_USERS_PREFS, Context.MODE_PRIVATE).edit();
            String json = obj.toString();
            if (!Models.nonEmpty(user.email, "").isEmpty()) {
                ed.putString("email_" + user.email.trim().toLowerCase(Locale.US), json);
            }
            if (!Models.nonEmpty(user.phone, "").isEmpty()) {
                String digits = user.phone.replaceAll("\\D", "");
                if (digits.length() >= 9) {
                    String tail = digits.substring(digits.length() - 9);
                    ed.putString("phone_" + tail, json);
                }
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
                String digits = clean.replaceAll("\\D", "");
                if (digits.length() >= 9) {
                    String tail = digits.substring(digits.length() - 9);
                    String raw = prefs.getString("phone_" + tail, null);
                    if (raw != null) return new JSONObject(raw);
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private static Models.UserProfile userFromJson(JSONObject obj) {
        if (obj == null) return null;
        Models.UserProfile u = new Models.UserProfile();
        u.id = safeOptString(obj, "id", "");
        u.email = safeOptString(obj, "email", "").toLowerCase(Locale.US);
        u.name = safeOptString(obj, "name", "Kumpi User");
        String role = safeOptString(obj, "role", "buyer");
        u.role = Models.ADMIN_EMAIL.equalsIgnoreCase(u.email) ? "admin" : (role.isEmpty() ? "buyer" : role);
        u.phone = safeOptString(obj, "phone", "");
        u.whatsapp = safeOptString(obj, "whatsapp", "");
        u.district = safeOptString(obj, "district", "Kampala Capital City");
        u.businessName = safeOptStringMulti(obj, "", "businessName", "business_name");
        u.isVerified = safeOptBool(obj, false, "isVerified", "is_verified");
        u.joinedDate = safeOptStringMulti(obj, Models.formatTodayDate(), "joinedDate", "joined_date");
        u.avatarUrl = safeOptStringMulti(obj, "", "avatarUrl", "avatar_url");
        return u;
    }

    public static AccountCheckResult checkAccountExists(Context ctx, String identifier) {
        AccountCheckResult res = new AccountCheckResult();
        if (identifier == null || identifier.trim().isEmpty()) return res;
        String clean = identifier.trim();
        if (clean.equalsIgnoreCase(Models.ADMIN_EMAIL)) {
            res.exists = true;
            res.name = "Admin";
            res.email = Models.ADMIN_EMAIL;
            return res;
        }
        JSONObject local = findLocalRegistryRecord(ctx, clean);
        if (local != null) {
            res.exists = true;
            res.name = safeOptString(local, "name", clean);
            res.email = safeOptString(local, "email", "");
            return res;
        }

        // Check Cloudflare D1 users table
        try {
            String queryParam = clean.contains("@")
                    ? ("email=" + URLEncoder.encode(clean.toLowerCase(Locale.US), "UTF-8"))
                    : ("phone=" + URLEncoder.encode(JjumaPayClient.normalizeUgandaPhone(clean), "UTF-8"));
            JSONObject d1Res = requestD1Json("GET", "?action=user&" + queryParam, null, 3000, 4000);
            JSONObject u = d1Res.optJSONObject("user");
            if (u != null) {
                Models.UserProfile parsed = userFromJson(u);
                res.exists = true;
                res.name = parsed != null && !parsed.name.isEmpty() ? parsed.name : clean;
                res.email = parsed != null ? parsed.email : "";
                if (parsed != null) saveToLocalRegistry(ctx, parsed, null);
                return res;
            }
        } catch (Exception ignored) {
        }

        // Fallback for email: query Firebase Auth createAuthUri
        if (clean.contains("@")) {
            try {
                JSONObject payload = new JSONObject();
                payload.put("identifier", clean.toLowerCase(Locale.US));
                payload.put("continueUri", PRIMARY_WEB_BASE + "/");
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
                        res.email = clean.toLowerCase(Locale.US);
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
        JSONObject req = new JSONObject();
        req.put("email", email.trim());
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
        String cleanEmail = safeOptString(json, "email", email.trim().toLowerCase(Locale.US)).toLowerCase(Locale.US);
        saveAuthTokens(ctx, uid, cleanEmail, idToken, refreshToken);

        Models.UserProfile profile = fetchUserProfile(uid, idToken);
        if (profile == null && !cleanEmail.isEmpty()) {
            profile = fetchUserByEmail(cleanEmail);
            if (profile != null && Models.nonEmpty(profile.id, "").isEmpty()) {
                profile.id = uid;
            }
        }
        if (profile == null) {
            JSONObject local = findLocalRegistryRecord(ctx, cleanEmail);
            if (local != null) {
                profile = userFromJson(local);
                if (profile != null) profile.id = uid;
            }
        }
        if (profile != null) {
            if (deviceDistrict != null && !deviceDistrict.trim().isEmpty() && !deviceDistrict.equalsIgnoreCase(profile.district)) {
                profile.district = deviceDistrict.trim();
            }
            savePersistedUser(ctx, profile);
            saveToLocalRegistry(ctx, profile, password);
            final Models.UserProfile syncCopy = profile;
            new Thread(() -> {
                try { saveUserProfileToD1(syncCopy); } catch (Exception ignored) {}
            }).start();
            return profile;
        }

        Models.UserProfile created = new Models.UserProfile();
        created.id = uid;
        created.email = cleanEmail;
        created.name = cleanEmail.contains("@") ? cleanEmail.substring(0, cleanEmail.indexOf('@')) : "Kumpi User";
        created.role = Models.ADMIN_EMAIL.equalsIgnoreCase(cleanEmail) ? "admin" : "buyer";
        created.district = (deviceDistrict != null && !deviceDistrict.trim().isEmpty()) ? deviceDistrict.trim() : "Kampala Capital City";
        created.joinedDate = Models.formatTodayDate();
        try {
            created.avatarUrl = "https://api.dicebear.com/7.x/initials/svg?seed="
                    + URLEncoder.encode(created.name, "UTF-8") + "&backgroundColor=059669";
        } catch (Exception ignored) {}
        savePersistedUser(ctx, created);
        saveToLocalRegistry(ctx, created, password);
        new Thread(() -> {
            try { saveUserProfileToD1(created); } catch (Exception ignored) {}
        }).start();
        return created;
    }

    public static Models.UserProfile signInWithPhone(Context ctx, String phone, String password, String deviceDistrict) throws Exception {
        String normPhone = JjumaPayClient.normalizeUgandaPhone(phone);

        // 1. Try local registry first
        JSONObject local = findLocalRegistryRecord(ctx, normPhone);
        if (local != null) {
            String savedEmail = safeOptString(local, "email", "");
            String savedPass = safeOptString(local, "password", "");
            if (!savedEmail.isEmpty()) {
                return signIn(ctx, savedEmail, password, deviceDistrict);
            }
            if (!savedPass.isEmpty() && !savedPass.equals(password)) {
                throw new Exception("Incorrect password. Please try again.");
            }
            Models.UserProfile prof = userFromJson(local);
            if (prof != null) {
                if (deviceDistrict != null && !deviceDistrict.trim().isEmpty()) {
                    prof.district = deviceDistrict.trim();
                }
                savePersistedUser(ctx, prof);
                return prof;
            }
        }

        // 2. Lookup phone -> email in Cloudflare D1, then sign in with Firebase Auth
        try {
            String encPhone = URLEncoder.encode(normPhone, "UTF-8");
            JSONObject d1Res = requestD1Json("GET", "?action=user&phone=" + encPhone, null, 4500, 6000);
            JSONObject uObj = d1Res.optJSONObject("user");
            if (uObj != null) {
                Models.UserProfile d1User = userFromJson(uObj);
                if (d1User != null && !d1User.email.isEmpty()) {
                    return signIn(ctx, d1User.email, password, deviceDistrict);
                }
            }
        } catch (Exception authOrD1Err) {
            String msg = authOrD1Err.getMessage() != null ? authOrD1Err.getMessage() : "";
            if (msg.contains("Invalid email or password") || msg.contains("Incorrect password")) {
                throw authOrD1Err;
            }
        }

        throw new Exception("Sign in using your registered Email & Password, or tap Continue with Google.");
    }

    public static Models.UserProfile register(
            Context ctx,
            String name,
            String email,
            String password,
            String phone,
            String district,
            String role
    ) throws Exception {
        return register(ctx, name, email, password, phone, phone, "", district, role);
    }

    public static Models.UserProfile register(
            Context ctx,
            String name,
            String email,
            String password,
            String phone,
            String whatsapp,
            String businessName,
            String district,
            String role
    ) throws Exception {
        JSONObject req = new JSONObject();
        req.put("email", email.trim());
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
        String cleanEmail = email.trim().toLowerCase(Locale.US);
        saveAuthTokens(ctx, uid, cleanEmail, idToken, refreshToken);

        Models.UserProfile profile = new Models.UserProfile();
        profile.id = uid;
        profile.email = cleanEmail;
        profile.name = name.trim().isEmpty() ? "Kumpi User" : name.trim();
        profile.role = Models.ADMIN_EMAIL.equalsIgnoreCase(cleanEmail)
                ? "admin"
                : ("seller".equals(role) ? "seller" : "buyer");
        String normPhone = JjumaPayClient.normalizeUgandaPhone(phone);
        String rawWa = (whatsapp == null || whatsapp.trim().isEmpty()) ? normPhone : JjumaPayClient.normalizeUgandaPhone(whatsapp);
        profile.phone = normPhone;
        profile.whatsapp = rawWa;
        profile.district = (district == null || district.trim().isEmpty()) ? "Kampala Capital City" : district.trim();
        profile.businessName = businessName == null ? "" : businessName.trim();
        profile.isVerified = false;
        profile.joinedDate = Models.formatTodayDate();
        try {
            profile.avatarUrl = "https://api.dicebear.com/7.x/initials/svg?seed="
                    + URLEncoder.encode(profile.name, "UTF-8") + "&backgroundColor=059669";
        } catch (Exception ignored) {
            profile.avatarUrl = "";
        }
        savePersistedUser(ctx, profile);
        saveToLocalRegistry(ctx, profile, password);
        new Thread(() -> {
            try { saveUserProfileToD1(profile); } catch (Exception ignored) {}
        }).start();
        return profile;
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
            res.prefillName = n != null ? n : "";
            res.prefillEmail = e != null ? e : "";
            res.error = "This Google account is not registered yet. Please register first below.";
            return res;
        }

        String uid = uri.getQueryParameter("uid");
        String email = uri.getQueryParameter("email");
        if (uid == null || uid.isEmpty() || email == null || email.isEmpty()) {
            res.error = "Incomplete Google authentication response.";
            return res;
        }

        String cleanEmail = email.trim().toLowerCase(Locale.US);
        String name = uri.getQueryParameter("name");
        String role = uri.getQueryParameter("role");
        String district = uri.getQueryParameter("district");
        String phone = uri.getQueryParameter("phone");
        String whatsapp = uri.getQueryParameter("whatsapp");
        String businessName = uri.getQueryParameter("businessName");
        String verified = uri.getQueryParameter("verified");
        String avatar = uri.getQueryParameter("avatar");
        String idToken = uri.getQueryParameter("idToken");
        String refreshToken = uri.getQueryParameter("refreshToken");

        saveAuthTokens(ctx, uid, cleanEmail, idToken != null ? idToken : "", refreshToken != null ? refreshToken : "");

        Models.UserProfile u = new Models.UserProfile();
        u.id = uid;
        u.email = cleanEmail;
        u.name = (name != null && !name.trim().isEmpty())
                ? name.trim()
                : (cleanEmail.contains("@") ? cleanEmail.substring(0, cleanEmail.indexOf('@')) : "Google User");
        u.role = Models.ADMIN_EMAIL.equalsIgnoreCase(cleanEmail)
                ? "admin"
                : ("seller".equalsIgnoreCase(role) ? "seller" : "buyer");
        u.district = (district != null && !district.trim().isEmpty())
                ? district.trim()
                : (fallbackDistrict != null && !fallbackDistrict.trim().isEmpty() ? fallbackDistrict.trim() : "Kampala Capital City");
        u.phone = Models.nonEmpty(phone, "");
        u.whatsapp = Models.nonEmpty(whatsapp, "");
        u.businessName = Models.nonEmpty(businessName, "");
        u.isVerified = "1".equals(verified) || "true".equalsIgnoreCase(verified);
        u.joinedDate = Models.formatTodayDate();
        u.avatarUrl = Models.nonEmpty(avatar, "");

        savePersistedUser(ctx, u);
        saveToLocalRegistry(ctx, u, null);
        LocationHelper.saveLocation(ctx, u.district, "gps");

        final Models.UserProfile copy = u;
        new Thread(() -> {
            try { saveUserProfileToD1(copy); } catch (Exception ignored) {}
        }).start();
        res.user = u;
        return res;
    }

    public static String resolveApkGoogleAuthBaseUrl() {
        return PRIMARY_WEB_BASE;
    }

    public static void sendPasswordReset(String email) throws Exception {
        JSONObject req = new JSONObject();
        req.put("requestType", "PASSWORD_RESET");
        req.put("email", email.trim());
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
            JSONObject res = requestD1Json("GET", "?action=user&id=" + encId, null, 3500, 5000);
            JSONObject u = res.optJSONObject("user");
            return u != null ? userFromJson(u) : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static Models.UserProfile fetchUserByEmail(String email) {
        if (email == null || email.trim().isEmpty()) return null;
        try {
            String encEmail = URLEncoder.encode(email.trim().toLowerCase(Locale.US), "UTF-8");
            JSONObject res = requestD1Json("GET", "?action=user&email=" + encEmail, null, 3500, 5000);
            JSONObject u = res.optJSONObject("user");
            return u != null ? userFromJson(u) : null;
        } catch (Exception e) {
            return null;
        }
    }

    public static void updateUserProfile(Context ctx, Models.UserProfile user) throws Exception {
        if (user == null || Models.nonEmpty(user.id, "").isEmpty()) {
            throw new Exception("Please sign in before editing your profile.");
        }
        savePersistedUser(ctx, user);
        ensureFreshIdToken(ctx);
        saveUserProfileToD1(user);
    }

    private static void saveUserProfileToD1(Models.UserProfile user) throws Exception {
        JSONObject payload = new JSONObject();
        payload.put("type", "user");
        payload.put("data", userToJson(user));
        requestD1Json("POST", "?action=push-item", payload.toString(), 6000, 8000);
    }

    // ==================== SETTINGS & CATEGORIES (CLOUDFLARE D1) ====================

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
        String notice = safeOptStringMulti(s, "", "heroNotice", "hero_notice");
        if (!notice.isEmpty()) ps.heroNotice = notice;
        JSONObject pkgs = s.optJSONObject("packages");
        if (pkgs == null) {
            String pkgsStr = safeOptString(s, "packages_json", "");
            if (!pkgsStr.isEmpty() && pkgsStr.startsWith("{")) {
                try { pkgs = new JSONObject(pkgsStr); } catch (Exception ignored) {}
            }
        }
        if (pkgs != null) {
            ps.featuredListingFeeUgx = readPkgFee(pkgs, "featured", ps.featuredListingFeeUgx);
            ps.boostedListingFeeUgx = readPkgFee(pkgs, "boosted", ps.boostedListingFeeUgx);
            ps.urgentListingFeeUgx = readPkgFee(pkgs, "urgent", ps.urgentListingFeeUgx);
            ps.businessListingFeeUgx = readPkgFee(pkgs, "business", ps.businessListingFeeUgx);
        }
    }

    private static long readPkgFee(JSONObject pkgs, String key, long def) {
        JSONObject inner = pkgs.optJSONObject(key);
        if (inner == null) return def;
        return safeOptLong(inner, def, "feeUgx", "fee_ugx");
    }

    public static void savePlatformSettings(Models.PlatformSettings ps) throws Exception {
        JSONObject s = new JSONObject();
        s.put("siteName", Models.nonEmpty(ps.siteName, "Kumpi Market Uganda"));
        s.put("standardListingFeeUgx", ps.standardListingFeeUgx);
        s.put("renewalFeeUgx", ps.renewalFeeUgx);
        s.put("standardDurationDays", ps.standardDurationDays);
        s.put("freePostingEnabled", ps.freePostingEnabled);
        s.put("freeRenewalEnabled", ps.freeRenewalEnabled);
        s.put("heroNotice", Models.nonEmpty(ps.heroNotice, ""));
        s.put("updatedAt", Models.formatIsoNow());

        JSONObject pkgs = new JSONObject();
        pkgs.put("standard", pkgFeeObj("standard", "Standard Ad", ps.standardListingFeeUgx, ps.standardDurationDays));
        pkgs.put("renew", pkgFeeObj("renew", "Ad Re-subscription", ps.renewalFeeUgx, ps.standardDurationDays));
        pkgs.put("featured", pkgFeeObj("featured", "Featured Ad", ps.featuredListingFeeUgx, 30));
        pkgs.put("boosted", pkgFeeObj("boosted", "Boosted Ad", ps.boostedListingFeeUgx, 14));
        pkgs.put("urgent", pkgFeeObj("urgent", "Urgent Ad", ps.urgentListingFeeUgx, 14));
        pkgs.put("business", pkgFeeObj("business", "Business Pro Pack", ps.businessListingFeeUgx, 45));
        s.put("packages", pkgs);

        JSONObject body = new JSONObject();
        body.put("type", "settings");
        body.put("data", s);

        requestD1Json("POST", "?action=push-item", body.toString(), 7000, 10000);
        if (appContext != null) {
            appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                    .edit().putString("d1_settings_json", s.toString()).apply();
        }
    }

    private static JSONObject pkgFeeObj(String id, String name, long fee, int days) throws Exception {
        JSONObject f = new JSONObject();
        f.put("id", id);
        f.put("name", name);
        f.put("feeUgx", fee);
        f.put("durationDays", days);
        return f;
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
            }
        } catch (Exception ignored) {
            if (appContext != null) {
                try {
                    String cached = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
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
                            byId.put(id, new Models.CategoryOption(id, name, subs));
                        }
                    }
                } catch (Exception ignored2) {
                }
            }
        }
        return new ArrayList<>(byId.values());
    }

    // ==================== LISTINGS CRUD (CLOUDFLARE D1 + R2) ====================

    private static JSONObject requestD1Json(String method, String pathAndQuery, String jsonBody) throws Exception {
        return requestD1Json(method, pathAndQuery, jsonBody, 7000, 12000);
    }

    private static JSONObject requestD1Json(String method, String pathAndQuery, String jsonBody, int connectMs, int readMs) throws Exception {
        String[] bases = new String[]{PRIMARY_WEB_BASE, ALT_WEB_BASE};
        Exception lastErr = null;
        for (String base : bases) {
            try {
                HttpResp hr = rawRequestWithTimeouts(
                        method,
                        base + "/api/d1" + pathAndQuery,
                        jsonBody,
                        "application/json; charset=UTF-8",
                        null,
                        null,
                        connectMs,
                        readMs
                );
                if (hr.isHtml) {
                    lastErr = new Exception("Server returned an HTML page instead of Cloudflare D1 JSON (" + base + ").");
                    continue;
                }
                if (hr.body == null || hr.body.trim().isEmpty()) {
                    lastErr = new Exception("Empty response from Cloudflare D1 (HTTP " + hr.code + ").");
                    continue;
                }
                JSONObject json = parseJsonObjectSafe(hr.body, "Cloudflare D1");
                if (hr.code >= 200 && hr.code < 300) {
                    if (json.has("configured") && !json.optBoolean("configured", true)) {
                        lastErr = new Exception("Cloudflare D1 is not configured on the server yet.");
                        continue;
                    }
                    if (json.optBoolean("success", false)) {
                        return json;
                    }
                    lastErr = new Exception(safeOptString(json, "error", "Cloudflare D1 request failed."));
                } else {
                    if (json.has("configured") && !json.optBoolean("configured", true)) {
                        lastErr = new Exception("Cloudflare D1 is not configured on the server yet.");
                    } else {
                        lastErr = new Exception(safeOptString(json, "error", "Cloudflare D1 HTTP " + hr.code));
                    }
                }
            } catch (Exception e) {
                lastErr = e;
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

    public static List<String> uploadImagesToCloudflareR2(List<String> images, String prefix) {
        if (images == null || images.isEmpty()) return new ArrayList<>();
        boolean hasDataUri = false;
        for (String img : images) {
            if (img != null && img.startsWith("data:image/")) {
                hasDataUri = true;
                break;
            }
        }
        if (!hasDataUri) return new ArrayList<>(images);

        String[] bases = new String[]{PRIMARY_WEB_BASE, ALT_WEB_BASE};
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
                        null,
                        null,
                        6000,
                        12000
                );
                if (hr.code >= 200 && hr.code < 300 && !hr.isHtml && hr.body != null && !hr.body.isEmpty()) {
                    JSONObject json = parseJsonObjectSafe(hr.body, "Cloudflare R2 Upload");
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
                                    u = ImageLoader.resolveImageUrl(u);
                                }
                                out.add(u);
                            }
                        }
                        if (!out.isEmpty() && ("cloudflare_r2".equals(provider) || !anyDataUri)) {
                            return out;
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return new ArrayList<>(images);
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
            boolean isFree
    ) throws Exception {
        String adId = "ad-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 6);
        String nowIso = Models.formatIsoNow();
        String expIso = Models.formatIsoNowPlusDays(durationDays);
        String cleanPhone = JjumaPayClient.normalizeUgandaPhone(sellerPhone);
        String cleanPayPhone = JjumaPayClient.normalizeUgandaPhone(paymentPhone);
        boolean isPromoted = "featured".equals(packageId) || "boosted".equals(packageId)
                || "urgent".equals(packageId) || "business".equals(packageId) || "spotlight".equals(packageId);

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

        List<String> uploadedImgs = uploadImagesToCloudflareR2(pickedImages, "ad");
        List<String> safeImgs = new ArrayList<>();
        int totalChars = 0;
        if (uploadedImgs != null) {
            for (String img : uploadedImgs) {
                String cleanImg = Models.nonEmpty(img, "");
                if (!cleanImg.isEmpty()) {
                    if (!cleanImg.startsWith("data:") || (totalChars + cleanImg.length()) < 840000) {
                        safeImgs.add(cleanImg);
                        totalChars += cleanImg.length();
                    }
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
        listingObj.put("paymentPhone", ad.paymentPhone);
        listingObj.put("paymentProvider", ad.paymentProvider);
        listingObj.put("isFreeListing", ad.isFreeListing);

        JSONObject body = new JSONObject();
        body.put("listing", listingObj);

        JSONObject res = requestD1Json("POST", "?action=create-listing", body.toString());
        JSONObject savedObj = res.optJSONObject("listing");
        if (savedObj != null) {
            Models.Advertisement parsed = parsePlainListingJson(savedObj);
            if (parsed != null && !parsed.images.isEmpty()) {
                ad.images = parsed.images;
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
            boolean isFree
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

        JSONObject body = new JSONObject();
        body.put("id", ad.id);
        body.put("patch", patch);

        requestD1Json("POST", "?action=update-listing", body.toString());
        ad.status = "active";
        ad.expiresAt = newExp;
        ad.feePaidUgx = updatedFee;
        ad.paymentPhone = normPay;
        ad.paymentProvider = provider;
        ad.isFreeListing = isFree;
        return ad;
    }

    public static void deleteListing(String listingId) throws Exception {
        JSONObject body = new JSONObject();
        body.put("id", listingId);
        requestD1Json("POST", "?action=delete-listing", body.toString());
    }

    // ==================== WANTED REQUESTS (CLOUDFLARE D1) ====================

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
            }
        } catch (Exception ignored) {
            if (appContext != null) {
                try {
                    String cached = appContext.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE)
                            .getString("d1_wanted_json", null);
                    if (cached != null && cached.startsWith("[")) {
                        parseWantedArray(new JSONArray(cached), out);
                    }
                } catch (Exception ignored2) {
                }
            }
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
        return out;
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
            JSONObject res = requestD1Json("GET", "?action=conversations&userId=" + encUid, null, 5000, 7000);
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

    private static void parseConversationsArray(JSONArray arr, String userId, List<Models.Conversation> out) {
        if (arr == null) return;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            Models.Conversation c = new Models.Conversation();
            c.id = safeOptString(o, "id", "");
            if (c.id.isEmpty()) continue;
            c.listingId = safeOptStringMulti(o, "", "listingId", "listing_id");
            c.listingTitle = safeOptStringMulti(o, "Listing Chat", "listingTitle", "listing_title");
            c.listingPrice = safeOptLong(o, 0L, "listingPrice", "listing_price");
            c.buyerId = safeOptStringMulti(o, "", "buyerId", "buyer_id");
            c.buyerName = safeOptStringMulti(o, "Buyer", "buyerName", "buyer_name");
            c.sellerId = safeOptStringMulti(o, "", "sellerId", "seller_id");
            c.sellerName = safeOptStringMulti(o, "Seller", "sellerName", "seller_name");
            c.updatedAt = safeOptStringMulti(o, "", "updatedAt", "updated_at");
            if (userId != null && !userId.equals(c.buyerId) && !userId.equals(c.sellerId)) {
                continue;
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
            out.add(c);
        }
    }

    public static Models.Conversation startOrGetConversation(Models.Advertisement ad, Models.UserProfile buyer) throws Exception {
        List<Models.Conversation> existing = fetchConversationsForUser(buyer.id);
        for (Models.Conversation c : existing) {
            if (ad.id.equals(c.listingId) && buyer.id.equals(c.buyerId)) {
                return c;
            }
        }
        Models.Conversation c = new Models.Conversation();
        c.id = "conv-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 5);
        c.listingId = Models.nonEmpty(ad.id, "");
        c.listingTitle = Models.nonEmpty(ad.title, "Listing Inquiry");
        c.listingPrice = ad.price;
        c.buyerId = Models.nonEmpty(buyer.id, "");
        c.buyerName = Models.nonEmpty(buyer.name, "Buyer");
        c.sellerId = Models.nonEmpty(ad.sellerId, "");
        c.sellerName = Models.nonEmpty(ad.sellerName, "Seller");
        c.updatedAt = Models.formatIsoNow();
        c.messages = new ArrayList<>();
        saveConversation(c);
        return c;
    }

    public static Models.Conversation sendMessage(Models.Conversation conv, Models.UserProfile sender, String text) throws Exception {
        Models.ChatMessage msg = new Models.ChatMessage();
        msg.id = "msg-" + System.currentTimeMillis();
        msg.senderId = Models.nonEmpty(sender.id, "");
        msg.senderName = Models.nonEmpty(sender.name, "User");
        msg.text = text.trim();
        msg.timestamp = Models.formatIsoNow();
        conv.messages.add(msg);
        conv.updatedAt = msg.timestamp;
        saveConversation(conv);
        return conv;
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

        requestD1Json("POST", "?action=push-item", body.toString());
    }

    // ==================== LOCAL BUYER FAVORITES & SAVED SEARCHES ====================

    public static Set<String> getFavoriteIds(Context ctx) {
        Set<String> s = ctx.getSharedPreferences(BUYER_PREFS, Context.MODE_PRIVATE).getStringSet("fav_ids", null);
        return s != null ? new HashSet<>(s) : new HashSet<>();
    }

    public static boolean toggleFavorite(Context ctx, String adId) {
        Set<String> current = getFavoriteIds(ctx);
        boolean added;
        if (current.contains(adId)) {
            current.remove(adId);
            added = false;
        } else {
            current.add(adId);
            added = true;
        }
        ctx.getSharedPreferences(BUYER_PREFS, Context.MODE_PRIVATE).edit().putStringSet("fav_ids", current).apply();
        return added;
    }

    public static List<Models.SavedSearch> getSavedSearches(Context ctx) {
        List<Models.SavedSearch> list = new ArrayList<>();
        try {
            String raw = ctx.getSharedPreferences(BUYER_PREFS, Context.MODE_PRIVATE).getString("saved_searches", "[]");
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
                    .putString("saved_searches", arr.toString()).apply();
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
        return rawRequestWithTimeouts(method, urlString, body, contentType, bearerToken, methodOverride, 8000, 10000);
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
        String targetUrl = appendApiKeyIfGoogle(urlString, API_KEY);
        HttpResp hr = executeSingleHttp(method, targetUrl, body, contentType, bearerToken, methodOverride, connectMs, readMs);
        if ((hr.code == 400 || hr.code == 403)
                && targetUrl.contains("googleapis.com")
                && !API_KEY.equals(FALLBACK_WEB_API_KEY)
                && hr.body != null
                && (hr.body.contains("API_KEY_ANDROID_APP_BLOCKED")
                    || hr.body.contains("API_KEY_INVALID")
                    || hr.body.contains("API key not valid")
                    || hr.body.contains("Requests from this Android client application"))) {
            String fallbackUrl = replaceApiKeyInUrl(targetUrl, FALLBACK_WEB_API_KEY);
            HttpResp retry = executeSingleHttp(method, fallbackUrl, body, contentType, bearerToken, methodOverride, connectMs, readMs);
            if (retry.code >= 200 && retry.code < 300) {
                API_KEY = FALLBACK_WEB_API_KEY;
            }
            return retry;
        }
        return hr;
    }

    private static HttpResp executeSingleHttp(String method, String urlString, String body, String contentType, String bearerToken, String methodOverride, int connectMs, int readMs) throws Exception {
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
                conn.setRequestProperty("X-Android-Package", ANDROID_PACKAGE_NAME);
                conn.setRequestProperty("X-Android-Cert", ANDROID_CERT_SHA1);
                conn.setRequestProperty("X-Firebase-GMPID", MOBILE_SDK_APP_ID);
            }
            if (bearerToken != null && !bearerToken.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + bearerToken);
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
                    throw new Exception("Server returned redirect without destination.");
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
