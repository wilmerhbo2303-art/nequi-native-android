package com.nequi.nativeapp
import android.annotation.SuppressLint
import android.app.*
import android.content.Intent
import android.content.pm.PackageManager
import android.os.*
import android.webkit.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.*
import androidx.core.app.*
import androidx.core.content.ContextCompat
import org.json.JSONObject

class WebBridgeActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private val bridge = Bridge()
    private var pendingCamRequest: android.webkit.PermissionRequest? = null
    private val camPermLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { g -> val r = pendingCamRequest; pendingCamRequest = null; if (r != null) { if (g) r.grant(arrayOf(android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else r.deny() } }

    private val channelId = "nequi_native_alerts_high"
    private val notifPermLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val js = "window.onNativeNotificationPermission && window.onNativeNotificationPermission($granted)"
        webView.post { webView.evaluateJavascript(js, null) }
    }
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS)
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
        window.statusBarColor = android.graphics.Color.parseColor("#200020")
        createChannel()
        askNotificationPermissionIfNeeded(force = true)
        webView = WebView(this)
        setContentView(webView)
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)
        webView.settings.apply {
            javaScriptEnabled = true; domStorageEnabled = true; databaseEnabled = true
            setSupportZoom(false); builtInZoomControls = false; displayZoomControls = false
            loadWithOverviewMode = true; useWideViewPort = true
        }
        webView.setOnTouchListener { v, ev -> if (ev.pointerCount > 1) true else { v.performClick(); false } }
        webView.addJavascriptInterface(bridge, "NativeBridge")
        webView.addJavascriptInterface(bridge, "AndroidBridge")
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: android.webkit.WebResourceRequest?): Boolean {
                        if (handleExternalScheme(view, request?.url?.toString())) return true
                        return false
                    }

                    override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                        if (handleExternalScheme(view, url)) return true
                        return false
                    }

                    override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                return super.shouldInterceptRequest(view, request)
            }
            override fun onPageFinished(view: WebView?, url: String?) {
                view?.evaluateJavascript("document.querySelector('meta[name=viewport]')?.setAttribute('content','width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no');document.documentElement.style.touchAction='manipulation';window.isNativeWebView=true;window.isNativeWebView=true;window.hasBiometricBridge=true;window.requestNativeBiometric=function(){var b=window.NativeBridge||window.AndroidBridge;if(b&&b.requestBiometric){b.requestBiometric();return true;}return false;};window.NativeBridge=window.NativeBridge||window.AndroidBridge;window.AndroidBridge=window.AndroidBridge||window.NativeBridge;", null)
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: android.webkit.PermissionRequest?) { val r=request?:return; if(!r.resources.contains(android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE)){r.deny();return}; if(ContextCompat.checkSelfPermission(this@WebBridgeActivity,android.Manifest.permission.CAMERA)==android.content.pm.PackageManager.PERMISSION_GRANTED){r.grant(arrayOf(android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE))}else{pendingCamRequest=r;camPermLauncher.launch(android.Manifest.permission.CAMERA)} }
            override fun onConsoleMessage(msg: ConsoleMessage?): Boolean {
                android.util.Log.d("WebBridgeJS", "${msg?.message()} @${msg?.lineNumber()}")
                return false
            }
        }
        webView.loadUrl("https://satanapk.vercel.app")
    }
    
    private fun handleExternalScheme(view: android.webkit.WebView?, rawUrl: String?): Boolean {
        val url = rawUrl?.trim().orEmpty()
        if (url.isEmpty()) return false
        val uri = try { android.net.Uri.parse(url) } catch (_: Exception) { return false }
        val scheme = uri.scheme?.lowercase().orEmpty()
        val host = uri.host?.lowercase().orEmpty()
        val isTelegram = scheme == "tg" || host == "t.me" || host == "www.t.me" ||
            host == "telegram.me" || host == "www.telegram.me" || host == "telegram.dog"
        val isIntent = scheme == "intent"
        if (!isTelegram && !isIntent) return false

        val ctx = view?.context ?: this
        return try {
            val intent = if (isIntent) {
                android.content.Intent.parseUri(url, android.content.Intent.URI_INTENT_SCHEME).apply {
                    addCategory(android.content.Intent.CATEGORY_BROWSABLE)
                    addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            } else {
                android.content.Intent(android.content.Intent.ACTION_VIEW, uri).apply {
                    addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            }
            ctx.startActivity(intent)
            true
        } catch (_: Exception) {
            if (isTelegram && scheme == "tg") {
                val domain = uri.getQueryParameter("domain")
                if (!domain.isNullOrBlank()) {
                    return try {
                        val fallback = android.content.Intent(
                            android.content.Intent.ACTION_VIEW,
                            android.net.Uri.parse("https://t.me/$domain")
                        ).apply { addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK) }
                        ctx.startActivity(fallback)
                        true
                    } catch (_: Exception) { false }
                }
            }
            false
        }
    }

inner class Bridge {
        @JavascriptInterface
        fun postMessage(raw: String) {
            runOnUiThread {
                try {
                    val obj = JSONObject(raw)
                    val type = obj.optString("type", "")
                    val reqId = obj.optString("requestId", "")
                    when (type) {
                        "nequi:request-notification-permission" -> {
                            val granted = askNotificationPermissionIfNeeded(force = true)
                            val js = "(function(){var m=window.nativeNotificationPermissionRequests;var p=m&&m.get&&m.get(" +
                                JSONObject.quote(reqId) + ");if(p){m.delete(" + JSONObject.quote(reqId) +
                                ");clearTimeout(p.timeoutId);p.resolve(" + granted + ");}})();"
                            webView.evaluateJavascript(js, null)
                        }
                        "nequi:show-transfer-notification" -> {
                            val title = obj.optString("title", "Nequi").ifBlank { "Nequi" }
                            val body = obj.optString("body", "").ifBlank {
                                obj.optString("receiptPath", "")
                            }
                            if (body.isNotBlank()) {
                                notifyAlert(title, body)
                            }
                        }
                        else -> {
                            if (type.contains("biometric", true) || type.contains("fingerprint", true)) {
                                requestBiometric()
                            } else {
                                val title = obj.optString("title", "Nequi").ifBlank { "Nequi" }
                                val body = obj.optString("body", obj.optString("message", ""))
                                if (body.isNotBlank()) notifyAlert(title, body)
                            }
                        }
                    }
                } catch (_: Exception) {
                    if (raw.isNotBlank()) notifyAlert("Nequi", raw)
                }
            }
        }
        @JavascriptInterface fun isNativeApp(): Boolean = true
        @JavascriptInterface fun hasBiometric(): Boolean = biometricStatusCode() == BiometricManager.BIOMETRIC_SUCCESS
        @JavascriptInterface fun biometricStatus(): String = when (biometricStatusCode()) {
            BiometricManager.BIOMETRIC_SUCCESS -> "READY"
            BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> "NO_HARDWARE"
            BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE -> "HW_UNAVAILABLE"
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> "NONE_ENROLLED"
            else -> "UNAVAILABLE"
        }
        @JavascriptInterface fun requestNotificationPermission() { runOnUiThread { askNotificationPermissionIfNeeded(force = true) } }
        @JavascriptInterface fun requestBiometric() {
            runOnUiThread {
                if (!hasBiometric()) { sendBiometricResult(false, biometricStatus()); return@runOnUiThread }
                val prompt = BiometricPrompt(this@WebBridgeActivity, ContextCompat.getMainExecutor(this@WebBridgeActivity),
                    object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(r: BiometricPrompt.AuthenticationResult) = sendBiometricResult(true, "OK")
                        override fun onAuthenticationFailed() = sendBiometricResult(false, "FAILED")
                        override fun onAuthenticationError(code: Int, err: CharSequence) = sendBiometricResult(false, err.toString())
                    })
                val info = BiometricPrompt.PromptInfo.Builder()
                    .setTitle("Confirmar huella").setSubtitle("Verifica tu identidad en Nequi")
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.BIOMETRIC_WEAK)
                    .setNegativeButtonText("Cancelar").build()
                prompt.authenticate(info)
            }
        }
        @JavascriptInterface fun notifyAlert(title: String, body: String) {
            runOnUiThread {
                createChannel()
                val openIntent = Intent(this@WebBridgeActivity, WebBridgeActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP }
                val pi = PendingIntent.getActivity(this@WebBridgeActivity, 0, openIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                val n = NotificationCompat.Builder(this@WebBridgeActivity, channelId)
                    .setSmallIcon(applicationInfo.icon).setContentTitle(title).setContentText(body)
                    .setContentIntent(pi).setPriority(NotificationCompat.PRIORITY_HIGH).setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true).build()
                NotificationManagerCompat.from(this@WebBridgeActivity).notify((System.currentTimeMillis() % 100000).toInt(), n)
            }
        }
        @JavascriptInterface fun openNativeHome() { startActivity(Intent(this@WebBridgeActivity, HomeActivity::class.java)) }
    }
    private fun biometricStatusCode(): Int = BiometricManager.from(this).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.BIOMETRIC_WEAK)
    private fun sendBiometricResult(ok: Boolean, reason: String) {
        val safe = JSONObject.quote(reason)
        webView.post { webView.evaluateJavascript("window.onNativeBiometric&&window.onNativeBiometric($ok,$safe);window.__onNativeBiometric&&window.__onNativeBiometric($ok);window.dispatchEvent(new CustomEvent('nequi:biometric-result',{detail:{ok:$ok,reason:$safe}}));", null) }
    }
    private fun askNotificationPermissionIfNeeded(force: Boolean = false) {
        if (Build.VERSION.SDK_INT < 33) return
        val granted = ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        if (!granted && force) notifPermLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
    }
    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val ch = NotificationChannel(channelId, "Alertas Nequi", NotificationManager.IMPORTANCE_HIGH)
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }
    override fun onBackPressed() { if (webView.canGoBack()) webView.goBack() else super.onBackPressed() }
}
