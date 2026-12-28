package com.nequi.nativeapp
import android.app.AlertDialog
import android.content.Intent
import android.graphics.*
import android.os.Bundle
import android.view.Gravity
import android.widget.*
import androidx.appcompat.app.AppCompatActivity
import org.json.*
class HomeActivity : AppCompatActivity() {
    private lateinit var tvUserName: TextView
    private lateinit var tvBalance: TextView
    private lateinit var tvTotal: TextView
    private lateinit var llContent: LinearLayout
    private lateinit var tabInicio: TextView
    private lateinit var tabMovs: TextView
    private lateinit var tabServ: TextView
    private var balanceCents = 0L
    private var hideBalance = false
    private var currentTab = 0
    private var lastMovs = JSONArray()
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ApiClient.init(applicationContext)
        setContentView(R.layout.activity_home)
        tvUserName = findViewById(R.id.tvUserName); tvBalance = findViewById(R.id.tvBalance)
        tvTotal = findViewById(R.id.tvTotal); llContent = findViewById(R.id.llContent)
        tabInicio = findViewById(R.id.tabInicio); tabMovs = findViewById(R.id.tabMovs); tabServ = findViewById(R.id.tabServ)
        findViewById<TextView>(R.id.btnToggleBalance).setOnClickListener { hideBalance = !hideBalance; renderBalance() }
        findViewById<TextView>(R.id.btnRefresh).setOnClickListener { loadWallet() }
        findViewById<Button>(R.id.btnDetail).setOnClickListener { selectTab(1) }
        tabInicio.setOnClickListener { selectTab(0) }; tabMovs.setOnClickListener { selectTab(1) }; tabServ.setOnClickListener { selectTab(2) }
        findViewById<Button>(R.id.btnFabSend).setOnClickListener {
            AlertDialog.Builder(this).setTitle("¿Qué quieres hacer?")
                .setItems(arrayOf("Enviar a Nequi", "Enviar a Llave Bre-B")) { _, i ->
                    startActivity(Intent(this, SendActivity::class.java).putExtra("channel", if (i == 0) "nequi" else "key"))
                }.show()
        }
        renderTab()
    }
    override fun onResume() { super.onResume(); loadWallet() }
    private fun renderBalance() {
        val txt = if (hideBalance) "$ ••••••" else ApiClient.formatCop(balanceCents)
        tvBalance.text = txt; tvTotal.text = "Total $txt"
    }
    private fun selectTab(tab: Int) {
        currentTab = tab
        listOf(tabInicio, tabMovs, tabServ).forEachIndexed { i, tv ->
            tv.setBackgroundResource(if (i == tab) R.drawable.bg_tab_active else 0)
            tv.setTextColor(Color.parseColor(if (i == tab) "#200020" else "#6B5E75"))
        }
        renderTab()
    }
    private fun loadWallet() {
        ApiClient.getWallet { res -> runOnUiThread { res.fold(onSuccess = { raw -> try {
            val o = JSONObject(raw); val u = o.optJSONObject("user")
            tvUserName.text = listOf(u?.optString("name", "") ?: "", u?.optString("firstName", "") ?: "", o.optString("name", "")).firstOrNull { it.isNotBlank() && !it.equals("Hola", true) } ?: "Usuario"
            balanceCents = when { o.has("availableCents") -> o.optLong("availableCents", 0L); o.has("balanceCents") -> o.optLong("balanceCents", 0L); u != null && u.has("balanceCents") -> u.optLong("balanceCents", 0L); else -> 0L }
            lastMovs = o.optJSONArray("movements") ?: JSONArray(); renderBalance(); if (currentTab == 1) renderTab()
        } catch (_: Exception) {} }, onFailure = {}) } }
    }
    private fun renderTab() {
        llContent.removeAllViews()
        if (currentTab == 1) { renderMovs(); return }
        addBanners(); addSection("Sugeridos Nequi", listOf("Paypal", "Tigo", "Crédito", "WOM", "Bre-B", "Bolsillos", "Colchón"))
        addSection("♡  Tus favoritos", listOf("Negocios", "Tigo", "Tarjeta", "Crédito", "Bolsillos"))
    }
    private fun addBanners() {
        val hs = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(40, 0, 40, 24) }
        listOf("Tu iPhone ahora es tu tarjeta" to "Actualiza tu app y actívala", "Organiza tu plata" to "En Nequi te ayudamos a lograrlo", "App Nequi Negocios" to "Cobra fácil y vende más").forEach { (t, s) ->
            val card = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundResource(R.drawable.bg_banner_card); setPadding(40, 36, 40, 36); layoutParams = LinearLayout.LayoutParams(780, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginEnd = 28 } }
            card.addView(TextView(this).apply { text = t; setTextColor(Color.parseColor("#200020")); textSize = 16f; setTypeface(null, Typeface.BOLD) })
            card.addView(TextView(this).apply { text = s; setTextColor(Color.parseColor("#4A3F55")); textSize = 13f; setPadding(0, 12, 0, 0) })
            row.addView(card)
        }
        hs.addView(row); llContent.addView(hs)
    }
    private fun addSection(title: String, items: List<String>) {
        llContent.addView(TextView(this).apply { text = title; setTextColor(Color.parseColor("#200020")); textSize = 16f; setPadding(44, 24, 44, 16) })
        val hs = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(40, 0, 40, 16) }
        items.forEach { label ->
            val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; layoutParams = LinearLayout.LayoutParams(210, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginEnd = 20 }; setOnClickListener { if (label == "Bre-B") startActivity(Intent(this@HomeActivity, SendActivity::class.java).putExtra("channel", "key")) } }
            col.addView(TextView(this).apply { text = label.take(5); gravity = Gravity.CENTER; setBackgroundResource(R.drawable.bg_tile_white); setTextColor(Color.parseColor("#200020")); textSize = 13f; setTypeface(null, Typeface.BOLD); layoutParams = LinearLayout.LayoutParams(180, 180) })
            col.addView(TextView(this).apply { text = label; gravity = Gravity.CENTER; setTextColor(Color.parseColor("#200020")); textSize = 12f; setPadding(0, 12, 0, 0) })
            row.addView(col)
        }
        hs.addView(row); llContent.addView(hs)
    }
    private fun renderMovs() {
        llContent.addView(TextView(this).apply { text = "Movimientos recientes"; setTextColor(Color.parseColor("#200020")); textSize = 16f; setTypeface(null, Typeface.BOLD); setPadding(44, 8, 44, 16) })
        for (i in 0 until minOf(lastMovs.length(), 25)) {
            val mv = lastMovs.optJSONObject(i) ?: continue; val inc = mv.optString("kind", "outgoing") == "incoming"
            val card = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundResource(R.drawable.bg_tile_white); setPadding(36, 26, 36, 26); layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { setMargins(40, 0, 40, 18) }; setOnClickListener { startActivity(Intent(this@HomeActivity, ReceiptActivity::class.java).putExtra("movement_json", mv.toString())) } }
            card.addView(TextView(this).apply { text = mv.optString("recipientName", mv.optString("counterpart", "Movimiento")); setTextColor(Color.parseColor("#200020")); textSize = 15f; setTypeface(null, Typeface.BOLD) })
            card.addView(TextView(this).apply { text = "${if (inc) "+" else "-"} ${ApiClient.formatCop(mv.optLong("amountCents", 0L))}  •  ${mv.optString("createdAt", "").take(16).replace("T", " ")}"; setTextColor(Color.parseColor(if (inc) "#0A8754" else "#DA0081")); textSize = 14f })
            llContent.addView(card)
        }
    }
}
