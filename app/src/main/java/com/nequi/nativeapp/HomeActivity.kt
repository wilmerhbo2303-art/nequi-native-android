package com.nequi.nativeapp

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONArray
import org.json.JSONObject

class HomeActivity : AppCompatActivity() {
    private lateinit var tvUserName: TextView
    private lateinit var tvBalance: TextView
    private lateinit var btnToggleBalance: Button
    private lateinit var llMovements: LinearLayout

    private var lastBalanceCents: Long = 0L
    private var hideBalance: Boolean = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ApiClient.init(applicationContext)
        setContentView(R.layout.activity_home)

        tvUserName = findViewById(R.id.tvUserName)
        tvBalance = findViewById(R.id.tvBalance)
        btnToggleBalance = findViewById(R.id.btnToggleBalance)
        llMovements = findViewById(R.id.llMovements)

        btnToggleBalance.setOnClickListener {
            hideBalance = !hideBalance
            btnToggleBalance.text = if (hideBalance) "Mostrar" else "Ocultar"
            renderBalance()
        }

        findViewById<Button>(R.id.btnRefresh).setOnClickListener { loadWallet() }

        findViewById<Button>(R.id.btnSendNequi).setOnClickListener {
            startActivity(Intent(this, SendActivity::class.java).putExtra("channel", "nequi"))
        }

        findViewById<Button>(R.id.btnSendKey).setOnClickListener {
            startActivity(Intent(this, SendActivity::class.java).putExtra("channel", "key"))
        }
    }

    override fun onResume() {
        super.onResume()
        loadWallet()
    }

    private fun renderBalance() {
        tvBalance.text = if (hideBalance) "$ ••••••" else ApiClient.formatCop(lastBalanceCents)
    }

    private fun loadWallet() {
        tvBalance.text = "Cargando..."
        ApiClient.getWallet { res ->
            runOnUiThread {
                res.fold(
                    onSuccess = { raw ->
                        try {
                            val obj = JSONObject(raw)
                            val user = obj.optJSONObject("user")
                            val name = user?.optString("name", "")?.ifBlank { obj.optString("name", "Hola") }
                                ?: obj.optString("name", "Hola")
                            tvUserName.text = "Hola, $name"

                            lastBalanceCents = when {
                                obj.has("availableCents") -> obj.optLong("availableCents", 0L)
                                obj.has("balanceCents") -> obj.optLong("balanceCents", 0L)
                                user != null && user.has("balanceCents") -> user.optLong("balanceCents", 0L)
                                else -> 0L
                            }
                            renderBalance()

                            val movs = obj.optJSONArray("movements") ?: JSONArray()
                            renderMovements(movs)
                        } catch (e: Exception) {
                            tvBalance.text = "Error JSON"
                        }
                    },
                    onFailure = {
                        tvBalance.text = "Sin conexión"
                    }
                )
            }
        }
    }

    private fun renderMovements(movs: JSONArray) {
        llMovements.removeAllViews()
        if (movs.length() == 0) {
            val empty = TextView(this).apply {
                text = "Aún no tienes movimientos"
                setTextColor(Color.parseColor("#666666"))
                setPadding(16, 24, 16, 24)
            }
            llMovements.addView(empty)
            return
        }
        val limit = minOf(movs.length(), 25)
        for (i in 0 until limit) {
            val mv = movs.optJSONObject(i) ?: continue
            val kind = mv.optString("kind", "outgoing")
            val amountCents = mv.optLong("amountCents", 0L)
            val counterpart = mv.optString("recipientName", mv.optString("counterpart", "Movimiento"))
            val date = mv.optString("createdAt", "").take(16).replace("T", " ")
            val sign = if (kind == "incoming") "+" else "-"

            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setBackgroundResource(R.drawable.bg_card_white)
                setPadding(36, 28, 36, 28)
                val lp = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
                lp.bottomMargin = 20
                layoutParams = lp
                setOnClickListener {
                    startActivity(
                        Intent(this@HomeActivity, ReceiptActivity::class.java)
                            .putExtra("movement_json", mv.toString())
                    )
                }
            }

            val tvTitle = TextView(this).apply {
                text = counterpart
                setTextColor(Color.parseColor("#200020"))
                textSize = 15f
                setTypeface(null, android.graphics.Typeface.BOLD)
            }
            val tvSub = TextView(this).apply {
                text = "$sign ${ApiClient.formatCop(amountCents)}  •  $date"
                setTextColor(if (kind == "incoming") Color.parseColor("#0A8754") else Color.parseColor("#DA0081"))
                textSize = 14f
            }
            card.addView(tvTitle)
            card.addView(tvSub)
            llMovements.addView(card)
        }
    }
}
