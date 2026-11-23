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
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

public class FirebaseRestClient {
    private static final String TAG = "KumpiFirebase";
    private static final String DEFAULT_ANDROID_API_KEY = "AIzaSyBJa7XKRfE7MwleW2KTFCdzSbWuQn11rFc";
    private static final String FALLBACK_WEB_API_KEY = "AIzaSyDSro2DcKDIKdWP0pjQySJtSqsn8nT9z0I";
    private static volatile String API_KEY = DEFAULT_ANDROID_API_KEY;
    private static volatile String PROJECT_ID = "deductive-falcon-m3kqt";
    private static volatile String DB_ID = "ai-studio-finditmarketugan-69b2daea-a9a7-4ceb-a3c4-e112e4add806";
    private static volatile String MOBILE_SDK_APP_ID = "1:467310946718:android:f6a5153dafb3801172ce8f";
    private static volatile String STORAGE_BUCKET = "deductive-falcon-m3kqt.firebasestorage.app";
    private static volatile String OAUTH_CLIENT_ID = "467310946718-npua2hpumf1fklg84c7r6716l891ibl2.apps.googleusercontent.com";
    private static volatile String ANDROID_PACKAGE_NAME = "com.kumpimarketuganda.app";
    private static volatile String ANDROID_CERT_SHA1 = "D342B0157AAC6F8555C687D39831C602CC3CD91D";
    private static volatile String FIRESTORE_BASE =
            "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/" + DB_ID + "/documents";
    private static volatile Context appContext = null;
    private static final String PREFS_NAME = "kumpi_firebase_auth";
    private static final String BUYER_PREFS = "kumpi_buyer_local";
    private static final String REG_USERS_PREFS = "kumpi_registered_users";
    private static final String PRIMARY_WEB_BASE = "https://www.kumpimarketuganda.com";
    private static final String FALLBACK_WEB_BASE = "https://ais-pre-5i77vcbtru72el2cnrmkn5-388305781853.europe-west1.run.app";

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
            String p = ctx.getString(R.string.project_id);
            if (p != null && !p.isEmpty()) PROJECT_ID = p;
            String d = ctx.getString(R.string.firebase_database_id);
            if (d != null && !d.isEmpty()) DB_ID = d;
            String a = ctx.getString(R.string.google_app_id);
            if (a != null && !a.isEmpty()) MOBILE_SDK_APP_ID = a;
            String sb = ctx.getString(R.string.google_storage_bucket);
            if (sb != null && !sb.isEmpty()) STORAGE_BUCKET = sb;
            String oc = ctx.getString(R.string.default_web_client_id);
            if (oc != null && !oc.isEmpty()) OAUTH_CLIENT_ID = oc;
            FIRESTORE_BASE = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/" + DB_ID + "/documents";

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

