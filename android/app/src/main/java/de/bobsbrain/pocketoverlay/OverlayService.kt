package de.bobsbrain.pocketoverlay

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.text.Editable
import android.text.TextWatcher
import android.util.Log
import android.view.Gravity
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

class OverlayService : Service() {
    companion object {
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        private const val CHANNEL_ID = "pocket_overlay_channel"
        private const val NOTIF_ID = 1001
        private const val AUTO_SCAN_INTERVAL_MS = 1800L
        private const val AUTO_SCAN_IDLE_MS = 5000L
        private val ENERGY_NAMES = arrayOf(
            "Pflanze", "Feuer", "Wasser", "Elektro", "Psycho", "Kampf", "Finsternis", "Metall"
        )
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private lateinit var windowManager: WindowManager
    private lateinit var overlayView: View
    private lateinit var overlayParams: WindowManager.LayoutParams

    private lateinit var engine: EngineBridge
    private lateinit var analyzer: BattleScreenAnalyzer
    private lateinit var captureManager: ScreenCaptureManager
    private lateinit var matchLogStore: MatchLogStore

    private lateinit var layoutPill: View
    private lateinit var layoutExpanded: View
    private lateinit var layoutAddModal: View

    private lateinit var tvPillDeck: TextView
    private lateinit var tvPillThreat: TextView
    private lateinit var tvScanStatus: TextView
    private lateinit var tvDeckPrediction: TextView
    private lateinit var containerRemaining: LinearLayout
    private lateinit var containerPlayed: LinearLayout
    private lateinit var containerSearchResults: LinearLayout
    private lateinit var etCardSearch: EditText

    private lateinit var btnScan: Button
    private lateinit var btnToggle: Button
    private lateinit var btnCollapse: Button
    private lateinit var btnAutoScan: Button
    private lateinit var btnAddCard: Button
    private lateinit var btnResetMatch: Button
    private lateinit var btnCloseAddModal: Button
    private lateinit var btnEnergyToggle: Button

    private val playedCounts = linkedMapOf<Int, Int>()
    private var lastAnalysis = OpponentAnalysis()
    private var autoScanEnabled = true
    private var autoScanJob: Job? = null
    private var scanInProgress = false
    private var searchJob: Job? = null
    private var notInBattleStreak = 0
    private var resetOnNextBattle = false
    private var confirmedOppEnergy = -1
    private var pendingOppEnergy = -1
    private var energyFilterMuted = false
    private var detectedMatchOutcome = "UNKNOWN"
    private var lastLoggedMatchId = 0L
    private var currentMatchLogged = false

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        engine = EngineBridge(this)
        analyzer = BattleScreenAnalyzer(engine)
        captureManager = ScreenCaptureManager(this)
        matchLogStore = MatchLogStore(this)

        createNotificationChannel()
        inflateOverlay()

        scope.launch {
            val ok = engine.init()
            if (ok) {
                refreshAnalysis()
            } else {
                tvPillThreat.text = "Engine-Fehler"
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val resultCode = intent?.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
            ?: Activity.RESULT_CANCELED
        @Suppress("DEPRECATION")
        val resultData: Intent? = intent?.getParcelableExtra(EXTRA_RESULT_DATA)

        val notif = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIF_ID,
                notif,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } else {
            startForeground(NOTIF_ID, notif)
        }

        if (resultCode == Activity.RESULT_OK && resultData != null) {
            captureManager.start(resultCode, resultData) {
                autoScanJob?.cancel()
                tvScanStatus.text = "Bildschirmaufnahme beendet."
            }
            if (autoScanEnabled) startAutoScanLoop()
        } else {
            tvScanStatus.text = "Keine Bildschirmaufnahme aktiv (nur manueller Tracker)."
        }

        return START_NOT_STICKY
    }

    private fun inflateOverlay() {
        overlayView = LayoutInflater.from(this).inflate(R.layout.overlay_root, null)
        overlayParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 24
            y = 140
        }

        layoutPill = overlayView.findViewById(R.id.layoutPill)
        layoutExpanded = overlayView.findViewById(R.id.layoutExpanded)
        layoutAddModal = overlayView.findViewById(R.id.layoutAddModal)

        tvPillDeck = overlayView.findViewById(R.id.tvPillDeck)
        tvPillThreat = overlayView.findViewById(R.id.tvPillThreat)
        tvScanStatus = overlayView.findViewById(R.id.tvScanStatus)
        tvDeckPrediction = overlayView.findViewById(R.id.tvDeckPrediction)
        containerRemaining = overlayView.findViewById(R.id.containerRemaining)
        containerPlayed = overlayView.findViewById(R.id.containerPlayed)
        containerSearchResults = overlayView.findViewById(R.id.containerSearchResults)
        etCardSearch = overlayView.findViewById(R.id.etCardSearch)

        btnScan = overlayView.findViewById(R.id.btnScan)
        btnToggle = overlayView.findViewById(R.id.btnToggle)
        btnCollapse = overlayView.findViewById(R.id.btnCollapse)
        btnAutoScan = overlayView.findViewById(R.id.btnAutoScan)
        btnAddCard = overlayView.findViewById(R.id.btnAddCard)
        btnResetMatch = overlayView.findViewById(R.id.btnResetMatch)
        btnCloseAddModal = overlayView.findViewById(R.id.btnCloseAddModal)
        btnEnergyToggle = overlayView.findViewById(R.id.btnEnergyToggle)

        btnScan.setOnClickListener { runSingleScan() }
        btnToggle.setOnClickListener { toggleExpanded() }
        btnCollapse.setOnClickListener { toggleExpanded(forceCollapse = true) }

        btnEnergyToggle.setOnClickListener {
            energyFilterMuted = !energyFilterMuted
            refreshAnalysis()
        }

        btnAutoScan.setOnClickListener {
            autoScanEnabled = !autoScanEnabled
            btnAutoScan.text = if (autoScanEnabled) "Auto: AN" else "Auto: AUS"
            btnAutoScan.backgroundTintList = android.content.res.ColorStateList.valueOf(
                if (autoScanEnabled) 0xFF16A34A.toInt() else 0xFF475569.toInt()
            )
            if (autoScanEnabled) startAutoScanLoop() else autoScanJob?.cancel()
        }

        btnResetMatch.setOnClickListener {
            saveCurrentMatchIfNeeded()
            playedCounts.clear()
            analyzer.resetSession()
            notInBattleStreak = 0
            resetOnNextBattle = false
            confirmedOppEnergy = -1
            pendingOppEnergy = -1
            energyFilterMuted = false
            detectedMatchOutcome = "UNKNOWN"
            lastLoggedMatchId = 0L
            currentMatchLogged = false
            lastAnalysis = OpponentAnalysis()
            tvScanStatus.text = "Neue Partie gestartet — alle Karten zurückgesetzt."
            refreshAnalysis()
        }

        btnAddCard.setOnClickListener { openAddModal() }
        btnCloseAddModal.setOnClickListener { closeAddModal() }

        etCardSearch.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                val q = s?.toString()?.trim() ?: ""
                searchJob?.cancel()
                searchJob = scope.launch {
                    if (q.isEmpty()) {
                        renderQuickAddList()
                    } else {
                        delay(150)
                        val results = engine.searchCards(q)
                        renderSearchList(results)
                    }
                }
            }
        })

        // Verschiebbare Pill-Leiste
        layoutPill.setOnTouchListener(object : View.OnTouchListener {
            var initX = 0
            var initY = 0
            var touchX = 0f
            var touchY = 0f
            var moved = false

            override fun onTouch(v: View, event: MotionEvent): Boolean {
                when (event.action) {
                    MotionEvent.ACTION_DOWN -> {
                        initX = overlayParams.x
                        initY = overlayParams.y
                        touchX = event.rawX
                        touchY = event.rawY
                        moved = false
                        return true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        val dx = (event.rawX - touchX).toInt()
                        val dy = (event.rawY - touchY).toInt()
                        if (kotlin.math.abs(dx) > 6 || kotlin.math.abs(dy) > 6) moved = true
                        overlayParams.x = initX + dx
                        overlayParams.y = initY + dy
                        windowManager.updateViewLayout(overlayView, overlayParams)
                        return true
                    }
                    MotionEvent.ACTION_UP -> {
                        if (!moved) toggleExpanded()
                        return true
                    }
                }
                return false
            }
        })

        windowManager.addView(overlayView, overlayParams)
    }

    private fun toggleExpanded(forceCollapse: Boolean = false) {
        if (layoutAddModal.visibility == View.VISIBLE) closeAddModal()
        val expand = if (forceCollapse) false else layoutExpanded.visibility != View.VISIBLE
        layoutExpanded.visibility = if (expand) View.VISIBLE else View.GONE
        btnToggle.text = if (expand) "▲" else "▼"
    }

    private fun openAddModal() {
        layoutExpanded.visibility = View.GONE
        layoutAddModal.visibility = View.VISIBLE
        etCardSearch.setText("")
        setOverlayFocusable(true)
        renderQuickAddList()
    }

    private fun closeAddModal() {
        layoutAddModal.visibility = View.GONE
        layoutExpanded.visibility = View.VISIBLE
        setOverlayFocusable(false)
    }

    private fun setOverlayFocusable(focusable: Boolean) {
        overlayParams.flags = if (focusable) {
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        } else {
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        }
        windowManager.updateViewLayout(overlayView, overlayParams)
    }

    private fun startAutoScanLoop() {
        autoScanJob?.cancel()
        autoScanJob = scope.launch {
            while (isActive && autoScanEnabled) {
                if (layoutAddModal.visibility != View.VISIBLE) {
                    runSingleScan(silentIfEmpty = true)
                }
                val sleepMs = if (notInBattleStreak >= 3) AUTO_SCAN_IDLE_MS else AUTO_SCAN_INTERVAL_MS
                delay(sleepMs)
            }
        }
    }

    private fun runSingleScan(silentIfEmpty: Boolean = false) {
        if (scanInProgress) return
        scanInProgress = true
        scope.launch {
            try {
                val frame = captureManager.captureFreshFrame(captureManager.frameCount)
                if (frame == null) {
                    if (!silentIfEmpty) tvScanStatus.text = "Kein Bildschirmbild verfügbar."
                    return@launch
                }
                if (!ScreenLayoutConfig.isBattleScreen(frame)) {
                    if ((playedCounts.isNotEmpty() || lastLoggedMatchId > 0L) && detectedMatchOutcome == "UNKNOWN") {
                        val out = analyzer.detectMatchOutcome(frame)
                        if (out != "UNKNOWN") {
                            detectedMatchOutcome = out
                            if (lastLoggedMatchId > 0L) {
                                matchLogStore.updateOutcome(lastLoggedMatchId, out)
                            }
                        }
                    }
                    frame.recycle()
                    notInBattleStreak++
                    if (notInBattleStreak >= 3 && playedCounts.isNotEmpty()) {
                        saveCurrentMatchIfNeeded()
                        resetOnNextBattle = true
                        val savedDeck = lastAnalysis.decks.firstOrNull()?.name ?: "Unbekanntes Deck"
                        val resTag = when (detectedMatchOutcome) {
                            "WIN" -> " (Sieg ✓)"
                            "LOSS" -> " (Niederlage)"
                            "DRAW" -> " (Remis)"
                            else -> ""
                        }
                        tvScanStatus.text = "Partie gespeichert: $savedDeck$resTag"
                    } else {
                        tvScanStatus.text = "Kein aktiver Kampf (Menü/Suche)"
                    }
                    return@launch
                }

                notInBattleStreak = 0
                if (resetOnNextBattle) {
                    playedCounts.clear()
                    analyzer.resetSession()
                    confirmedOppEnergy = -1
                    pendingOppEnergy = -1
                    energyFilterMuted = false
                    detectedMatchOutcome = "UNKNOWN"
                    lastLoggedMatchId = 0L
                    currentMatchLogged = false
                    lastAnalysis = OpponentAnalysis()
                    resetOnNextBattle = false
                }

                val prevSnapshot = playedCounts.toMap()
                val prevEnergy = confirmedOppEnergy
                val res = analyzer.analyzeAndTrack(frame, playedCounts)
                frame.recycle()

                if (res.oppEnergy in 0..7) {
                    if (res.oppEnergy == pendingOppEnergy) {
                        confirmedOppEnergy = res.oppEnergy
                    }
                    pendingOppEnergy = res.oppEnergy
                }

                tvScanStatus.text = res.statusText
                if (playedCounts != prevSnapshot || confirmedOppEnergy != prevEnergy || !silentIfEmpty) {
                    refreshAnalysis()
                }
            } catch (t: Throwable) {
                Log.e("PocketOverlay", "Scan failed", t)
                if (!silentIfEmpty) tvScanStatus.text = "Scan-Fehler: ${t.message}"
            } finally {
                scanInProgress = false
            }
        }
    }

    private fun addCardCount(q: Int, delta: Int) {
        val cur = playedCounts[q] ?: 0
        val next = (cur + delta).coerceIn(0, 2)
        if (next == 0) playedCounts.remove(q) else playedCounts[q] = next
        refreshAnalysis()
    }

    private fun refreshAnalysis() {
        scope.launch {
            val effEnergy = if (energyFilterMuted) -1 else confirmedOppEnergy
            val analysis = engine.analyzeOpponent(playedCounts, effEnergy)
            lastAnalysis = analysis
            renderAnalysis(analysis)
        }
    }

    private fun renderAnalysis(a: OpponentAnalysis) {
        // 1. Pill-Leiste (farbcodiert nach Gefahrenstufe + "raus ✓"-Entwarnung)
        val topDeck = a.decks.firstOrNull()
        tvPillDeck.text = if (playedCounts.isEmpty()) {
            "Gegner-Tracker"
        } else if (topDeck != null) {
            "${topDeck.name} (${(topDeck.prob * 100).roundToInt()}%)"
        } else {
            "Unbekanntes Deck"
        }

        val topThreats = a.threats.take(2)
        val outThreats = a.exhausted.filter { it.group in 0..2 }.take(1)
        if (topThreats.isNotEmpty()) {
            val threatPart = topThreats.joinToString(" · ") { "${it.de} ${(it.probRemaining * 100).roundToInt()}%" }
            val outPart = if (outThreats.isNotEmpty()) " · ✓ ${outThreats[0].de} raus" else ""
            tvPillThreat.text = threatPart + outPart
            val maxProb = topThreats.maxOf { it.probRemaining }
            tvPillThreat.setTextColor(
                when {
                    maxProb >= 0.70 -> 0xFFFCA5A5.toInt()
                    maxProb >= 0.40 -> 0xFFFDE047.toInt()
                    else -> 0xFF93C5FD.toInt()
                }
            )
        } else if (playedCounts.isEmpty()) {
            tvPillThreat.text = if (autoScanEnabled) "Auto-Scan aktiv · warten..." else "Manuell scannen oder + Karte"
            tvPillThreat.setTextColor(0xFF93C5FD.toInt())
        } else {
            tvPillThreat.text = if (outThreats.isNotEmpty()) "✓ ${outThreats[0].de} raus · Sicher" else "Keine offenen Meta-Gefahren"
            tvPillThreat.setTextColor(0xFF86EFAC.toInt())
        }

        // Energie-Toggle-Button aktualisieren
        if (energyFilterMuted) {
            btnEnergyToggle.text = "Alle Energien"
            btnEnergyToggle.backgroundTintList = android.content.res.ColorStateList.valueOf(0xFF475569.toInt())
        } else if (confirmedOppEnergy in ENERGY_NAMES.indices) {
            btnEnergyToggle.text = "Filter: ${ENERGY_NAMES[confirmedOppEnergy]}"
            btnEnergyToggle.backgroundTintList = android.content.res.ColorStateList.valueOf(0xFF2563EB.toInt())
        } else {
            btnEnergyToggle.text = "Energie: Auto"
            btnEnergyToggle.backgroundTintList = android.content.res.ColorStateList.valueOf(0xFF334155.toInt())
        }

        // 2. Deck-Vorhersage
        val energyLabel = if (!energyFilterMuted && confirmedOppEnergy in ENERGY_NAMES.indices) {
            "Energie: ${ENERGY_NAMES[confirmedOppEnergy]} · "
        } else if (energyFilterMuted) {
            "Alle Energien · "
        } else ""
        val deckLeftLabel = if (a.totalPlayed > 0) " · ~${a.estDeckLeft} im Deck" else ""
        tvDeckPrediction.text = if (a.decks.isEmpty()) {
            "${energyLabel}Keine passenden Turnierlisten gefunden."
        } else {
            val header = if (playedCounts.isEmpty()) "${energyLabel}Meta-Überblick (${a.totalLists} Listen):"
            else if (a.exact) "${energyLabel}${a.totalLists} Listen$deckLeftLabel:"
            else "${energyLabel}Ähnliche Listen (${a.totalLists}$deckLeftLabel):"
            val lines = a.decks.joinToString("\n") {
                "• ${it.name} — ${(it.prob * 100).roundToInt()}%"
            }
            "$header\n$lines"
        }

        // 3. Kann er noch spielen (gruppiert)
        containerRemaining.removeAllViews()
        val groupedThreats = a.threats.groupBy { it.groupName }
        for ((groupName, items) in groupedThreats) {
            addSectionHeader(containerRemaining, groupName, 0xFFFCA5A5.toInt())
            for (t in items.take(5)) {
                val handPct = (t.probInHand * 100).roundToInt()
                val handInfo = if (handPct > 0) " · Hand ~$handPct%" else ""
                addRemainingRow(
                    parent = containerRemaining,
                    q = t.q,
                    title = t.de,
                    subtitle = "${(t.probRemaining * 100).roundToInt()}% (Ø ${formatExp(t.expRemaining)}×$handInfo)${if (t.effect.isNotEmpty()) " · ${t.effect}" else ""}"
                )
            }
        }

        if (a.remainingPokemon.isNotEmpty()) {
            addSectionHeader(containerRemaining, "Mögliche Pokémon", 0xFF93C5FD.toInt())
            for (p in a.remainingPokemon.take(6)) {
                addRemainingRow(
                    parent = containerRemaining,
                    q = p.q,
                    title = p.de,
                    subtitle = "${(p.probRemaining * 100).roundToInt()}% (Ø ${formatExp(p.expRemaining)}×)${if (p.hp > 0) " · ${p.hp} KP" else ""}"
                )
            }
        }

        if (a.remainingTrainers.isNotEmpty()) {
            addSectionHeader(containerRemaining, "Weitere Trainer", 0xFFCBD5E1.toInt())
            for (tr in a.remainingTrainers.take(6)) {
                addRemainingRow(
                    parent = containerRemaining,
                    q = tr.q,
                    title = tr.de,
                    subtitle = "${(tr.probRemaining * 100).roundToInt()}% (Ø ${formatExp(tr.expRemaining)}×)"
                )
            }
        }

        if (containerRemaining.childCount == 0) {
            addEmptyHint(containerRemaining, "Keine verbleibenden Karten über 5%.")
        }

        // 4. Schon gespielt / gesehen
        containerPlayed.removeAllViews()
        if (a.played.isEmpty()) {
            addEmptyHint(containerPlayed, "Noch keine Karten erfasst.")
        } else {
            for (p in a.played) {
                addPlayedRow(containerPlayed, p)
            }
        }
    }

    private fun renderQuickAddList() {
        containerSearchResults.removeAllViews()
        val list = lastAnalysis.quickAdd
        if (list.isEmpty()) {
            addEmptyHint(containerSearchResults, "Tippe oben einen Kartennamen ein.")
            return
        }
        addSectionHeader(containerSearchResults, "Wahrscheinliche Karten (1-Tap):", 0xFF93C5FD.toInt())
        for (item in list) {
            addModalResultRow(
                q = item.q,
                label = item.de,
                meta = "${(item.probRemaining * 100).roundToInt()}% · bereits ${item.playedCount}×"
            )
        }
    }

    private fun renderSearchList(results: List<CardInfo>) {
        containerSearchResults.removeAllViews()
        if (results.isEmpty()) {
            addEmptyHint(containerSearchResults, "Keine passende Karte gefunden.")
            return
        }
        for (c in results) {
            val tag = if (c.isTrainer) "Trainer" else "${c.hp} KP"
            val meta = if (c.inMeta) "$tag · Meta-Karte" else tag
            addModalResultRow(q = c.q, label = c.de, meta = meta)
        }
    }

    private fun addModalResultRow(q: Int, label: String, meta: String) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = android.view.Gravity.CENTER_VERTICAL
            setPadding(4, 6, 4, 6)
        }
        val tv = TextView(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            text = "$label\n$meta"
            setTextColor(Color.WHITE)
            textSize = 12f
        }
        val btn = Button(this).apply {
            text = "+1×"
            textSize = 11f
            setTextColor(Color.WHITE)
            backgroundTintList = android.content.res.ColorStateList.valueOf(0xFF16A34A.toInt())
            setOnClickListener {
                addCardCount(q, +1)
                closeAddModal()
            }
        }
        row.addView(tv)
        row.addView(btn)
        containerSearchResults.addView(row)
    }

    private fun addSectionHeader(parent: LinearLayout, title: String, color: Int) {
        val tv = TextView(this).apply {
            text = title
            setTextColor(color)
            setTypeface(null, android.graphics.Typeface.BOLD)
            textSize = 11f
            setPadding(0, 6, 0, 2)
        }
        parent.addView(tv)
    }

    private fun addEmptyHint(parent: LinearLayout, msg: String) {
        val tv = TextView(this).apply {
            text = msg
            setTextColor(0xFF94A3B8.toInt())
            textSize = 11f
            setPadding(0, 2, 0, 4)
        }
        parent.addView(tv)
    }

    private fun addRemainingRow(parent: LinearLayout, q: Int, title: String, subtitle: String) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(0xFF1E293B.toInt())
            setPadding(8, 5, 6, 5)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            lp.bottomMargin = 3
            layoutParams = lp
        }
        val tv = TextView(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            text = "$title\n$subtitle"
            setTextColor(Color.WHITE)
            textSize = 11f
        }
        val btnPlus = Button(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                dpToPx(28)
            )
            minimumWidth = 0
            minWidth = 0
            setPadding(dpToPx(8), 0, dpToPx(8), 0)
            text = "+1×"
            textSize = 11f
            setTextColor(Color.WHITE)
            backgroundTintList = android.content.res.ColorStateList.valueOf(0xFF2563EB.toInt())
            setOnClickListener { addCardCount(q, +1) }
        }
        row.addView(tv)
        row.addView(btnPlus)
        parent.addView(row)
    }

    private fun addPlayedRow(parent: LinearLayout, p: PlayedCardEntry) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(if (p.exhausted) 0xFF14532D.toInt() else 0xFF1E293B.toInt())
            setPadding(8, 5, 6, 5)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            lp.bottomMargin = 3
            layoutParams = lp
        }
        val status = if (p.exhausted) " · ✓ Ausgespielt" else " · Rest Ø ${formatExp(p.expRemaining)}×"
        val tv = TextView(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            text = "${p.playedCount}× ${p.de}$status"
            setTextColor(Color.WHITE)
            textSize = 11f
        }
        val btnMinus = smallActionBtn("-", 0xFF475569.toInt()) { addCardCount(p.q, -1) }
        val btnPlus = smallActionBtn("+", 0xFF2563EB.toInt()) { addCardCount(p.q, +1) }
        val btnDel = smallActionBtn("✕", 0xFF991B1B.toInt()) { addCardCount(p.q, -p.playedCount) }
        row.addView(tv)
        row.addView(btnMinus)
        row.addView(btnPlus)
        row.addView(btnDel)
        parent.addView(row)
    }

    private fun smallActionBtn(label: String, color: Int, onClick: () -> Unit): Button {
        return Button(this).apply {
            layoutParams = LinearLayout.LayoutParams(dpToPx(28), dpToPx(28)).apply {
                marginStart = dpToPx(3)
            }
            minimumWidth = 0
            minWidth = 0
            setPadding(0, 0, 0, 0)
            text = label
            textSize = 11f
            setTextColor(Color.WHITE)
            backgroundTintList = android.content.res.ColorStateList.valueOf(color)
            setOnClickListener { onClick() }
        }
    }

    private fun dpToPx(dp: Int): Int = (dp * resources.displayMetrics.density).roundToInt()

    private fun formatExp(v: Double): String = String.format(java.util.Locale.GERMAN, "%.1f", v)

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "Pocket Gegner-Tracker",
                NotificationManager.IMPORTANCE_LOW
            )
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(ch)
        }
    }

    private fun buildNotification(): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Pocket Gegner-Tracker aktiv")
            .setContentText("Erkennt Gegner-Deck, Ablage & gespielte Karten")
            .setSmallIcon(android.R.drawable.ic_menu_compass)
            .setContentIntent(openIntent)
            .setOngoing(true)
            .build()
    }

    private fun saveCurrentMatchIfNeeded() {
        if (currentMatchLogged || playedCounts.isEmpty()) return
        val topDeck = lastAnalysis.decks.firstOrNull()
        val deckName = topDeck?.name ?: "Unbekanntes Deck"
        val deckProb = topDeck?.prob ?: 0.0
        val cardLabels = if (lastAnalysis.played.isNotEmpty()) {
            lastAnalysis.played.map { "${it.playedCount}× ${it.de}" }
        } else {
            playedCounts.entries.map { (q, c) -> "${c}× #$q" }
        }
        val now = System.currentTimeMillis()
        matchLogStore.append(
            MatchLogEntry(
                id = now,
                timestampMs = now,
                deckName = deckName,
                deckProb = deckProb,
                energy = confirmedOppEnergy,
                playedCards = cardLabels,
                outcome = detectedMatchOutcome
            )
        )
        lastLoggedMatchId = now
        currentMatchLogged = true
        Log.i("PocketOverlay", "Partie gespeichert: $deckName (${(deckProb * 100).roundToInt()}%, $detectedMatchOutcome)")
    }

    override fun onDestroy() {
        saveCurrentMatchIfNeeded()
        super.onDestroy()
        autoScanJob?.cancel()
        captureManager.stop()
        analyzer.close()
        engine.destroy()
        scope.cancel()
        if (::overlayView.isInitialized && overlayView.isAttachedToWindow) {
            windowManager.removeView(overlayView)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
