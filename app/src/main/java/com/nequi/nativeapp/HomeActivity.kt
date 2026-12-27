package com.nequi.nativeapp

import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject

class HomeActivity : AppCompatActivity() {
    private lateinit var tvBalance: TextView
    private lateinit var tvLog: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_home)

        tvBalance = findViewById(R.id.tvBalance)
        tvLog = findViewById(R.id.tvLog)
        val etTarget = findViewById<EditText>(R.id.etTargetPhone)
        val etAmount = findViewById<EditText>(R.id.etAmount)

        findViewById<Button>(R.id.btnRefresh).setOnClickListener { loadWallet() }
        findViewById<Button>(R.id.btnSend).setOnClickListener {
            val payload = JSONObject()
                .put("phone", etTarget.text.toString().trim())
                .put("amount", etAmount.text.toString().trim())
                .toString()
            tvLog.text = "Enviando..."
            ApiClient.createTransfer(payload) { res ->
                runOnUiThread {
                    tvLog.text = res.fold(onSuccess = { "Enviado: $it" }, onFailure = { "Error: ${it.message}" })
                    loadWallet()
                }
            }
        }
        loadWallet()
    }

    private fun loadWallet() {
        tvBalance.text = "Saldo: cargando..."
        ApiClient.getWallet { res ->
            runOnUiThread {
                res.fold(
                    onSuccess = {
                        tvBalance.text = "Wallet OK"
                        tvLog.text = it
                    },
                    onFailure = {
                        tvBalance.text = "Saldo: sin conexión"
                        tvLog.text = it.message ?: "Error"
                    }
                )
            }
        }
    }
}
