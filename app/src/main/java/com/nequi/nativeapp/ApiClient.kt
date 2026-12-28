package com.nequi.nativeapp

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale

object ApiClient {
    const val API_ROOT = "https://satan-apk-co.pages.dev/api/test"
    private const val PREFS_NAME = "nequi_native_prefs"
    private const val KEY_COOKIES = "saved_cookies_json"
    private const val KEY_PHONE = "saved_phone"
    private const val KEY_PIN = "saved_pin"

    private var prefs: SharedPreferences? = null
    private val cookies = LinkedHashMap<String, String>()

    fun init(context: Context) {
        if (prefs == null) {
            prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            loadCookies()
        }
    }

    private fun loadCookies() {
        val raw = prefs?.getString(KEY_COOKIES, null) ?: return
        try {
            val obj = JSONObject(raw)
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                cookies[k] = obj.optString(k, "")
            }
        } catch (_: Exception) {}
    }

    private fun saveCookies() {
        val obj = JSONObject()
        for ((k, v) in cookies) obj.put(k, v)
        prefs?.edit()?.putString(KEY_COOKIES, obj.toString())?.apply()
    }

    fun saveCredentials(phone: String, pin: String) {
        prefs?.edit()?.putString(KEY_PHONE, phone)?.putString(KEY_PIN, pin)?.apply()
    }

    fun getSavedPhone(): String = prefs?.getString(KEY_PHONE, "") ?: ""
    fun getSavedPin(): String = prefs?.getString(KEY_PIN, "") ?: ""

    fun formatCop(cents: Long): String {
        val pesos = cents / 100.0
        val symbols = DecimalFormatSymbols(Locale("es", "CO")).apply {
            groupingSeparator = '.'
            decimalSeparator = ','
        }
        val df = DecimalFormat("#,##0.00", symbols)
        return "$ ${df.format(pesos)}"
    }

    private fun request(path: String, method: String, bodyJson: String? = null): String {
        val conn = (URL("$API_ROOT$path").openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 20000
            readTimeout = 25000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("x-nequi-platform", "android")
            if (cookies.isNotEmpty()) {
                val header = cookies.entries.joinToString("; ") { "${it.key}=${it.value}" }
                setRequestProperty("Cookie", header)
            }
            if (bodyJson != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
        }
        if (bodyJson != null) {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use {
                it.write(bodyJson)
                it.flush()
            }
        }
        for ((headerName, values) in conn.headerFields) {
            if (headerName != null && headerName.equals("Set-Cookie", ignoreCase = true) && values != null) {
                for (raw in values) {
                    val pair = raw.substringBefore(";").trim()
                    val idx = pair.indexOf('=')
                    if (idx > 0) {
                        val k = pair.substring(0, idx).trim()
                        val v = pair.substring(idx + 1).trim()
                        if (v.isEmpty()) cookies.remove(k) else cookies[k] = v
                    }
                }
                saveCookies()
            }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } } ?: ""
        conn.disconnect()
        if (code !in 200..299) {
            val msg = try {
                JSONObject(text).optString("error", JSONObject(text).optString("message", text))
            } catch (_: Exception) {
                text
            }
            throw Exception(if (msg.isNotBlank()) msg else "HTTP $code")
        }
        return text
    }

    fun login(phone: String, pin: String, cb: (Result<String>) -> Unit) {
        Thread {
            try {
                val payload = JSONObject().put("phone", phone).put("pin", pin).toString()
                cb(Result.success(request("/login", "POST", payload)))
            } catch (e: Exception) {
                cb(Result.failure(e))
            }
        }.start()
    }

    fun getWallet(cb: (Result<String>) -> Unit) {
        Thread {
            try {
                cb(Result.success(request("/wallet", "GET")))
            } catch (e: Exception) {
                cb(Result.failure(e))
            }
        }.start()
    }

    fun lookupKey(key: String, cb: (Result<String>) -> Unit) {
        Thread {
            try {
                val payload = JSONObject().put("key", key).toString()
                cb(Result.success(request("/key-recipient-lookup", "POST", payload)))
            } catch (e: Exception) {
                cb(Result.failure(e))
            }
        }.start()
    }

    fun createTransfer(payloadJson: String, cb: (Result<String>) -> Unit) {
        Thread {
            try {
                cb(Result.success(request("/transfers", "POST", payloadJson)))
            } catch (e: Exception) {
                cb(Result.failure(e))
            }
        }.start()
    }
}
