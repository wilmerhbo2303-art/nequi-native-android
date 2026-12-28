package com.nequi.nativeapp

import android.graphics.BitmapFactory
import android.os.Bundle
import android.widget.Button
import android.widget.ImageView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject

class ReceiptActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_receipt)

        val raw = intent.getStringExtra("movement_json") ?: "{}"
        val mv = try { JSONObject(raw) } catch (_: Exception) { JSONObject() }

        val channel = mv.optString("channel", "nequi")
        val assetPath = when (channel) {
            "key" -> "receipts/breb-key-immediate-reference.webp"
            "bank" -> "receipts/bank.webp"
            "qr" -> "receipts/qr.webp"
            else -> "receipts/nequi.webp"
        }

        val ivHeader = findViewById<ImageView>(R.id.ivReceiptHeader)
        try {
            assets.open(assetPath).use { ivHeader.setImageBitmap(BitmapFactory.decodeStream(it)) }
        } catch (_: Exception) {}

        val amountCents = mv.optLong("amountCents", 0L)
        val recipient = mv.optString("recipientName", mv.optString("counterpart", "—"))
        val phone = mv.optString("recipientPhone", "")
        val key = mv.optString("recipientKey", "")
        val bank = mv.optString("bank", if (channel == "nequi") "Nequi" else "BRE-B")
        val ref = mv.optString("reference", mv.optString("id", "—"))
        val date = mv.optString("createdAt", "—").replace("T", " ").take(19)
        val desc = mv.optString("description", "")

        findViewById<TextView>(R.id.tvReceiptAmount).text = ApiClient.formatCop(amountCents)

        val sb = StringBuilder()
        sb.append("Para: ").append(recipient).append("\n")
        if (phone.isNotBlank()) sb.append("Número: ").append(phone).append("\n")
        if (key.isNotBlank()) sb.append("Llave: ").append(key).append("\n")
        sb.append("Banco / Canal: ").append(bank).append("\n")
        sb.append("Referencia: ").append(ref).append("\n")
        sb.append("Fecha: ").append(date)
        if (desc.isNotBlank()) sb.append("\nMensaje: ").append(desc)

        findViewById<TextView>(R.id.tvReceiptDetails).text = sb.toString()
        findViewById<Button>(R.id.btnReceiptDone).setOnClickListener { finish() }
    }
}
