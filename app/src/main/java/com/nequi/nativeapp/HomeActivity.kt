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
    private lateinit var tvUserName: TextView; private lateinit var tvBalance: TextView; private lateinit var tvTotal: TextView
    private lateinit var llContent: LinearLayout; private lateinit var tabInicio: LinearLayout; private lateinit var tabMovs: LinearLayout; private lateinit var tabServ: LinearLayout
    private lateinit var ivTabInicio: ImageView; private lateinit var ivTabMovs: ImageView; private lateinit var ivTabServ: ImageView
    private var balanceCents = 0L; private var hideBalance = false; private var currentTab = 0; private var lastMovs = JSONArray()
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); ApiClient.init(applicationContext); setContentView(R.layout.activity_home)
        tvUserName = findViewById(R.id.tvUserName); tvBalance = findViewById(R.id.tvBalance); tvTotal = findViewById(R.id.tvTotal)
        llContent = findViewById(R.id.llContent); tabInicio = findViewById(R.id.tabInicio); tabMovs = findViewById(R.id.tabMovs); tabServ = findViewById(R.id.tabServ)
        ivTabInicio = findViewById(R.id.ivTabInicio); ivTabMovs = findViewById(R.id.ivTabMovs); ivTabServ = findViewById(R.id.ivTabServ)
        AssetLoader.load(this, "orig/user_image.svg", findViewById(R.id.ivAvatar), Color.WHITE)
        AssetLoader.load(this, "orig/noti.svg", findViewById(R.id.ivNoti), Color.WHITE)
        AssetLoader.load(this, "orig/ic_help_login.svg", findViewById(R.id.ivHelp), Color.WHITE)
        AssetLoader.load(this, "orig/lock.svg", findViewById(R.id.ivLock), Color.WHITE)
        AssetLoader.load(this, "orig/ic_visibility_off.svg", findViewById(R.id.btnToggleBalance), Color.WHITE)
        findViewById<ImageView>(R.id.btnToggleBalance).setOnClickListener { hideBalance = !hideBalance; renderBalance() }
        findViewById<ImageView>(R.id.ivNoti).setOnClickListener { loadWallet() }
        findViewById<Button>(R.id.btnDetail).setOnClickListener { selectTab(1) }
        tabInicio.setOnClickListener { selectTab(0) }; tabMovs.setOnClickListener { selectTab(1) }; tabServ.setOnClickListener { selectTab(2) }
        findViewById<Button>(R.id.btnFabSend).setOnClickListener {
            AlertDialog.Builder(this).setTitle("¿Qué quieres hacer?").setItems(arrayOf("Enviar a Nequi", "Enviar a Llave Bre-B")) { _, i ->
                startActivity(Intent(this, SendActivity::class.java).putExtra("channel", if (i == 0) "nequi" else "key"))
            }.show()
        }
        selectTab(0)
    }
    override fun onResume() { super.onResume(); loadWallet() }
    private fun renderBalance() { val t = if (hideBalance) "$ ••••••" else ApiClient.formatCop(balanceCents); tvBalance.text = t; tvTotal.text = "Total $t" }
    private fun selectTab(tab: Int) {
        currentTab = tab
        listOf(tabInicio, tabMovs, tabServ).forEachIndexed { i, v -> v.setBackgroundResource(if (i == tab) R.drawable.bg_tab_active else 0) }
        AssetLoader.load(this, if (tab == 0) "orig/home_selected.svg" else "orig/home.svg", ivTabInicio)
        AssetLoader.load(this, if (tab == 1) "orig/movements_selected.svg" else "orig/movements.svg", ivTabMovs)
        AssetLoader.load(this, "orig/services.svg", ivTabServ)
        llContent.removeAllViews()
        if (tab == 1) { renderMovs(); return }
        addBanners()
        addSection("Sugeridos Nequi", listOf("Paypal" to "orig/paypal.svg", "Tigo" to "orig/tigo.png", "Crédito" to "orig/ico_money.svg", "WOM" to "orig/wom.svg", "Bre-B" to "orig/bre_b.svg", "Bolsillos" to "orig/bolsillos.svg", "Colchón" to "orig/colchon.svg"))
        addSection("♡  Tus favoritos", listOf("Negocios" to "orig/ic_mi_negocio.svg", "Tigo" to "orig/tigo.png", "Tarjeta" to "orig/ic_disponible_new.svg", "Crédito" to "orig/ico_money.svg", "Bolsillos" to "orig/bolsillos.svg"))
    }
    private fun loadWallet() {
        ApiClient.getWallet { res -> runOnUiThread { res.fold(onSuccess = { raw -> try {
            val o = JSONObject(raw); val u = o.optJSONObject("user")
            tvUserName.text = listOf(u?.optString("fullName", "") ?: "", u?.optString("firstName", "") ?: "", o.optString("name", "")).firstOrNull { it.isNotBlank() && !it.equals("Hola", true) } ?: "Usuario"
            balanceCents = when { o.has("availableCents") -> o.optLong("availableCents", 0L); o.has("balanceCents") -> o.optLong("balanceCents", 0L); u != null && u.has("balanceCents") -> u.optLong("balanceCents", 0L); else -> 0L }
            lastMovs = o.optJSONArray("movements") ?: JSONArray(); renderBalance(); if (currentTab == 1) selectTab(1)
        } catch (_: Exception) {} }, onFailure = {}) } }
    }
    private fun addBanners() {
        val hs = HorizontalScrollView(this)
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(40,0,40,20) }
        listOf(Triple("Tu iPhone ahora es tu tarjeta","Actualiza tu app y actívala","banners/ic_banner_info.png"),Triple("Organiza tu plata","En Nequi te ayudamos a lograrlo","banners/ic_banner_info.png"),Triple("Tu factura Movistar","Págala fácil y sin enredos","banners/movistar.png")).forEach { (ti,su,a) ->
            val c = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setBackgroundResource(R.drawable.bg_banner_card); setPadding(36,28,32,28); layoutParams = LinearLayout.LayoutParams(780,-2).apply { marginEnd = 24 } }
            val tx = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; layoutParams = LinearLayout.LayoutParams(0,-2,1f) }
            tx.addView(TextView(this).apply { text = ti; setTextColor(Color.parseColor("#200020")); textSize = 15f; setTypeface(null,Typeface.BOLD) })
            tx.addView(TextView(this).apply { text = su; setTextColor(Color.parseColor("#4A3F55")); textSize = 12f })
            val iv = ImageView(this).apply { scaleType = ImageView.ScaleType.FIT_CENTER; layoutParams = LinearLayout.LayoutParams(150,150) }
            AssetLoader.load(this,a,iv,null,150); c.addView(tx); c.addView(iv); row.addView(c)
        }
        hs.addView(row); llContent.addView(hs)
    }
    private fun addSection(title: String, items: List<Pair<String, String>>) {
        llContent.addView(TextView(this).apply { text = title; setTextColor(Color.parseColor("#200020")); textSize = 16f; setPadding(44, 20, 44, 14) })
        val hs = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(40, 0, 40, 14) }
        items.forEach { (label, icon) ->
            val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; layoutParams = LinearLayout.LayoutParams(210, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginEnd = 18 }; setOnClickListener { if (label == "Bre-B") startActivity(Intent(this@HomeActivity, SendActivity::class.java).putExtra("channel", "key")) } }
            val iv = ImageView(this).apply { setBackgroundResource(R.drawable.bg_tile_white); setPadding(34, 34, 34, 34); layoutParams = LinearLayout.LayoutParams(180, 180) }
            AssetLoader.load(this, icon, iv); col.addView(iv)
            col.addView(TextView(this).apply { text = label; gravity = Gravity.CENTER; setTextColor(Color.parseColor("#200020")); textSize = 12f; setPadding(0, 10, 0, 0) })
            row.addView(col)
        }
        hs.addView(row); llContent.addView(hs)
    }
    private fun renderMovs() {
        for (i in 0 until minOf(lastMovs.length(), 25)) {
            val mv = lastMovs.optJSONObject(i) ?: continue; val inc = mv.optString("kind", "outgoing") == "incoming"
            val card = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundResource(R.drawable.bg_tile_white); setPadding(36, 26, 36, 26); layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { setMargins(40, 0, 40, 18) }; setOnClickListener { startActivity(Intent(this@HomeActivity, ReceiptActivity::class.java).putExtra("movement_json", mv.toString())) } }
            card.addView(TextView(this).apply { text = mv.optString("recipientName", mv.optString("counterpart", "Movimiento")); setTextColor(Color.parseColor("#200020")); textSize = 15f; setTypeface(null, Typeface.BOLD) })
            card.addView(TextView(this).apply { text = "${if (inc) "+" else "-"} ${ApiClient.formatCop(mv.optLong("amountCents", 0L))}  •  ${mv.optString("createdAt", "").take(16).replace("T", " ")}"; setTextColor(Color.parseColor(if (inc) "#0A8754" else "#DA0081")); textSize = 14f })
            llContent.addView(card)
        }
    }
}