    public static void testFirestoreConnection() {
        try {
            HttpResp hr = jsonRequest("GET", FIRESTORE_BASE + "/settings/platform", null, null, null);
            if (hr.code >= 200 && hr.code < 300) {
                Log.i(TAG, "Firestore connected (" + PROJECT_ID + "/" + DB_ID + ")");
            } else {
                Log.w(TAG, "Firestore check HTTP " + hr.code);
            }
        } catch (Exception e) {
            Log.w(TAG, "Firestore check error: " + e.getMessage());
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
    }

    // ==================== AUTH & PROFILE ====================

    public static void saveAuthTokens(Context ctx, String uid, String email, String idToken, String refreshToken) {
        if (ctx == null) ctx = appContext;
        if (ctx == null) return;
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                .putString("uid", uid)
                .putString("email", email)
                .putString("idToken", idToken)
                .putString("refreshToken", refreshToken)
                .putLong("tokenSavedAt", System.currentTimeMillis())
                .apply();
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
            if (hr.code >= 200 && hr.code < 300 && hr.body != null && !hr.body.isEmpty()) {
                JSONObject json = new JSONObject(hr.body);
                String newIdToken = json.optString("id_token", "");
                String newRefresh = json.optString("refresh_token", refreshToken);
                String newUid = json.optString("user_id", uid);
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
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().clear().apply();
    }

    public static Models.UserProfile restoreSavedSession(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String uid = prefs.getString("uid", null);
        String refreshToken = prefs.getString("refreshToken", null);
        String email = prefs.getString("email", "");
        if (uid == null || refreshToken == null || refreshToken.isEmpty()) return null;

        try {
            String form = "grant_type=refresh_token&refresh_token=" + java.net.URLEncoder.encode(refreshToken, "UTF-8");
            HttpResp hr = rawRequest(
                    "POST",
                    "https://securetoken.googleapis.com/v1/token?key=" + API_KEY,
                    form,
                    "application/x-www-form-urlencoded",
                    null,
                    null
            );
            if (hr.code >= 200 && hr.code < 300) {
                JSONObject json = new JSONObject(hr.body);
                String newIdToken = json.optString("id_token", "");
                String newRefresh = json.optString("refresh_token", refreshToken);
                String newUid = json.optString("user_id", uid);
                if (!newIdToken.isEmpty()) {
                    saveAuthTokens(ctx, newUid, email, newIdToken, newRefresh);
                    Models.UserProfile prof = fetchUserProfile(newUid, newIdToken);
                    if (prof != null) return prof;
                    Models.UserProfile fallback = new Models.UserProfile();
                    fallback.id = newUid;
                    fallback.email = email;
                    fallback.name = email.contains("@") ? email.substring(0, email.indexOf('@')) : "Kumpi User";
                    fallback.role = Models.ADMIN_EMAIL.equalsIgnoreCase(email) ? "admin" : "buyer";
                    return fallback;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    public static void saveToLocalRegistry(Context ctx, Models.UserProfile user, String password) {
        if (ctx == null || user == null) return;
        try {
            JSONObject obj = new JSONObject();
            obj.put("id", user.id);
            obj.put("email", user.email != null ? user.email.trim().toLowerCase() : "");
            obj.put("name", user.name != null ? user.name : "");
            obj.put("role", user.role != null ? user.role : "buyer");
            obj.put("phone", user.phone != null ? user.phone : "");
            obj.put("whatsapp", user.whatsapp != null ? user.whatsapp : "");
            obj.put("district", user.district != null ? user.district : "Kampala Capital City");
            obj.put("businessName", user.businessName != null ? user.businessName : "");
            obj.put("isVerified", user.isVerified);
            obj.put("joinedDate", user.joinedDate != null ? user.joinedDate : Models.formatTodayDate());
            obj.put("avatarUrl", user.avatarUrl != null ? user.avatarUrl : "");
            if (password != null && !password.isEmpty()) {
                obj.put("password", password);
            }
            SharedPreferences.Editor ed = ctx.getSharedPreferences(REG_USERS_PREFS, Context.MODE_PRIVATE).edit();
            String json = obj.toString();
            if (user.email != null && !user.email.trim().isEmpty()) {
                ed.putString("email_" + user.email.trim().toLowerCase(), json);
            }
            if (user.phone != null) {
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
                String raw = prefs.getString("email_" + clean.toLowerCase(), null);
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
        u.id = obj.optString("id", "");
        u.email = obj.optString("email", "").toLowerCase();
        u.name = obj.optString("name", "Kumpi User");
        String role = obj.optString("role", "buyer");
        u.role = Models.ADMIN_EMAIL.equalsIgnoreCase(u.email) ? "admin" : (role.isEmpty() ? "buyer" : role);
        u.phone = obj.optString("phone", "");
        u.whatsapp = obj.optString("whatsapp", "");
        u.district = obj.optString("district", "Kampala Capital City");
        if (u.district.isEmpty()) u.district = "Kampala Capital City";
        u.businessName = obj.optString("businessName", "");
        u.isVerified = obj.optBoolean("isVerified", false);
        u.joinedDate = obj.optString("joinedDate", Models.formatTodayDate());
        u.avatarUrl = obj.optString("avatarUrl", "");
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
            res.name = local.optString("name", clean);
            res.email = local.optString("email", "");
            return res;
        }
        try {
            JSONObject payload = new JSONObject();
            if (clean.contains("@")) {
                payload.put("email", clean.toLowerCase());
            } else {
                payload.put("phone", clean);
            }
            HttpResp hr = rawRequestWithTimeouts(
                    "POST",
                    PRIMARY_WEB_BASE + "/api/auth/check-registered",
                    payload.toString(),
                    "application/json; charset=UTF-8",
                    null,
                    null,
                    2500,
                    2500
            );
            if (hr.code >= 200 && hr.code < 300 && hr.body != null && !hr.body.isEmpty()) {
                JSONObject json = new JSONObject(hr.body);
                if (json.optBoolean("registered", false)) {
                    res.exists = true;
                    JSONObject u = json.optJSONObject("user");
                    if (u != null) {
                        res.name = u.optString("name", clean);
                        res.email = u.optString("email", "");
                        saveToLocalRegistry(ctx, userFromJson(u), null);
                    } else {
                        res.name = clean;
                    }
                    return res;
                }
            }
        } catch (Exception ignored) {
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
        JSONObject json = new JSONObject(hr.body);
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception(parseFirebaseError(json, "Sign-in failed. Check email and password."));
        }
        String uid = json.getString("localId");
        String idToken = json.getString("idToken");
        String refreshToken = json.optString("refreshToken", "");
        String cleanEmail = json.optString("email", email.trim().toLowerCase()).toLowerCase();
        saveAuthTokens(ctx, uid, cleanEmail, idToken, refreshToken);

        Models.UserProfile profile = fetchUserProfile(uid, idToken);
        if (profile == null) {
            JSONObject local = findLocalRegistryRecord(ctx, cleanEmail);
            if (local != null) {
                profile = userFromJson(local);
                profile.id = uid;
            }
        }
        if (profile != null) {
            if (deviceDistrict != null && !deviceDistrict.trim().isEmpty() && !deviceDistrict.equalsIgnoreCase(profile.district)) {
                profile.district = deviceDistrict.trim();
                final Models.UserProfile updatedCopy = profile;
                final String tok = idToken;
                new Thread(() -> {
                    try { saveUserProfile(updatedCopy, tok); } catch (Exception ignored) {}
                }).start();
            }
            saveToLocalRegistry(ctx, profile, password);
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
        saveToLocalRegistry(ctx, created, password);
        final String tok = idToken;
        new Thread(() -> {
            try { saveUserProfile(created, tok); } catch (Exception ignored) {}
        }).start();
        return created;
    }

    public static Models.UserProfile signInWithPhone(Context ctx, String phone, String password, String deviceDistrict) throws Exception {
        String normPhone = JjumaPayClient.normalizeUgandaPhone(phone);
        try {
            JSONObject payload = new JSONObject();
            payload.put("identifier", normPhone);
            payload.put("password", password);
            if (deviceDistrict != null && !deviceDistrict.trim().isEmpty()) {
                payload.put("district", deviceDistrict.trim());
            }
            HttpResp hr = rawRequestWithTimeouts(
                    "POST",
                    PRIMARY_WEB_BASE + "/api/auth/login",
                    payload.toString(),
                    "application/json; charset=UTF-8",
                    null,
                    null,
                    3500,
                    4000
            );
            if (hr.code >= 200 && hr.code < 300 && hr.body != null && !hr.body.isEmpty()) {
                JSONObject json = new JSONObject(hr.body);
                JSONObject uObj = json.optJSONObject("user");
                if (uObj != null) {
                    Models.UserProfile prof = userFromJson(uObj);
                    if (prof.email != null && !prof.email.isEmpty()) {
                        try {
                            return signIn(ctx, prof.email, password, deviceDistrict);
                        } catch (Exception ignored) {}
                    }
                    saveAuthTokens(ctx, prof.id, prof.email, "", "");
                    saveToLocalRegistry(ctx, prof, password);
                    return prof;
                }
            } else if (hr.code == 401) {
                throw new Exception("Incorrect password. Please try again.");
            }
        } catch (Exception netOrAuthErr) {
            if ("Incorrect password. Please try again.".equals(netOrAuthErr.getMessage())) {
                throw netOrAuthErr;
            }
        }

        JSONObject local = findLocalRegistryRecord(ctx, normPhone);
        if (local != null) {
            String savedEmail = local.optString("email", "");
            String savedPass = local.optString("password", "");
            if (!savedEmail.isEmpty()) {
                return signIn(ctx, savedEmail, password, deviceDistrict);
            }
            if (!savedPass.isEmpty() && !savedPass.equals(password)) {
                throw new Exception("Incorrect password. Please try again.");
            }
            Models.UserProfile prof = userFromJson(local);
            if (deviceDistrict != null && !deviceDistrict.trim().isEmpty()) {
                prof.district = deviceDistrict.trim();
            }
            saveAuthTokens(ctx, prof.id, prof.email, "", "");
            return prof;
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
        JSONObject json = new JSONObject(hr.body);
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception(parseFirebaseError(json, "Could not create account."));
        }
        String uid = json.getString("localId");
        String idToken = json.getString("idToken");
        String refreshToken = json.optString("refreshToken", "");
        String cleanEmail = email.trim().toLowerCase();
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
        saveToLocalRegistry(ctx, profile, password);
        final String tok = idToken;
        new Thread(() -> {
            try { saveUserProfile(profile, tok); } catch (Exception ignored) {}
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

        String cleanEmail = email.trim().toLowerCase();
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
        u.phone = phone != null ? phone : "";
        u.whatsapp = whatsapp != null ? whatsapp : "";
        u.businessName = businessName != null ? businessName : "";
        u.isVerified = "1".equals(verified) || "true".equalsIgnoreCase(verified);
        u.joinedDate = Models.formatTodayDate();
        u.avatarUrl = avatar != null ? avatar : "";

        saveToLocalRegistry(ctx, u, null);
        LocationHelper.saveLocation(ctx, u.district, "gps");

        if (idToken != null && !idToken.isEmpty()) {
            final Models.UserProfile copy = u;
            final String tok = idToken;
            new Thread(() -> {
                try { saveUserProfile(copy, tok); } catch (Exception ignored) {}
            }).start();
        }
        res.user = u;
        return res;
    }

    public static String resolveApkGoogleAuthBaseUrl() {
        try {
            HttpResp hr = rawRequestWithTimeouts(
                    "GET",
                    PRIMARY_WEB_BASE + "/version.json?t=" + (System.currentTimeMillis() / 60000L),
                    null,
                    "application/json",
                    null,
                    null,
                    1500,
                    1500
            );
            if (hr.code >= 200 && hr.code < 300 && hr.body != null && !hr.body.isEmpty()) {
                JSONObject json = new JSONObject(hr.body);
                if (json.optBoolean("apkGoogleAuth", false)) {
                    return PRIMARY_WEB_BASE;
                }
            }
        } catch (Exception ignored) {
        }
        return FALLBACK_WEB_BASE;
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
        JSONObject json = new JSONObject(hr.body);
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception(parseFirebaseError(json, "Could not send password reset email."));
        }
    }

    public static Models.UserProfile fetchUserProfile(String uid, String idToken) {
        try {
            HttpResp hr = jsonRequest("GET", FIRESTORE_BASE + "/users/" + uid, null, idToken, null);
            if (hr.code < 200 || hr.code >= 300) return null;
            JSONObject doc = new JSONObject(hr.body);
            JSONObject fields = doc.optJSONObject("fields");
            if (fields == null) return null;
            Models.UserProfile u = new Models.UserProfile();
            u.id = uid;
            u.email = getStr(fields, "email");
            u.name = getStr(fields, "name");
            String r = getStr(fields, "role");
            u.role = Models.ADMIN_EMAIL.equalsIgnoreCase(u.email) ? "admin" : (r.isEmpty() ? "buyer" : r);
            u.phone = getStr(fields, "phone");
            u.whatsapp = getStr(fields, "whatsapp");
            u.district = getStr(fields, "district");
            if (u.district.isEmpty()) u.district = "Kampala Capital City";
            u.businessName = getStr(fields, "businessName");
            u.isVerified = getBool(fields, "isVerified", false);
            u.joinedDate = getStr(fields, "joinedDate");
            u.avatarUrl = getStr(fields, "avatarUrl");
            return u;
        } catch (Exception e) {
            return null;
        }
    }

    public static void updateUserProfile(Context ctx, Models.UserProfile user) throws Exception {
        String idToken = ensureFreshIdToken(ctx);
        if (idToken == null || idToken.isEmpty()) {
            throw new Exception("Session expired. Sign out and sign in again to edit profile.");
        }
        try {
            saveUserProfile(user, idToken);
        } catch (Exception e) {
            // Force refresh once and retry in case token was revoked/expired early
            SharedPreferences prefs = (ctx != null ? ctx : appContext).getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putLong("tokenSavedAt", 0L).apply();
            String fresh = ensureFreshIdToken(ctx);
            if (fresh != null && !fresh.isEmpty() && !fresh.equals(idToken)) {
                saveUserProfile(user, fresh);
            } else {
                throw e;
            }
        }
    }

    private static void saveUserProfile(Models.UserProfile user, String idToken) throws Exception {
        JSONObject fields = new JSONObject();
        fields.put("id", strVal(user.id));
        fields.put("email", strVal(user.email.trim().toLowerCase()));
        fields.put("name", strVal(user.name.trim()));
        fields.put("role", strVal(user.role));
        fields.put("phone", strVal(user.phone));
        fields.put("whatsapp", strVal(user.whatsapp));
        fields.put("district", strVal(user.district));
        fields.put("businessName", strVal(user.businessName));
        fields.put("isVerified", boolVal(user.isVerified));
        fields.put("joinedDate", strVal(user.joinedDate));
        fields.put("avatarUrl", strVal(user.avatarUrl));

        JSONObject body = new JSONObject();
        body.put("fields", fields);

        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + "/users/" + user.id, body.toString(), idToken, "PATCH");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception("Failed to save user profile (HTTP " + hr.code + ")");
        }
    }

    // ==================== SETTINGS & CATEGORIES ====================

    public static Models.PlatformSettings fetchPlatformSettings() {
        Models.PlatformSettings ps = new Models.PlatformSettings();
        try {
            HttpResp hr = jsonRequest("GET", FIRESTORE_BASE + "/settings/platform", null, null, null);
            if (hr.code >= 200 && hr.code < 300) {
                JSONObject doc = new JSONObject(hr.body);
                JSONObject f = doc.optJSONObject("fields");
                if (f != null) {
                    String site = getStr(f, "siteName");
                    if (!site.isEmpty()) ps.siteName = site;
                    ps.standardListingFeeUgx = getLong(f, "standardListingFeeUgx", 5000L);
                    ps.renewalFeeUgx = getLong(f, "renewalFeeUgx", 2000L);
                    ps.standardDurationDays = (int) getLong(f, "standardDurationDays", 30L);
                    ps.freePostingEnabled = getBool(f, "freePostingEnabled", false);
                    ps.freeRenewalEnabled = getBool(f, "freeRenewalEnabled", false);
                    String notice = getStr(f, "heroNotice");
                    if (!notice.isEmpty()) ps.heroNotice = notice;
                    JSONObject pkgs = f.optJSONObject("packages");
                    if (pkgs != null && pkgs.has("mapValue")) {
                        JSONObject pkFields = pkgs.getJSONObject("mapValue").optJSONObject("fields");
                        if (pkFields != null) {
                            ps.featuredListingFeeUgx = getNestedPkgFee(pkFields, "featured", 15000L);
                            ps.boostedListingFeeUgx = getNestedPkgFee(pkFields, "boosted", 10000L);
                            ps.urgentListingFeeUgx = getNestedPkgFee(pkFields, "urgent", 8000L);
                            ps.businessListingFeeUgx = getNestedPkgFee(pkFields, "business", 35000L);
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return ps;
    }

    private static long getNestedPkgFee(JSONObject pkFields, String key, long def) {
        try {
            if (pkFields.has(key)) {
                JSONObject inner = pkFields.getJSONObject(key).getJSONObject("mapValue").optJSONObject("fields");
                if (inner != null) return getLong(inner, "feeUgx", def);
            }
        } catch (Exception ignored) {
        }
        return def;
    }

    public static void savePlatformSettings(Models.PlatformSettings ps) throws Exception {
        JSONObject fields = new JSONObject();
        fields.put("siteName", strVal(ps.siteName));
        fields.put("standardListingFeeUgx", intVal(ps.standardListingFeeUgx));
        fields.put("renewalFeeUgx", intVal(ps.renewalFeeUgx));
        fields.put("standardDurationDays", intVal(ps.standardDurationDays));
        fields.put("freePostingEnabled", boolVal(ps.freePostingEnabled));
        fields.put("freeRenewalEnabled", boolVal(ps.freeRenewalEnabled));
        fields.put("heroNotice", strVal(ps.heroNotice));

        JSONObject pkFields = new JSONObject();
        pkFields.put("standard", pkgFeeMap("standard", "Standard Ad", ps.standardListingFeeUgx, ps.standardDurationDays));
        pkFields.put("renew", pkgFeeMap("renew", "Ad Re-subscription", ps.renewalFeeUgx, ps.standardDurationDays));
        pkFields.put("featured", pkgFeeMap("featured", "Featured Ad", ps.featuredListingFeeUgx, 30));
        pkFields.put("boosted", pkgFeeMap("boosted", "Boosted Ad", ps.boostedListingFeeUgx, 14));
        pkFields.put("urgent", pkgFeeMap("urgent", "Urgent Ad", ps.urgentListingFeeUgx, 14));
        pkFields.put("business", pkgFeeMap("business", "Business Pro Pack", ps.businessListingFeeUgx, 45));
        fields.put("packages", new JSONObject().put("mapValue", new JSONObject().put("fields", pkFields)));

        String mask = "updateMask.fieldPaths=siteName&updateMask.fieldPaths=standardListingFeeUgx"
                + "&updateMask.fieldPaths=renewalFeeUgx&updateMask.fieldPaths=standardDurationDays"
                + "&updateMask.fieldPaths=freePostingEnabled&updateMask.fieldPaths=freeRenewalEnabled"
                + "&updateMask.fieldPaths=heroNotice&updateMask.fieldPaths=packages";
        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + "/settings/platform?" + mask,
                new JSONObject().put("fields", fields).toString(), null, "PATCH");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception("Failed to save platform settings (HTTP " + hr.code + ")");
        }
    }

    private static JSONObject pkgFeeMap(String id, String name, long fee, int days) throws Exception {
        JSONObject f = new JSONObject();
        f.put("id", strVal(id));
        f.put("name", strVal(name));
        f.put("feeUgx", intVal(fee));
        f.put("durationDays", intVal(days));
        return new JSONObject().put("mapValue", new JSONObject().put("fields", f));
    }

    private static List<JSONObject> runCollectionQuery(String collectionId, int limit) throws Exception {
        JSONObject fromEntry = new JSONObject().put("collectionId", collectionId);
        JSONObject sq = new JSONObject()
                .put("from", new JSONArray().put(fromEntry))
                .put("limit", limit);
        JSONObject payload = new JSONObject().put("structuredQuery", sq);

        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + ":runQuery", payload.toString(), null, null);
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception("Firestore query failed for " + collectionId + " (HTTP " + hr.code + ")");
        }
        List<JSONObject> docs = new ArrayList<>();
        String trimmed = hr.body == null ? "" : hr.body.trim();
        if (trimmed.startsWith("[")) {
            JSONArray arr = new JSONArray(trimmed);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item != null && item.has("document")) {
                    JSONObject doc = item.optJSONObject("document");
                    if (doc != null) docs.add(doc);
                }
            }
        }
        return docs;
    }

    public static List<Models.CategoryOption> fetchCategories() {
        List<Models.CategoryOption> out = new ArrayList<>();
        out.add(Models.DEFAULT_CATEGORIES.get(0));
        try {
            List<JSONObject> docs = runCollectionQuery("categories", 60);
            for (JSONObject doc : docs) {
                JSONObject f = doc.optJSONObject("fields");
                if (f == null) continue;
                String id = getStr(f, "id");
                String name = getStr(f, "name");
                List<String> subs = getStrArray(f, "subcategories");
                if (!id.isEmpty() && !name.isEmpty()) {
                    out.add(new Models.CategoryOption(id, name, subs));
                }
            }
        } catch (Exception ignored) {
        }
        return out.size() > 1 ? out : new ArrayList<>(Models.DEFAULT_CATEGORIES);
    }

    // ==================== LISTINGS CRUD (CLOUDFLARE D1 + R2) ====================

    private static final String CACHE_PREFS = "kumpi_listings_cache";

    private static JSONObject requestD1Json(String method, String pathAndQuery, String jsonBody) throws Exception {
        String[] bases = new String[]{PRIMARY_WEB_BASE, FALLBACK_WEB_BASE};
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
                        7000,
                        12000
                );
                if (hr.code >= 200 && hr.code < 300 && hr.body != null && !hr.body.isEmpty()) {
                    JSONObject json = new JSONObject(hr.body);
                    if (json.has("configured") && !json.optBoolean("configured", true)) {
                        lastErr = new Exception("Cloudflare D1 not configured on " + base);
                        continue;
                    }
                    if (json.optBoolean("success", false)) {
                        return json;
                    }
                    lastErr = new Exception(json.optString("error", "D1 request failed on " + base));
                } else {
                    lastErr = new Exception("D1 HTTP " + hr.code + " on " + base);
                }
            } catch (Exception e) {
                lastErr = e;
            }
        }
        throw (lastErr != null ? lastErr : new Exception("Unable to reach Cloudflare D1 API"));
    }

    private static Models.Advertisement parsePlainListingJson(JSONObject o) {
        if (o == null) return null;
        Models.Advertisement ad = new Models.Advertisement();
        ad.id = o.optString("id", "");
        if (ad.id.isEmpty()) return null;
        ad.sellerId = o.optString("sellerId", "");
        ad.sellerName = o.optString("sellerName", "");
        ad.sellerPhone = o.optString("sellerPhone", "");
        ad.sellerWhatsapp = o.optString("sellerWhatsapp", "");
        ad.sellerVerified = o.optBoolean("sellerVerified", false);
        ad.categoryId = o.optString("categoryId", "");
        ad.categoryName = o.optString("categoryName", "");
        ad.subcategory = o.optString("subcategory", "");
        ad.title = o.optString("title", "");
        ad.description = o.optString("description", "");
        ad.price = o.optLong("price", 0L);
        ad.priceType = o.optString("priceType", "negotiable");
        if (ad.priceType.isEmpty()) ad.priceType = "negotiable";
        ad.condition = o.optString("condition", "used_good");
        if (ad.condition.isEmpty()) ad.condition = "used_good";
        ad.district = o.optString("district", "Kampala Capital City");
        if (ad.district.isEmpty()) ad.district = "Kampala Capital City";
        ad.town = o.optString("town", "");
        List<String> imgs = new ArrayList<>();
        JSONArray imgArr = o.optJSONArray("images");
        if (imgArr != null) {
            for (int i = 0; i < imgArr.length(); i++) {
                String u = imgArr.optString(i, "");
                if (!u.isEmpty()) imgs.add(u);
            }
        }
        ad.images = imgs;
        ad.status = o.optString("status", "active");
        if (ad.status.isEmpty()) ad.status = "active";
        ad.packageId = o.optString("packageId", "standard");
        ad.feePaidUgx = o.optLong("feePaidUgx", 0L);
        ad.viewsCount = o.optLong("viewsCount", 0L);
        ad.phoneClicksCount = o.optLong("phoneClicksCount", 0L);
        ad.whatsappClicksCount = o.optLong("whatsappClicksCount", 0L);
        ad.favoritesCount = o.optLong("favoritesCount", 0L);
        ad.createdAt = o.optString("createdAt", "");
        ad.expiresAt = o.optString("expiresAt", "");
        ad.isPromoted = o.optBoolean("isPromoted", false);
        ad.paymentPhone = o.optString("paymentPhone", "");
        ad.paymentProvider = o.optString("paymentProvider", "");
        ad.isFreeListing = o.optBoolean("isFreeListing", false);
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
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                Models.Advertisement ad = parsePlainListingJson(o);
                if (ad != null) list.add(ad);
            }
        }
        return sortValidAds(list);
    }

    private static List<Models.Advertisement> parseAndSortListings(List<JSONObject> docs) {
        List<Models.Advertisement> list = new ArrayList<>();
        for (JSONObject doc : docs) {
            Models.Advertisement ad = parseListingDoc(doc);
            if (ad != null) list.add(ad);
        }
        return sortValidAds(list);
    }

    public static List<Models.Advertisement> loadCachedListings(Context ctx) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(CACHE_PREFS, Context.MODE_PRIVATE);
            String d1Raw = prefs.getString("d1_listings_json", null);
            if (d1Raw != null && !d1Raw.isEmpty()) {
                return parseAndSortPlainListings(new JSONArray(d1Raw));
            }
            String raw = prefs.getString("docs_json", null);
            if (raw == null || raw.isEmpty()) return new ArrayList<>();
            JSONArray arr = new JSONArray(raw);
            List<JSONObject> docs = new ArrayList<>();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o != null) docs.add(o);
            }
            return parseAndSortListings(docs);
        } catch (Exception ignored) {
            return new ArrayList<>();
        }
    }

    public static List<Models.Advertisement> fetchListingsAndCache(Context ctx) throws Exception {
        JSONObject res = requestD1Json("GET", "?action=listings", null);
        JSONArray arr = res.optJSONArray("listings");
        if (arr == null) arr = new JSONArray();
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
        return parseAndSortPlainListings(arr);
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

        String[] bases = new String[]{PRIMARY_WEB_BASE, FALLBACK_WEB_BASE};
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
                        5000,
                        10000
                );
                if (hr.code >= 200 && hr.code < 300 && hr.body != null && !hr.body.isEmpty()) {
                    JSONObject json = new JSONObject(hr.body);
                    String provider = json.optString("provider", "");
                    JSONArray urlsArr = json.optJSONArray("urls");
                    if (urlsArr != null && urlsArr.length() > 0) {
                        List<String> out = new ArrayList<>();
                        boolean anyDataUri = false;
                        for (int i = 0; i < urlsArr.length(); i++) {
                            String u = urlsArr.optString(i, "");
                            if (!u.isEmpty()) {
                                if (u.startsWith("data:image/")) {
                                    anyDataUri = true;
                                }
                                if (u.startsWith("/")) {
                                    u = base + u;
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
        ad.sellerId = seller != null ? seller.id : ("guest-" + cleanPhone.replaceAll("\\D", ""));
        ad.sellerName = (seller != null && !seller.name.trim().isEmpty()) ? seller.name : "Kumpi Seller";
        ad.sellerPhone = cleanPhone;
        ad.sellerWhatsapp = (seller != null && !seller.whatsapp.trim().isEmpty()) ? seller.whatsapp : cleanPhone;
        ad.sellerVerified = seller != null && seller.isVerified;
        ad.categoryId = category.id;
        ad.categoryName = category.name;
        ad.subcategory = (subcategory != null && !subcategory.isEmpty()) ? subcategory : category.getDefaultSubcategory();
        ad.title = title.trim();
        ad.description = description.trim();
        ad.price = priceUgx;
        ad.priceType = (priceType != null && !priceType.isEmpty()) ? priceType : "negotiable";
        ad.condition = (condition != null && !condition.isEmpty()) ? condition : "used_good";
        ad.district = district;
        ad.town = district;

        List<String> uploadedImgs = uploadImagesToCloudflareR2(pickedImages, "ad");
        List<String> safeImgs = new ArrayList<>();
        int totalChars = 0;
        if (uploadedImgs != null) {
            for (String img : uploadedImgs) {
                if (img != null && !img.isEmpty()) {
                    if (!img.startsWith("data:") || (totalChars + img.length()) < 840000) {
                        safeImgs.add(img);
                        totalChars += img.length();
                    }
                }
            }
        }
        if (safeImgs.isEmpty()) {
            safeImgs.add("https://www.kumpimarketuganda.com/pwa-512x512.png");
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

    // ==================== WANTED REQUESTS ====================

    public static List<Models.WantedRequest> fetchWantedRequests() {
        List<Models.WantedRequest> out = new ArrayList<>();
        try {
            List<JSONObject> docs = runCollectionQuery("wanted_requests", 120);
            for (JSONObject doc : docs) {
                JSONObject f = doc.optJSONObject("fields");
                if (f == null) continue;
                String path = doc.optString("name", "");
                String docId = path.contains("/") ? path.substring(path.lastIndexOf('/') + 1) : "";
                Models.WantedRequest wr = new Models.WantedRequest();
                wr.id = getStr(f, "id");
                if (wr.id.isEmpty()) wr.id = docId;
                wr.buyerId = getStr(f, "buyerId");
                wr.buyerName = getStr(f, "buyerName");
                wr.buyerPhone = getStr(f, "buyerPhone");
                wr.buyerWhatsapp = getStr(f, "buyerWhatsapp");
                wr.title = getStr(f, "title");
                wr.description = getStr(f, "description");
                wr.categoryId = getStr(f, "categoryId");
                wr.categoryName = getStr(f, "categoryName");
                wr.district = getStr(f, "district");
                if (wr.district.isEmpty()) wr.district = "Kampala Capital City";
                wr.budgetUgx = getLong(f, "budgetUgx", 0L);
                wr.status = getStr(f, "status");
                if (wr.status.isEmpty()) wr.status = "active";
                wr.createdAt = getStr(f, "createdAt");
                wr.responsesCount = getLong(f, "responsesCount", 0L);
                out.add(wr);
            }
        } catch (Exception ignored) {
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
        return out;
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
        wr.buyerId = buyer != null ? buyer.id : ("guest-" + cleanPhone.replaceAll("\\D", ""));
        wr.buyerName = (buyer != null && !buyer.name.isEmpty()) ? buyer.name : "Kumpi Buyer";
        wr.buyerPhone = cleanPhone;
        wr.buyerWhatsapp = cleanPhone;
        wr.title = title.trim();
        wr.description = description.trim();
        wr.categoryId = cat.id;
        wr.categoryName = cat.name;
        wr.district = district;
        wr.budgetUgx = budgetUgx;
        wr.status = "active";
        wr.createdAt = Models.formatIsoNow();
        wr.responsesCount = 0L;

        JSONObject fields = new JSONObject();
        fields.put("id", strVal(wr.id));
        fields.put("buyerId", strVal(wr.buyerId));
        fields.put("buyerName", strVal(wr.buyerName));
        fields.put("buyerPhone", strVal(wr.buyerPhone));
        fields.put("buyerWhatsapp", strVal(wr.buyerWhatsapp));
        fields.put("title", strVal(wr.title));
        fields.put("description", strVal(wr.description));
        fields.put("categoryId", strVal(wr.categoryId));
        fields.put("categoryName", strVal(wr.categoryName));
        fields.put("district", strVal(wr.district));
        fields.put("budgetUgx", intVal(wr.budgetUgx));
        fields.put("status", strVal(wr.status));
        fields.put("createdAt", strVal(wr.createdAt));
        fields.put("responsesCount", intVal(0L));

        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + "/wanted_requests/" + wr.id,
                new JSONObject().put("fields", fields).toString(), null, "PATCH");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception("Failed to post buyer request (HTTP " + hr.code + ")");
        }
        return wr;
    }

    public static void updateWantedStatus(String id, String status) throws Exception {
        JSONObject fields = new JSONObject().put("status", strVal(status));
        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + "/wanted_requests/" + id + "?updateMask.fieldPaths=status",
                new JSONObject().put("fields", fields).toString(), null, "PATCH");
        if (hr.code < 200 || hr.code >= 300) throw new Exception("Failed to update status.");
    }

    public static void deleteWantedRequest(String id) throws Exception {
        HttpResp hr = jsonRequest("DELETE", FIRESTORE_BASE + "/wanted_requests/" + id, null, null, null);
        if (hr.code < 200 || hr.code >= 300) throw new Exception("Delete failed.");
    }

    // ==================== REPORTS ====================

    public static List<Models.ListingReport> fetchReports() {
        List<Models.ListingReport> out = new ArrayList<>();
        try {
            List<JSONObject> docs = runCollectionQuery("reports", 100);
            for (JSONObject doc : docs) {
                JSONObject f = doc.optJSONObject("fields");
                if (f == null) continue;
                Models.ListingReport r = new Models.ListingReport();
                r.id = getStr(f, "id");
                r.listingId = getStr(f, "listingId");
                r.listingTitle = getStr(f, "listingTitle");
                r.reporterId = getStr(f, "reporterId");
                r.reporterName = getStr(f, "reporterName");
                r.reason = getStr(f, "reason");
                r.details = getStr(f, "details");
                r.status = getStr(f, "status");
                if (r.status.isEmpty()) r.status = "pending";
                r.createdAt = getStr(f, "createdAt");
                out.add(r);
            }
        } catch (Exception ignored) {
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.createdAt), Models.parseIsoMillis(a.createdAt)));
        return out;
    }

    public static void createReport(Models.Advertisement ad, Models.UserProfile reporter, String reason, String details) throws Exception {
        String id = "rep-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 5);
        JSONObject fields = new JSONObject();
        fields.put("id", strVal(id));
        fields.put("listingId", strVal(ad.id));
        fields.put("listingTitle", strVal(ad.title));
        fields.put("reporterId", strVal(reporter != null ? reporter.id : "guest"));
        fields.put("reporterName", strVal(reporter != null ? reporter.name : "Android User"));
        fields.put("reason", strVal(reason));
        fields.put("details", strVal(details.trim()));
        fields.put("status", strVal("pending"));
        fields.put("createdAt", strVal(Models.formatIsoNow()));

        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + "/reports/" + id,
                new JSONObject().put("fields", fields).toString(), null, "PATCH");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception("Unable to submit report (HTTP " + hr.code + ")");
        }
    }

    public static void updateReportStatus(String reportId, String status) throws Exception {
        JSONObject fields = new JSONObject().put("status", strVal(status));
        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + "/reports/" + reportId + "?updateMask.fieldPaths=status",
                new JSONObject().put("fields", fields).toString(), null, "PATCH");
        if (hr.code < 200 || hr.code >= 300) throw new Exception("Failed to update report status.");
    }

    // ==================== CONVERSATIONS / IN-APP CHAT ====================

    public static List<Models.Conversation> fetchConversationsForUser(String userId) {
        List<Models.Conversation> out = new ArrayList<>();
        if (userId == null || userId.isEmpty()) return out;
        try {
            List<JSONObject> docs = runCollectionQuery("conversations", 120);
            for (JSONObject doc : docs) {
                Models.Conversation c = parseConversationDoc(doc);
                if (c == null) continue;
                if (userId.equals(c.buyerId) || userId.equals(c.sellerId)) {
                    out.add(c);
                }
            }
        } catch (Exception ignored) {
        }
        Collections.sort(out, (a, b) -> Long.compare(Models.parseIsoMillis(b.updatedAt), Models.parseIsoMillis(a.updatedAt)));
        return out;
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
        c.listingId = ad.id;
        c.listingTitle = ad.title;
        c.listingPrice = ad.price;
        c.buyerId = buyer.id;
        c.buyerName = buyer.name;
        c.sellerId = ad.sellerId;
        c.sellerName = ad.sellerName;
        c.updatedAt = Models.formatIsoNow();
        c.messages = new ArrayList<>();
        saveConversation(c);
        return c;
    }

    public static Models.Conversation sendMessage(Models.Conversation conv, Models.UserProfile sender, String text) throws Exception {
        Models.ChatMessage msg = new Models.ChatMessage();
        msg.id = "msg-" + System.currentTimeMillis();
        msg.senderId = sender.id;
        msg.senderName = sender.name;
        msg.text = text.trim();
        msg.timestamp = Models.formatIsoNow();
        conv.messages.add(msg);
        conv.updatedAt = msg.timestamp;
        saveConversation(conv);
        return conv;
    }

    private static void saveConversation(Models.Conversation c) throws Exception {
        JSONObject fields = new JSONObject();
        fields.put("id", strVal(c.id));
        fields.put("listingId", strVal(c.listingId));
        fields.put("listingTitle", strVal(c.listingTitle));
        fields.put("listingPrice", intVal(c.listingPrice));
        fields.put("buyerId", strVal(c.buyerId));
        fields.put("buyerName", strVal(c.buyerName));
        fields.put("sellerId", strVal(c.sellerId));
        fields.put("sellerName", strVal(c.sellerName));
        fields.put("updatedAt", strVal(c.updatedAt));

        JSONArray msgArr = new JSONArray();
        for (Models.ChatMessage m : c.messages) {
            JSONObject mf = new JSONObject();
            mf.put("id", strVal(m.id));
            mf.put("senderId", strVal(m.senderId));
            mf.put("senderName", strVal(m.senderName));
            mf.put("text", strVal(m.text));
            mf.put("timestamp", strVal(m.timestamp));
            msgArr.put(new JSONObject().put("mapValue", new JSONObject().put("fields", mf)));
        }
        fields.put("messages", new JSONObject().put("arrayValue", new JSONObject().put("values", msgArr)));

        HttpResp hr = jsonRequest("POST", FIRESTORE_BASE + "/conversations/" + c.id,
                new JSONObject().put("fields", fields).toString(), null, "PATCH");
        if (hr.code < 200 || hr.code >= 300) {
            throw new Exception("Failed to send chat message (HTTP " + hr.code + ")");
        }
    }

    private static Models.Conversation parseConversationDoc(JSONObject doc) {
        JSONObject f = doc.optJSONObject("fields");
        if (f == null) return null;
        Models.Conversation c = new Models.Conversation();
        c.id = getStr(f, "id");
        c.listingId = getStr(f, "listingId");
        c.listingTitle = getStr(f, "listingTitle");
        c.listingPrice = getLong(f, "listingPrice", 0L);
        c.buyerId = getStr(f, "buyerId");
        c.buyerName = getStr(f, "buyerName");
        c.sellerId = getStr(f, "sellerId");
        c.sellerName = getStr(f, "sellerName");
        c.updatedAt = getStr(f, "updatedAt");
        JSONObject msgsObj = f.optJSONObject("messages");
        if (msgsObj != null && msgsObj.has("arrayValue")) {
            JSONObject arrObj = msgsObj.optJSONObject("arrayValue");
            JSONArray vals = arrObj != null ? arrObj.optJSONArray("values") : null;
            if (vals != null) {
                for (int i = 0; i < vals.length(); i++) {
                    JSONObject item = vals.optJSONObject(i);
                    if (item != null && item.has("mapValue")) {
                        JSONObject mv = item.optJSONObject("mapValue");
                        JSONObject mf = mv != null ? mv.optJSONObject("fields") : null;
                        if (mf != null) {
                            Models.ChatMessage m = new Models.ChatMessage();
                            m.id = getStr(mf, "id");
                            m.senderId = getStr(mf, "senderId");
                            m.senderName = getStr(mf, "senderName");
                            m.text = getStr(mf, "text");
                            m.timestamp = getStr(mf, "timestamp");
                            c.messages.add(m);
                        }
                    }
                }
            }
        }
        return c;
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
                ss.id = o.optString("id", "");
                ss.query = o.optString("query", "");
                ss.categoryId = o.optString("categoryId", "all");
                ss.district = o.optString("district", "All Districts");
                ss.createdAt = o.optString("createdAt", "");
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

    // ==================== PARSING & HTTP HELPERS ====================

    private static Models.Advertisement parseListingDoc(JSONObject doc) {
        JSONObject f = doc.optJSONObject("fields");
        if (f == null) return null;
        String namePath = doc.optString("name", "");
        String docId = namePath.contains("/") ? namePath.substring(namePath.lastIndexOf('/') + 1) : "";

        Models.Advertisement ad = new Models.Advertisement();
        ad.id = getStr(f, "id");
        if (ad.id.isEmpty()) ad.id = docId;
        ad.sellerId = getStr(f, "sellerId");
        ad.sellerName = getStr(f, "sellerName");
        ad.sellerPhone = getStr(f, "sellerPhone");
        ad.sellerWhatsapp = getStr(f, "sellerWhatsapp");
        ad.sellerVerified = getBool(f, "sellerVerified", false);
        ad.categoryId = getStr(f, "categoryId");
        ad.categoryName = getStr(f, "categoryName");
        ad.subcategory = getStr(f, "subcategory");
        ad.title = getStr(f, "title");
        ad.description = getStr(f, "description");
        ad.price = getLong(f, "price", 0L);
        ad.priceType = getStr(f, "priceType");
        if (ad.priceType.isEmpty()) ad.priceType = "negotiable";
        ad.condition = getStr(f, "condition");
        if (ad.condition.isEmpty()) ad.condition = "used_good";
        ad.district = getStr(f, "district");
        if (ad.district.isEmpty()) ad.district = "Kampala Capital City";
        ad.town = getStr(f, "town");
        ad.images = getStrArray(f, "images");
        ad.status = getStr(f, "status");
        if (ad.status.isEmpty()) ad.status = "active";
        ad.packageId = getStr(f, "packageId");
        ad.feePaidUgx = getLong(f, "feePaidUgx", 0L);
        ad.viewsCount = getLong(f, "viewsCount", 0L);
        ad.phoneClicksCount = getLong(f, "phoneClicksCount", 0L);
        ad.whatsappClicksCount = getLong(f, "whatsappClicksCount", 0L);
        ad.favoritesCount = getLong(f, "favoritesCount", 0L);
        ad.createdAt = getStr(f, "createdAt");
        ad.expiresAt = getStr(f, "expiresAt");
        ad.isPromoted = getBool(f, "isPromoted", false);
        ad.paymentPhone = getStr(f, "paymentPhone");
        ad.paymentProvider = getStr(f, "paymentProvider");
        ad.isFreeListing = getBool(f, "isFreeListing", false);
        return ad;
    }

    private static String parseFirebaseError(JSONObject json, String fallback) {
        try {
            String msg = json.getJSONObject("error").optString("message", "");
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

    private static JSONObject strVal(String s) throws Exception {
        return new JSONObject().put("stringValue", s == null ? "" : s);
    }

    private static JSONObject intVal(long v) throws Exception {
        return new JSONObject().put("integerValue", String.valueOf(v));
    }

    private static JSONObject boolVal(boolean b) throws Exception {
        return new JSONObject().put("booleanValue", b);
    }

    private static JSONObject strArrayVal(List<String> items) throws Exception {
        JSONArray arr = new JSONArray();
        for (String item : items) {
            arr.put(strVal(item));
        }
        return new JSONObject().put("arrayValue", new JSONObject().put("values", arr));
    }

    private static String getStr(JSONObject f, String key) {
        JSONObject o = f.optJSONObject(key);
        return o != null ? o.optString("stringValue", "") : "";
    }

    private static boolean getBool(JSONObject f, String key, boolean def) {
        JSONObject o = f.optJSONObject(key);
        return (o != null && o.has("booleanValue")) ? o.optBoolean("booleanValue", def) : def;
    }

    private static long getLong(JSONObject f, String key, long def) {
        JSONObject o = f.optJSONObject(key);
        if (o == null) return def;
        if (o.has("integerValue")) {
            try {
                return Long.parseLong(o.getString("integerValue"));
            } catch (Exception ignored) {
            }
        }
        if (o.has("doubleValue")) {
            return (long) o.optDouble("doubleValue", def);
        }
        return def;
    }

    private static List<String> getStrArray(JSONObject f, String key) {
        List<String> out = new ArrayList<>();
        JSONObject o = f.optJSONObject(key);
        if (o == null) return out;
        JSONObject av = o.optJSONObject("arrayValue");
        if (av == null) return out;
        JSONArray vals = av.optJSONArray("values");
        if (vals == null) return out;
        for (int i = 0; i < vals.length(); i++) {
            JSONObject item = vals.optJSONObject(i);
            if (item != null) {
                String s = item.optString("stringValue", "");
                if (!s.isEmpty()) out.add(s);
            }
        }
        return out;
    }

    private static HttpResp jsonRequest(String method, String urlString, String jsonBody, String bearerToken, String methodOverride) throws Exception {
        return rawRequest(method, urlString, jsonBody, "application/json; charset=UTF-8", bearerToken, methodOverride);
    }

    private static HttpResp rawRequest(String method, String urlString, String body, String contentType, String bearerToken, String methodOverride) throws Exception {
        return rawRequestWithTimeouts(method, urlString, body, contentType, bearerToken, methodOverride, 8000, 10000);
    }

    private static String appendApiKeyIfGoogle(String urlString, String keyToUse) {
        if (urlString == null) return "";
        if ((urlString.contains("firestore.googleapis.com")
                || urlString.contains("identitytoolkit.googleapis.com")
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
        HttpURLConnection conn = (HttpURLConnection) new URL(urlString).openConnection();
        conn.setRequestMethod(method);
        conn.setConnectTimeout(connectMs);
        conn.setReadTimeout(readMs);
        conn.setRequestProperty("Accept", "application/json");
        if (urlString.contains("googleapis.com")) {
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
        if (body != null) {
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", contentType);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(body.getBytes(StandardCharsets.UTF_8));
                os.flush();
            }
        }
        int code = conn.getResponseCode();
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
        return r;
    }
}
