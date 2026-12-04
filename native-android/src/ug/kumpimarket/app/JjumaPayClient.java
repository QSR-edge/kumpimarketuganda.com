package ug.kumpimarket.app;

import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class JjumaPayClient {

    public static class CreateResult {
        public boolean success;
        public String transactionId = "";
        public String reference = "";
        public long amountUgx = 0L;
        public String error = "";
    }

    public static class QuoteResult {
        public boolean success;
        public long totalToPay = 0L;
        public String error = "";
    }

    public static class PayResult {
        public boolean success;
        public boolean verified;
        public String status = "pending";
        public String referenceCode = "";
        public String clientRequestId = "";
        public String message = "";
        public String error = "";
    }

    public static class StatusResult {
        public boolean success;
        public boolean verified;
        public String status = "pending";
        public String referenceCode = "";
        public String message = "";
        public String error = "";
    }

    public static String normalizeUgandaPhone(String raw) {
        if (raw == null) return "";
        String cleaned = raw.replaceAll("[\\s\\-()]", "").trim();
        if (cleaned.startsWith("0") && cleaned.length() == 10) {
            return "+256" + cleaned.substring(1);
        }
        if (cleaned.startsWith("256") && cleaned.length() >= 12) {
            return "+" + cleaned;
        }
        return cleaned;
    }

    public static CreateResult createSession(
            long amountUgx,
            String customerName,
            String customerPhone,
            String customerEmail,
            String description
    ) {
        return createSession(amountUgx, "standard", "posting", customerName, customerPhone, customerEmail, description, null);
    }

    public static CreateResult createSession(
            long amountUgx,
            String packageId,
            String type,
            String customerName,
            String customerPhone,
            String customerEmail,
            String description,
            String idToken
    ) {
        CreateResult res = new CreateResult();
        try {
            JSONObject payload = new JSONObject();
            payload.put("amountUgx", amountUgx);
            payload.put("packageId", Models.nonEmpty(packageId, "renew".equalsIgnoreCase(type) ? "renew" : ("boost".equalsIgnoreCase(type) ? "boost" : "standard")));
            payload.put("type", "renewal".equalsIgnoreCase(type) ? "renewal" : ("boost".equalsIgnoreCase(type) ? "boost" : "posting"));
            payload.put("customerName", customerName == null || customerName.trim().isEmpty() ? "Kumpi Market Seller" : customerName.trim());
            payload.put("customerPhone", normalizeUgandaPhone(customerPhone));
            payload.put("customerEmail", customerEmail);
            payload.put("description", description.length() > 120 ? description.substring(0, 120) : description);

            HttpResp hr = callApi("POST", "?action=create", payload.toString(), idToken);
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.transactionId = Models.nonEmpty(json.optString("transactionId", ""), "");
                res.reference = Models.nonEmpty(json.optString("reference", ""), "");
                res.amountUgx = json.optLong("amountUgx", amountUgx);
            } else {
                res.error = Models.nonEmpty(json.optString("error", ""), "Unable to start mobile money payment.");
            }
        } catch (Exception e) {
            res.error = e.getMessage() != null ? e.getMessage() : "Network error starting payment.";
        }
        return res;
    }

    public static QuoteResult getQuote(String slug, long amountUgx) {
        QuoteResult res = new QuoteResult();
        res.totalToPay = amountUgx;
        try {
            String encSlug = URLEncoder.encode(slug, "UTF-8");
            HttpResp hr = callApi("GET", "?action=quote&slug=" + encSlug + "&amount=" + amountUgx, null, null);
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.totalToPay = json.optLong("totalToPay", amountUgx);
            } else {
                res.error = Models.nonEmpty(json.optString("error", ""), "");
            }
        } catch (Exception e) {
            res.error = e.getMessage() != null ? e.getMessage() : "";
        }
        return res;
    }

    public static PayResult initiateMobileMoneyPrompt(
            String slug,
            String senderName,
            String senderPhone,
            String senderEmail,
            long amountUgx,
            long displayAmount
    ) {
        return initiateMobileMoneyPrompt(slug, senderName, senderPhone, senderEmail, amountUgx, displayAmount, null);
    }

    public static PayResult initiateMobileMoneyPrompt(
            String slug,
            String senderName,
            String senderPhone,
            String senderEmail,
            long amountUgx,
            long displayAmount,
            String idToken
    ) {
        PayResult res = new PayResult();
        try {
            String cid = "kmu-android-" + System.currentTimeMillis();
            JSONObject payload = new JSONObject();
            payload.put("slug", slug);
            payload.put("senderName", senderName == null || senderName.trim().isEmpty() ? "Kumpi Market Seller" : senderName.trim());
            payload.put("senderPhone", normalizeUgandaPhone(senderPhone));
            payload.put("senderEmail", senderEmail);
            payload.put("amount", amountUgx);
            payload.put("displayAmount", displayAmount);
            payload.put("clientRequestId", cid);
            payload.put("redirectUrl", FirebaseRestClient.getPrimaryWebBase(null) + "/");

            HttpResp hr = callApi("POST", "?action=pay", payload.toString(), idToken);
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.verified = json.optBoolean("verified", false);
                res.status = Models.nonEmpty(json.optString("status", ""), "pending");
                res.referenceCode = Models.nonEmpty(json.optString("referenceCode", ""), "");
                res.clientRequestId = Models.nonEmpty(json.optString("clientRequestId", ""), cid);
                res.message = Models.nonEmpty(json.optString("message", ""), "Check your phone and enter your Mobile Money PIN.");
            } else {
                res.error = Models.nonEmpty(json.optString("error", ""), "Mobile money prompt failed. Check your phone number.");
            }
        } catch (Exception e) {
            res.error = e.getMessage() != null ? e.getMessage() : "Connection failed while sending PIN prompt.";
        }
        return res;
    }

    public static StatusResult checkPaymentStatus(String slug, String referenceCode, String clientRequestId) {
        StatusResult res = new StatusResult();
        try {
            String query = "?action=status&slug=" + URLEncoder.encode(slug, "UTF-8")
                    + "&ref=" + URLEncoder.encode(referenceCode == null ? "" : referenceCode, "UTF-8")
                    + "&clientRequestId=" + URLEncoder.encode(clientRequestId == null ? "" : clientRequestId, "UTF-8");
            HttpResp hr = callApi("GET", query, null, null);
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.verified = json.optBoolean("verified", false);
                res.status = Models.nonEmpty(json.optString("status", ""), "pending");
                res.referenceCode = Models.nonEmpty(json.optString("referenceCode", ""), referenceCode == null ? "" : referenceCode);
                res.message = Models.nonEmpty(json.optString("message", ""), "Awaiting payment confirmation.");
            } else {
                res.error = Models.nonEmpty(json.optString("error", ""), "Unable to verify payment status.");
            }
        } catch (Exception e) {
            res.error = e.getMessage() != null ? e.getMessage() : "Network error checking status.";
        }
        return res;
    }

    private static HttpResp callApi(String method, String query, String jsonBody, String explicitToken) throws Exception {
        String bearerToken = (explicitToken != null && !explicitToken.trim().isEmpty())
                ? explicitToken.trim()
                : (!"GET".equalsIgnoreCase(method) ? FirebaseRestClient.ensureFreshIdToken(null) : null);
        Exception lastErr = null;
        String[] webBases = FirebaseRestClient.getWebBases(null);
        for (String webBase : webBases) {
            String base = webBase + "/api/jjuma";
            try {
                HttpResp hr = request(method, base + query, jsonBody, bearerToken);
                if (hr.isHtml || hr.code >= 500) {
                    lastErr = new Exception("Payment service unavailable (HTTP " + hr.code + ")");
                    continue;
                }
                return hr;
            } catch (Exception e) {
                lastErr = new Exception(FirebaseRestClient.formatNetworkError(e, webBase));
            }
        }
        throw lastErr != null ? lastErr : new Exception("Unable to reach payment gateway.");
    }

    private static JSONObject parseJson(String text) {
        if (text == null) return new JSONObject();
        String trimmed = text.trim();
        if (trimmed.isEmpty() || trimmed.startsWith("<")) {
            JSONObject fallback = new JSONObject();
            try {
                fallback.put("error", "Payment server returned non-JSON response.");
            } catch (Exception ignored) {
            }
            return fallback;
        }
        try {
            return new JSONObject(trimmed);
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static class HttpResp {
        int code;
        String body;
        boolean isHtml;
    }

    private static HttpResp request(String method, String urlString, String jsonBody, String bearerToken) throws Exception {
        String currentUrl = urlString;
        String currentMethod = method;
        for (int hops = 0; hops < 4; hops++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod(currentMethod);
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(25000);
            conn.setRequestProperty("Accept", "application/json");
            if (bearerToken != null && !bearerToken.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + bearerToken);
            }
            if (jsonBody != null && !"GET".equalsIgnoreCase(currentMethod)) {
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(jsonBody.getBytes(StandardCharsets.UTF_8));
                    os.flush();
                }
            }
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.trim().isEmpty()) break;
                currentUrl = new URL(new URL(currentUrl), loc.trim()).toString();
                if (code == 303) currentMethod = "GET";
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
            String lowerType = ctype == null ? "" : ctype.toLowerCase(Locale.US);
            String trimmed = r.body.trim().toLowerCase(Locale.US);
            r.isHtml = lowerType.contains("text/html") || trimmed.startsWith("<!doctype") || trimmed.startsWith("<html") || trimmed.startsWith("<");
            return r;
        }
        throw new Exception("Too many redirects contacting payment server.");
    }
}
