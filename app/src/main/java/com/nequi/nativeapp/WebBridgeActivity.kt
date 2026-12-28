package com.nequi.nativeapp
import android.annotation.SuppressLint
import android.app.*
import android.content.Intent
import android.os.*
import android.webkit.*
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricPrompt
import androidx.core.app.*
import androidx.core.content.ContextCompat
class WebBridgeActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private val channelId = "nequi_native_alerts"
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); createChannel()
        webView = WebView(this); setContentView(webView)
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)
        webView.settings.apply {
            javaScriptEnabled = true; domStorageEnabled = true; databaseEnabled = true
            setSupportZoom(false); builtInZoomControls = false; displayZoomControls = false
            loadWithOverviewMode = true; useWideViewPort = true
        }
        webView.setOnTouchListener { v, ev -> if (ev.pointerCount > 1) true else { v.performClick(); false } }
        webView.addJavascriptInterface(Bridge(), "NativeBridge")
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                view?.evaluateJavascript("document.querySelector('meta[name=viewport]')?.setAttribute('content','width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no');document.documentElement.style.touchAction='manipulation';", null)
            }
        }
        webView.loadUrl("https://satanapk.vercel.app")
    }
    inner class Bridge {
        @JavascriptInterface fun requestBiometric() {
            runOnUiThread {
                val prompt = BiometricPrompt(this@WebBridgeActivity, ContextCompat.getMainExecutor(this@WebBridgeActivity),
                    object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(r: BiometricPrompt.AuthenticationResult) {
                            webView.evaluateJavascript("window.onNativeBiometric && window.onNativeBiometric(true)", null)
                        }
                        override fun onAuthenticationError(code: Int, err: CharSequence) {
                            webView.evaluateJavascript("window.onNativeBiometric && window.onNativeBiometric(false)", null)
                        }
                    })
                prompt.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle("Confirmar huella").setNegativeButtonText("Cancelar").build())
            }
        }
        @JavascriptInterface fun notifyAlert(title: String, body: String) {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != 0) return
            val n = NotificationCompat.Builder(this@WebBridgeActivity, channelId).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body).setAutoCancel(true).build()
            NotificationManagerCompat.from(this@WebBridgeActivity).notify((System.currentTimeMillis() % 100000).toInt(), n)
        }
        @JavascriptInterface fun openNativeHome() { startActivity(Intent(this@WebBridgeActivity, HomeActivity::class.java)) }
    }
    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val ch = NotificationChannel(channelId, "Alertas Nequi", NotificationManager.IMPORTANCE_DEFAULT)
            getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
        }
    }
    override fun onBackPressed() { if (webView.canGoBack()) webView.goBack() else super.onBackPressed() }
}
