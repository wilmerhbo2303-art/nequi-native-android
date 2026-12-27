package com.nequi.nativeapp

import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val etPhone = findViewById<EditText>(R.id.etPhone)
        val etPin = findViewById<EditText>(R.id.etPin)
        val tvStatus = findViewById<TextView>(R.id.tvStatus)

        findViewById<Button>(R.id.btnLogin).setOnClickListener {
            val phone = etPhone.text.toString().trim()
            val pin = etPin.text.toString().trim()
            tvStatus.text = "Conectando..."
            ApiClient.login(phone, pin) { res ->
                runOnUiThread {
                    tvStatus.text = res.fold(
                        onSuccess = { startActivity(android.content.Intent(this, HomeActivity::class.java)); "OK" },
                        onFailure = { "Error: ${it.message}" }
                    )
                }
            }
        }

        findViewById<Button>(R.id.btnBiometric).setOnClickListener {
            val prompt = BiometricPrompt(
                this,
                ContextCompat.getMainExecutor(this),
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                        tvStatus.text = "Huella verificada"
                    }
                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        tvStatus.text = "Huella: $errString"
                    }
                }
            )
            val info = BiometricPrompt.PromptInfo.Builder()
                .setTitle("Verificar huella")
                .setSubtitle("Acceso nativo")
                .setNegativeButtonText("Cancelar")
                .build()
            prompt.authenticate(info)
        }
    }
}
