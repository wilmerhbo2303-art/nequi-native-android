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
    private val channelId = "nequi_native_alerts"
    private val notifPermLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val js = "window.onNativeNotificationPermission && window.onNativeNotificationPermission($granted)"
        webView.post { webView.evaluateJavascript(js, null) }
    }
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createChannel()
        askNotificationPermissionIfNeeded()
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
        val bridge = Bridge()
        webView.addJavascriptInterface(bridge, "NativeBridge")
        webView.addJavascriptInterface(bridge, "AndroidBridge")
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                view?.evaluateJavascript("document.querySelector('meta[name=viewport]')?.setAttribute('content','width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no');document.documentElement.style.touchAction='manipulation';window.isNativeWebView=true;", null)
            }
        }
        webView.loadUrl("https://satanapk.vercel.app")
    }
    inner class Bridge {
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
                if (!NotificationManagerCompat.from(this@WebBridgeActivity).areNotificationsEnabled()) {
                    askNotificationPermissionIfNeeded(force = true); return@runOnUiThread
                }
                val openIntent = Intent(this@WebBridgeActivity, WebBridgeActivity::class.java).apply { flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP }
                val pi = PendingIntent.getActivity(this@WebBridgeActivity, 0, openIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
                val n = NotificationCompat.Builder(this@WebBridgeActivity, channelId)
                    .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body)
                    .setContentIntent(pi).setPriority(NotificationCompat.PRIORITY_DEFAULT).setAutoCancel(true).build()
                NotificationManagerCompat.from(this@WebBridgeActivity).notify((System.currentTimeMillis() % 100000).toInt(), n)
            }
        }
        @JavascriptInterface fun openNativeHome() { startActivity(Intent(this@WebBridgeActivity, HomeActivity::class.java)) }
    }
    private fun biometricStatusCode(): Int = BiometricManager.from(this).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.BIOMETRIC_WEAK)
    private fun sendBiometricResult(ok: Boolean, reason: String) {
        val safe = JSONObject.quote(reason)
        webView.post { webView.evaluateJavascript("window.onNativeBiometric && window.onNativeBiometric($ok, $safe)", null) }
    }
    private fun askNotificationPermissionIfNeeded(force: Boolean = false) {
        if (Build.VERSION.SDK_INT < 33) return
        val granted = ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        if (!granted && force) notifPermLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS)
    }
    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val ch = NotificationChannel(channelId, "Alertas Nequi", NotificationManager.IMPORTANCE_DEFAULT)
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }
    override fun onBackPressed() { if (webView.canGoBack()) webView.goBack() else super.onBackPressed() }
}
