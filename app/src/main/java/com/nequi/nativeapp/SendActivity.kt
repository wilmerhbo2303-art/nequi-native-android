package com.nequi.nativeapp

import android.content.Intent
import android.os.Bundle
import android.text.InputType
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject
import java.util.UUID

class SendActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ApiClient.init(applicationContext)
        setContentView(R.layout.activity_send)

        val channel = intent.getStringExtra("channel") ?: "nequi"
        val isKey = channel == "key"

        val tvTitle = findViewById<TextView>(R.id.tvSendTitle)
        val etRecipient = findViewById<EditText>(R.id.etRecipient)
        val btnLookup = findViewById<Button>(R.id.btnLookupKey)
        val etName = findViewById<EditText>(R.id.etRecipientName)
        val etBank = findViewById<EditText>(R.id.etBank)
        val etAmount = findViewById<EditText>(R.id.etAmount)
        val etDesc = findViewById<EditText>(R.id.etDescription)
        val tvStatus = findViewById<TextView>(R.id.tvSendStatus)

        if (isKey) {
            tvTitle.text = "Enviar a Llave Bre-B"
            etRecipient.hint = "Escribe la llave Bre-B"
            etRecipient.inputType = InputType.TYPE_CLASS_TEXT
            btnLookup.visibility = View.VISIBLE
            etBank.visibility = View.VISIBLE
            etBank.setText("BRE-B")
        } else {
            tvTitle.text = "Enviar a Nequi"
            etRecipient.hint = "Celular destino (10 dígitos)"
            etRecipient.inputType = InputType.TYPE_CLASS_PHONE
        }

        btnLookup.setOnClickListener {
            val key = etRecipient.text.toString().trim()
            if (key.length < 3) {
                tvStatus.text = "Escribe una llave válida"
                return@setOnClickListener
            }
            tvStatus.text = "Consultando llave..."
            ApiClient.lookupKey(key) { res ->
                runOnUiThread {
                    res.fold(
                        onSuccess = { raw ->
                            try {
                                val obj = JSONObject(raw)
                                etName.setText(obj.optString("name", ""))
                                val bank = obj.optString("bank", "BRE-B")
                                if (bank.isNotBlank()) etBank.setText(bank)
                                tvStatus.text = "Destinatario encontrado"
                            } catch (e: Exception) {
                                tvStatus.text = "No se pudo leer respuesta"
                            }
                        },
                        onFailure = { tvStatus.text = it.message ?: "Error consultando llave" }
                    )
                }
            }
        }

        findViewById<Button>(R.id.btnConfirmSend).setOnClickListener {
            val target = etRecipient.text.toString().trim()
            val name = etName.text.toString().trim()
            val amountPesos = etAmount.text.toString().trim().toLongOrNull() ?: 0L
            if (target.isEmpty() || amountPesos <= 0L) {
                tvStatus.text = "Completa el destinatario y un monto válido"
                return@setOnClickListener
            }
            val amountCents = amountPesos * 100L
            val payload = JSONObject()
                .put("amountCents", amountCents)
                .put("baseAmountCents", amountCents)
                .put("tipCents", 0)
                .put("requestId", UUID.randomUUID().toString())
                .put("channel", channel)

            if (isKey) {
                payload.put("recipientKey", target)
                payload.put("bank", etBank.text.toString().trim().ifEmpty { "BRE-B" })
            } else {
                payload.put("recipientPhone", target)
            }
            if (name.isNotEmpty()) payload.put("recipientName", name)
            val desc = etDesc.text.toString().trim()
            if (desc.isNotEmpty()) payload.put("description", desc)

            tvStatus.text = "Enviando..."
            ApiClient.createTransfer(payload.toString()) { res ->
                runOnUiThread {
                    res.fold(
                        onSuccess = { mvJson ->
                            startActivity(
                                Intent(this, ReceiptActivity::class.java)
                                    .putExtra("movement_json", mvJson)
                            )
                            finish()
                        },
                        onFailure = { tvStatus.text = it.message ?: "Error al enviar" }
                    )
                }
            }
        }
    }
}
