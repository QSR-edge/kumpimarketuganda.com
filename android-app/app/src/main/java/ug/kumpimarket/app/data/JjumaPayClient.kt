package ug.kumpimarket.app.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class JjumaCreateResult(
    val success: Boolean,
    val transactionId: String = "",
    val reference: String = "",
    val amountUgx: Long = 0L,
    val error: String = ""
)

data class JjumaQuoteResult(
    val success: Boolean,
    val amount: Long = 0L,
    val processingFee: Long = 0L,
    val totalToPay: Long = 0L,
    val error: String = ""
)

data class JjumaPayResult(
    val success: Boolean,
    val verified: Boolean = false,
    val status: String = "pending",
    val referenceCode: String = "",
    val clientRequestId: String = "",
    val message: String = "",
    val error: String = ""
)

data class JjumaStatusResult(
    val success: Boolean,
    val verified: Boolean = false,
    val status: String = "pending",
    val referenceCode: String = "",
    val message: String = "",
    val error: String = ""
)

object JjumaPayClient {
    private const val API_URL = "https://www.kumpimarketuganda.com/api/jjuma"

    fun normalizeUgandaPhone(raw: String): String {
        val cleaned = raw.replace(Regex("[\\s\\-()]"), "").trim()
        if (cleaned.startsWith("0") && cleaned.length == 10) {
            return "+256${cleaned.substring(1)}"
        }
        if (cleaned.startsWith("256") && cleaned.length >= 12) {
            return "+$cleaned"
        }
        return cleaned
    }

    suspend fun createSession(
        amountUgx: Long,
        customerName: String,
        customerPhone: String,
        customerEmail: String,
        description: String
    ): JjumaCreateResult = withContext(Dispatchers.IO) {
        try {
            val payload = JSONObject().apply {
                put("amountUgx", amountUgx)
                put("customerName", customerName.ifBlank { "Kumpi Market Seller" })
                put("customerPhone", normalizeUgandaPhone(customerPhone))
                put("customerEmail", customerEmail)
                put("description", description.take(120))
            }
            val (code, body) = request("POST", "$API_URL?action=create", payload.toString())
            val json = parseJson(body)
            if (code in 200..299 && json.optBoolean("success", false)) {
                JjumaCreateResult(
                    success = true,
                    transactionId = json.optString("transactionId", ""),
                    reference = json.optString("reference", ""),
                    amountUgx = json.optLong("amountUgx", amountUgx)
                )
            } else {
                JjumaCreateResult(
                    success = false,
                    error = json.optString("error", "Unable to start mobile money payment.")
                )
            }
        } catch (e: Exception) {
            JjumaCreateResult(success = false, error = e.message ?: "Network error starting payment.")
        }
    }

    suspend fun getQuote(slug: String, amountUgx: Long): JjumaQuoteResult = withContext(Dispatchers.IO) {
        try {
            val encSlug = URLEncoder.encode(slug, "UTF-8")
            val (code, body) = request("GET", "$API_URL?action=quote&slug=$encSlug&amount=$amountUgx", null)
            val json = parseJson(body)
            if (code in 200..299 && json.optBoolean("success", false)) {
                JjumaQuoteResult(
                    success = true,
                    amount = json.optLong("amount", amountUgx),
                    processingFee = json.optLong("processingFee", 0L),
                    totalToPay = json.optLong("totalToPay", amountUgx)
                )
            } else {
                JjumaQuoteResult(
                    success = false,
                    amount = amountUgx,
                    totalToPay = amountUgx,
                    error = json.optString("error", "")
                )
            }
        } catch (e: Exception) {
            JjumaQuoteResult(success = false, amount = amountUgx, totalToPay = amountUgx, error = e.message ?: "")
        }
    }

    suspend fun initiateMobileMoneyPrompt(
        slug: String,
        senderName: String,
        senderPhone: String,
        senderEmail: String,
        amountUgx: Long,
        displayAmount: Long
    ): JjumaPayResult = withContext(Dispatchers.IO) {
        try {
            val clientReqId = "kmu-android-${System.currentTimeMillis()}"
            val payload = JSONObject().apply {
                put("slug", slug)
                put("senderName", senderName.ifBlank { "Kumpi Market Seller" })
                put("senderPhone", normalizeUgandaPhone(senderPhone))
                put("senderEmail", senderEmail)
                put("amount", amountUgx)
                put("displayAmount", displayAmount)
                put("clientRequestId", clientReqId)
                put("redirectUrl", "https://www.kumpimarketuganda.com/")
            }
            val (code, body) = request("POST", "$API_URL?action=pay", payload.toString())
            val json = parseJson(body)
            if (code in 200..299 && json.optBoolean("success", false)) {
                JjumaPayResult(
                    success = true,
                    verified = json.optBoolean("verified", false),
                    status = json.optString("status", "pending"),
                    referenceCode = json.optString("referenceCode", ""),
                    clientRequestId = json.optString("clientRequestId", clientReqId),
                    message = json.optString("message", "Check your phone and enter your Mobile Money PIN.")
                )
            } else {
                JjumaPayResult(
                    success = false,
                    error = json.optString("error", "Mobile money prompt failed. Check your phone number.")
                )
            }
        } catch (e: Exception) {
            JjumaPayResult(success = false, error = e.message ?: "Connection failed while sending PIN prompt.")
        }
    }

    suspend fun checkPaymentStatus(
        slug: String,
        referenceCode: String,
        clientRequestId: String
    ): JjumaStatusResult = withContext(Dispatchers.IO) {
        try {
            val encSlug = URLEncoder.encode(slug, "UTF-8")
            val encRef = URLEncoder.encode(referenceCode, "UTF-8")
            val encCid = URLEncoder.encode(clientRequestId, "UTF-8")
            val (code, body) = request(
                "GET",
                "$API_URL?action=status&slug=$encSlug&ref=$encRef&clientRequestId=$encCid",
                null
            )
            val json = parseJson(body)
            if (code in 200..299 && json.optBoolean("success", false)) {
                JjumaStatusResult(
                    success = true,
                    verified = json.optBoolean("verified", false),
                    status = json.optString("status", "pending"),
                    referenceCode = json.optString("referenceCode", referenceCode),
                    message = json.optString("message", "Awaiting payment confirmation.")
                )
            } else {
                JjumaStatusResult(
                    success = false,
                    error = json.optString("error", "Unable to verify payment status.")
                )
            }
        } catch (e: Exception) {
            JjumaStatusResult(success = false, error = e.message ?: "Network error checking status.")
        }
    }

    private fun parseJson(text: String): JSONObject {
        return try {
            JSONObject(text)
        } catch (_: Exception) {
            JSONObject()
        }
    }

    private fun request(method: String, urlString: String, jsonBody: String?): Pair<Int, String> {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 20000
            readTimeout = 25000
            setRequestProperty("Accept", "application/json")
            if (jsonBody != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }
        }
        try {
            if (jsonBody != null) {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(jsonBody)
                    writer.flush()
                }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
            val text = if (stream != null) {
                BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
            } else {
                "{}"
            }
            return code to text
        } finally {
            conn.disconnect()
        }
    }
}
