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

public class JjumaPayClient {
    private static final String[] API_BASES = new String[]{
        "https://www.kumpimarketuganda.com/api/jjuma",
        "https://ais-pre-5i77vcbtru72el2cnrmkn5-388305781853.europe-west1.run.app/api/jjuma"
    };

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
        CreateResult res = new CreateResult();
        try {
            JSONObject payload = new JSONObject();
            payload.put("amountUgx", amountUgx);
            payload.put("customerName", customerName == null || customerName.trim().isEmpty() ? "Kumpi Market Seller" : customerName.trim());
            payload.put("customerPhone", normalizeUgandaPhone(customerPhone));
            payload.put("customerEmail", customerEmail);
            payload.put("description", description.length() > 120 ? description.substring(0, 120) : description);

            HttpResp hr = callApi("POST", "?action=create", payload.toString());
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.transactionId = json.optString("transactionId", "");
                res.reference = json.optString("reference", "");
                res.amountUgx = json.optLong("amountUgx", amountUgx);
            } else {
                res.error = json.optString("error", "Unable to start mobile money payment.");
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
            HttpResp hr = callApi("GET", "?action=quote&slug=" + encSlug + "&amount=" + amountUgx, null);
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.totalToPay = json.optLong("totalToPay", amountUgx);
            } else {
                res.error = json.optString("error", "");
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
            payload.put("redirectUrl", "https://www.kumpimarketuganda.com/");

            HttpResp hr = callApi("POST", "?action=pay", payload.toString());
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.verified = json.optBoolean("verified", false);
                res.status = json.optString("status", "pending");
                res.referenceCode = json.optString("referenceCode", "");
                res.clientRequestId = json.optString("clientRequestId", cid);
                res.message = json.optString("message", "Check your phone and enter your Mobile Money PIN.");
            } else {
                res.error = json.optString("error", "Mobile money prompt failed. Check your phone number.");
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
            HttpResp hr = callApi("GET", query, null);
            JSONObject json = parseJson(hr.body);
            if (hr.code >= 200 && hr.code < 300 && json.optBoolean("success", false)) {
                res.success = true;
                res.verified = json.optBoolean("verified", false);
                res.status = json.optString("status", "pending");
                res.referenceCode = json.optString("referenceCode", referenceCode);
                res.message = json.optString("message", "Awaiting payment confirmation.");
            } else {
                res.error = json.optString("error", "Unable to verify payment status.");
            }
        } catch (Exception e) {
            res.error = e.getMessage() != null ? e.getMessage() : "Network error checking status.";
        }
        return res;
    }

    private static HttpResp callApi(String method, String query, String jsonBody) throws Exception {
        Exception lastErr = null;
        for (String base : API_BASES) {
            try {
                HttpResp hr = request(method, base + query, jsonBody);
                if (hr.code >= 500 && base.equals(API_BASES[0])) continue;
                return hr;
            } catch (Exception e) {
                lastErr = e;
            }
        }
        throw lastErr != null ? lastErr : new Exception("Unable to reach payment gateway.");
    }

    private static JSONObject parseJson(String text) {
        try {
            return new JSONObject(text);
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static class HttpResp {
        int code;
        String body;
    }

    private static HttpResp request(String method, String urlString, String jsonBody) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlString).openConnection();
        conn.setRequestMethod(method);
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(25000);
        conn.setRequestProperty("Accept", "application/json");
        if (jsonBody != null) {
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            try (OutputStream os = conn.getOutputStream()) {
                os.write(jsonBody.getBytes(StandardCharsets.UTF_8));
                os.flush();
            }
        }
        int code = conn.getResponseCode();
        InputStream stream = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
        if (stream == null) stream = conn.getInputStream();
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
