package de.bobsbrain.pocketoverlay

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.BitmapFactory
import android.graphics.Color
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity() {
    companion object {
        private val ENERGY_NAMES = arrayOf(
            "Pflanze", "Feuer", "Wasser", "Elektro", "Psycho", "Kampf", "Finsternis", "Metall"
        )
    }

    private lateinit var tvOverlayStatus: TextView
    private lateinit var btnGrantOverlay: Button
    private lateinit var btnStartOverlay: Button
    private lateinit var btnStopOverlay: Button
    private lateinit var tvMetaStatus: TextView
    private lateinit var btnUpdateMeta: Button
    private lateinit var btnTestScreenshot: Button
    private lateinit var tvTestResult: TextView
    private lateinit var tvStatsTitle: TextView
    private lateinit var btnFilterAll: Button
    private lateinit var btnFilter7d: Button
    private lateinit var btnFilterToday: Button
    private lateinit var btnExportCsv: Button
    private lateinit var btnClearHistory: Button
    private lateinit var containerDeckStats: LinearLayout
    private lateinit var containerMatchHistory: LinearLayout

    private lateinit var engine: EngineBridge
    private lateinit var analyzer: BattleScreenAnalyzer
    private lateinit var matchLogStore: MatchLogStore
    private lateinit var metaUpdater: MetaDataUpdater

    private var selectedDaysFilter = 0 // 0 = Alle, 7 = 7 Tage, 1 = Heute

    private val projectionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val svcIntent = Intent(this, OverlayService::class.java).apply {
                putExtra(OverlayService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(OverlayService.EXTRA_RESULT_DATA, result.data)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(svcIntent)
            } else {
                startService(svcIntent)
            }
            Toast.makeText(this, "Gegner-Tracker gestartet!", Toast.LENGTH_SHORT).show()
        } else {
            Toast.makeText(this, "Bildschirmaufnahme nicht freigegeben.", Toast.LENGTH_SHORT).show()
        }
    }

    private val pickImageLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) analyzeTestScreenshot(uri)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tvOverlayStatus = findViewById(R.id.tvOverlayStatus)
        btnGrantOverlay = findViewById(R.id.btnGrantOverlay)
        btnStartOverlay = findViewById(R.id.btnStartOverlay)
        btnStopOverlay = findViewById(R.id.btnStopOverlay)
        tvMetaStatus = findViewById(R.id.tvMetaStatus)
        btnUpdateMeta = findViewById(R.id.btnUpdateMeta)
        btnTestScreenshot = findViewById(R.id.btnTestScreenshot)
        tvTestResult = findViewById(R.id.tvTestResult)
        tvStatsTitle = findViewById(R.id.tvStatsTitle)
        btnFilterAll = findViewById(R.id.btnFilterAll)
        btnFilter7d = findViewById(R.id.btnFilter7d)
        btnFilterToday = findViewById(R.id.btnFilterToday)
        btnExportCsv = findViewById(R.id.btnExportCsv)
        btnClearHistory = findViewById(R.id.btnClearHistory)
        containerDeckStats = findViewById(R.id.containerDeckStats)
        containerMatchHistory = findViewById(R.id.containerMatchHistory)

        engine = EngineBridge(this)
        analyzer = BattleScreenAnalyzer(engine)
        matchLogStore = MatchLogStore(this)
        metaUpdater = MetaDataUpdater(this)

        tvMetaStatus.text = metaUpdater.readMetaSummary()

        btnGrantOverlay.setOnClickListener {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        }

        btnStartOverlay.setOnClickListener {
            if (!Settings.canDrawOverlays(this)) {
                Toast.makeText(this, "Bitte zuerst Overlay-Berechtigung erteilen.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            projectionLauncher.launch(mpm.createScreenCaptureIntent())
        }

        btnStopOverlay.setOnClickListener {
            stopService(Intent(this, OverlayService::class.java))
            Toast.makeText(this, "Tracker-Overlay gestoppt.", Toast.LENGTH_SHORT).show()
            containerDeckStats.postDelayed({ refreshMatchStats() }, 300)
        }

        btnUpdateMeta.setOnClickListener {
            btnUpdateMeta.isEnabled = false
            tvMetaStatus.text = "Lade neueste Turnier- & Kartendaten..."
            lifecycleScope.launch {
                val res = metaUpdater.updateFromGitHub()
                res.onSuccess { summary ->
                    engine.reload()
                    tvMetaStatus.text = summary
                    Toast.makeText(this@MainActivity, "Meta-Daten aktualisiert!", Toast.LENGTH_SHORT).show()
                }.onFailure { err ->
                    tvMetaStatus.text = "Update fehlgeschlagen: ${err.message}"
                }
                btnUpdateMeta.isEnabled = true
            }
        }

        btnTestScreenshot.setOnClickListener {
            pickImageLauncher.launch("image/*")
        }

        btnFilterAll.setOnClickListener { setDaysFilter(0) }
        btnFilter7d.setOnClickListener { setDaysFilter(7) }
        btnFilterToday.setOnClickListener { setDaysFilter(1) }

        btnExportCsv.setOnClickListener {
            val filtered = matchLogStore.filterByDays(matchLogStore.loadAll(), selectedDaysFilter)
            if (filtered.isEmpty()) {
                Toast.makeText(this, "Keine Partien zum Exportieren.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            val csv = matchLogStore.exportCsv(filtered)
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, "Pocket Gegner-Statistik (${filtered.size} Partien)")
                putExtra(Intent.EXTRA_TEXT, csv)
            }
            startActivity(Intent.createChooser(sendIntent, "Partien-Log exportieren"))
        }

        btnClearHistory.setOnClickListener {
            AlertDialog.Builder(this)
                .setTitle("Verlauf löschen")
                .setMessage("Alle gespeicherten Partien und Deck-Statistiken löschen?")
                .setPositiveButton("Löschen") { _, _ ->
                    matchLogStore.clearAll()
                    refreshMatchStats()
                }
                .setNegativeButton("Abbrechen", null)
                .show()
        }

        lifecycleScope.launch {
            engine.init()
        }
        setDaysFilter(0)
    }

    override fun onResume() {
        super.onResume()
        val ok = Settings.canDrawOverlays(this)
        tvOverlayStatus.text = if (ok) {
            "Overlay-Berechtigung: Erteilt ✓"
        } else {
            "Overlay-Berechtigung: Fehlt — bitte unten freigeben."
        }
        btnGrantOverlay.isEnabled = !ok
        refreshMatchStats()
    }

    private fun setDaysFilter(days: Int) {
        selectedDaysFilter = days
        val active = ColorStateList.valueOf(0xFF2563EB.toInt())
        val inactive = ColorStateList.valueOf(0xFF334155.toInt())
        btnFilterAll.backgroundTintList = if (days == 0) active else inactive
        btnFilter7d.backgroundTintList = if (days == 7) active else inactive
        btnFilterToday.backgroundTintList = if (days == 1) active else inactive
        refreshMatchStats()
    }

    private fun refreshMatchStats() {
        val allEntries = matchLogStore.loadAll()
        val entries = matchLogStore.filterByDays(allEntries, selectedDaysFilter)
        val totalW = entries.count { it.outcome == "WIN" }
        val totalL = entries.count { it.outcome == "LOSS" }
        val recordSuffix = if (totalW + totalL > 0) " · ${totalW}S–${totalL}N" else ""
        tvStatsTitle.text = "Gegner-Deck-Statistik (${entries.size} Partien$recordSuffix)"
        btnClearHistory.isEnabled = allEntries.isNotEmpty()
        btnExportCsv.isEnabled = entries.isNotEmpty()

        containerDeckStats.removeAllViews()
        containerMatchHistory.removeAllViews()

        if (entries.isEmpty()) {
            containerDeckStats.addView(hintView("Keine Partien in diesem Zeitraum. Beendete Kämpfe werden automatisch geloggt."))
            containerMatchHistory.addView(hintView("Keine Partien vorhanden."))
            return
        }

        val stats = matchLogStore.computeDeckStats(entries)
        for (st in stats) {
            val pct = (st.share * 100).roundToInt()
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setBackgroundColor(0xFF1E293B.toInt())
                setPadding(dpToPx(10), dpToPx(8), dpToPx(10), dpToPx(8))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpToPx(6) }
            }
            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
            }
            val tvName = TextView(this).apply {
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                text = st.deckName
                setTextColor(Color.WHITE)
                textSize = 13f
            }
            val decided = st.wins + st.losses
            val wrSuffix = if (decided > 0) {
                val wr = (st.wins * 100.0 / decided).roundToInt()
                " · ${st.wins}S–${st.losses}N ($wr%)"
            } else ""
            val tvCount = TextView(this).apply {
                text = "${st.count}× ($pct%)$wrSuffix"
                val wrVal = if (decided > 0) (st.wins * 100.0 / decided).roundToInt() else -1
                setTextColor(
                    when {
                        wrVal >= 55 -> 0xFF86EFAC.toInt()
                        wrVal in 0..45 -> 0xFFFCA5A5.toInt()
                        else -> 0xFF93C5FD.toInt()
                    }
                )
                textSize = 12f
                setTypeface(null, android.graphics.Typeface.BOLD)
            }
            topRow.addView(tvName)
            topRow.addView(tvCount)

            val barBg = LinearLayout(this).apply {
                setBackgroundColor(0xFF334155.toInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    dpToPx(5)
                ).apply { topMargin = dpToPx(5) }
            }
            val barFill = View(this).apply {
                setBackgroundColor(0xFF2563EB.toInt())
                layoutParams = LinearLayout.LayoutParams(
                    0,
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    st.share.toFloat().coerceIn(0.03f, 1f)
                )
            }
            val barRest = View(this).apply {
                layoutParams = LinearLayout.LayoutParams(
                    0,
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    (1f - st.share.toFloat()).coerceAtLeast(0f)
                )
            }
            barBg.addView(barFill)
            barBg.addView(barRest)

            card.addView(topRow)
            card.addView(barBg)
            containerDeckStats.addView(card)
        }

        val fmt = SimpleDateFormat("dd.MM. HH:mm", Locale.GERMANY)
        for (m in entries.take(20)) {
            val energyTxt = if (m.energy in ENERGY_NAMES.indices) " · ${ENERGY_NAMES[m.energy]}" else ""
            val probTxt = if (m.deckProb > 0) " (${(m.deckProb * 100).roundToInt()}%)" else ""
            val outcomeBadge = when (m.outcome) {
                "WIN" -> " · ✓ Sieg"
                "LOSS" -> " · ✕ Niederlage"
                "DRAW" -> " · = Remis"
                else -> ""
            }
            val headColor = when (m.outcome) {
                "WIN" -> 0xFF86EFAC.toInt()
                "LOSS" -> 0xFFFCA5A5.toInt()
                "DRAW" -> 0xFFFDE047.toInt()
                else -> Color.WHITE
            }
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setBackgroundColor(0xFF1E293B.toInt())
                setPadding(dpToPx(10), dpToPx(7), dpToPx(10), dpToPx(7))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpToPx(5) }
            }
            val tvHead = TextView(this).apply {
                text = "${fmt.format(Date(m.timestampMs))} · ${m.deckName}$probTxt$energyTxt$outcomeBadge"
                setTextColor(headColor)
                textSize = 12f
                setTypeface(null, android.graphics.Typeface.BOLD)
            }
            val tvCards = TextView(this).apply {
                text = if (m.playedCards.isNotEmpty()) m.playedCards.joinToString(", ") else "Keine Karten"
                setTextColor(0xFFCBD5E1.toInt())
                textSize = 11f
            }
            row.addView(tvHead)
            row.addView(tvCards)
            containerMatchHistory.addView(row)
        }
    }

    private fun hintView(msg: String): TextView = TextView(this).apply {
        text = msg
        setTextColor(0xFF94A3B8.toInt())
        textSize = 12f
    }

    private fun dpToPx(dp: Int): Int = (dp * resources.displayMetrics.density).roundToInt()

    private fun analyzeTestScreenshot(uri: Uri) {
        tvTestResult.text = "Analysiere Screenshot..."
        lifecycleScope.launch {
            try {
                val bmp = contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
                if (bmp == null) {
                    tvTestResult.text = "Bild konnte nicht geladen werden."
                    return@launch
                }
                val counts = linkedMapOf<Int, Int>()
                analyzer.resetSession()
                val scan = analyzer.analyzeAndTrack(bmp, counts)
                bmp.recycle()

                val analysis = engine.analyzeOpponent(counts, scan.oppEnergy)
                val deckLine = analysis.decks.firstOrNull()?.let {
                    "${it.name} (${(it.prob * 100).roundToInt()}%, ${analysis.totalLists} Listen)"
                } ?: "Kein Deck erkannt"
                val threatLines = analysis.threats.take(5).joinToString("\n") {
                    "• ${it.de} (${(it.probRemaining * 100).roundToInt()}%) — ${it.groupName}"
                }
                tvTestResult.text = buildString {
                    appendLine("Scan: ${scan.statusText}")
                    appendLine("Deck: $deckLine")
                    if (threatLines.isNotEmpty()) {
                        appendLine("\nKann noch spielen:")
                        append(threatLines)
                    }
                }
            } catch (t: Throwable) {
                tvTestResult.text = "Fehler: ${t.message}"
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        analyzer.close()
        engine.destroy()
    }
}
