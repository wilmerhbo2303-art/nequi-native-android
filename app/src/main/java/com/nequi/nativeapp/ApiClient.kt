package com.nequi.nativeapp

import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object ApiClient {
    const val API_ROOT = "https://satan-apk-co.pages.dev/api/test"
    private var cookieHeader: String? = null

    private fun request(path: String, method: String, bodyJson: String? = null): String {
        val conn = (URL("$API_ROOT$path").openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 15000
            readTimeout = 15000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("x-nequi-platform", "android")
            cookieHeader?.let { setRequestProperty("Cookie", it) }
            if (bodyJson != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
        }
        if (bodyJson != null) {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(bodyJson); it.flush() }
        }
        conn.headerFields["Set-Cookie"]?.firstOrNull()?.let { raw ->
            cookieHeader = raw.substringBefore(";")
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } } ?: ""
        conn.disconnect()
        if (code !in 200..299) throw Exception("HTTP $code: $text")
        return text
    }

    fun login(phone: String, pin: String, cb: (Result<String>) -> Unit) {
        Thread {
            try {
                val payload = JSONObject().put("phone", phone).put("pin", pin).toString()
                cb(Result.success(request("/login", "POST", payload)))
            } catch (e: Exception) { cb(Result.failure(e)) }
        }.start()
    }

    fun getWallet(cb: (Result<String>) -> Unit) {
        Thread {
            try { cb(Result.success(request("/wallet", "GET"))) }
            catch (e: Exception) { cb(Result.failure(e)) }
        }.start()
    }

    fun createTransfer(payloadJson: String, cb: (Result<String>) -> Unit) {
        Thread {
            try { cb(Result.success(request("/transfers", "POST", payloadJson))) }
            catch (e: Exception) { cb(Result.failure(e)) }
        }.start()
    }
}
