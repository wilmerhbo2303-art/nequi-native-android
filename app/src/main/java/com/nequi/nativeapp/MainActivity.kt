package com.nequi.nativeapp

import android.content.Intent
import android.graphics.BitmapFactory
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {
    private lateinit var etPhone: EditText
    private lateinit var etPin: EditText
    private lateinit var tvStatus: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ApiClient.init(applicationContext)
        setContentView(R.layout.activity_main)

        val ivLogo = findViewById<ImageView>(R.id.ivLogo)
        try {
            assets.open("logo.png").use { ivLogo.setImageBitmap(BitmapFactory.decodeStream(it)) }
        } catch (_: Exception) {}

        etPhone = findViewById(R.id.etPhone)
        etPin = findViewById(R.id.etPin)
        tvStatus = findViewById(R.id.tvStatus)

        val savedPhone = ApiClient.getSavedPhone()
        if (savedPhone.isNotEmpty()) etPhone.setText(savedPhone)

        findViewById<Button>(R.id.btnLogin).setOnClickListener {
            doLogin(etPhone.text.toString().trim(), etPin.text.toString().trim())
        }

        findViewById<Button>(R.id.btnBiometric).setOnClickListener {
            val phone = ApiClient.getSavedPhone()
            val pin = ApiClient.getSavedPin()
            if (phone.length != 10 || pin.length != 4) {
                tvStatus.text = "Primero inicia sesión una vez con celular y clave"
                return@setOnClickListener
            }
            val prompt = BiometricPrompt(
                this,
                ContextCompat.getMainExecutor(this),
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                        doLogin(phone, pin)
                    }
                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        tvStatus.text = "Huella: $errString"
                    }
                }
            )
            val info = BiometricPrompt.PromptInfo.Builder()
                .setTitle("Entrar a Nequi")
                .setSubtitle("Confirma tu huella")
                .setNegativeButtonText("Cancelar")
                .build()
            prompt.authenticate(info)
        }
    }

    private fun doLogin(phone: String, pin: String) {
        if (phone.length != 10 || pin.length != 4) {
            tvStatus.text = "Ingresa 10 dígitos de celular y 4 de clave"
            return
        }
        tvStatus.text = "Conectando..."
        ApiClient.login(phone, pin) { res ->
            runOnUiThread {
                res.fold(
                    onSuccess = {
                        ApiClient.saveCredentials(phone, pin)
                        tvStatus.text = ""
                        startActivity(Intent(this, HomeActivity::class.java))
                        finish()
                    },
                    onFailure = { tvStatus.text = it.message ?: "Error al iniciar sesión" }
                )
            }
        }
    }
}
