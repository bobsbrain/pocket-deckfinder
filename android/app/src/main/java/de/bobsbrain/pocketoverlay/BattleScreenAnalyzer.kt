package de.bobsbrain.pocketoverlay

import android.graphics.Bitmap
import android.graphics.RectF
import android.util.Log
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlin.coroutines.resume
import kotlin.coroutines.suspendCoroutine

class BattleScreenAnalyzer(private val engine: EngineBridge) {
    private val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

    private var lastMyTurnMs: Long = 0L
    private var lastMyClockSec: Int = -1
    private var lastOppClockSec: Int = -1
    private var clockTurnOwner: Int = 0 // 1 = ME, -1 = OPP, 0 = unbekannt/CPU
    private var lastDiscardQ: Int = 0
    private var pendingDiscardQ: Int = 0
    private var lastStadiumQ: Int = 0
    private var pendingStadiumQ: Int = 0
    private val lastTrainerSeenMs = mutableMapOf<Int, Long>()
    private val pendingBoardCounts = mutableMapOf<Int, Int>()

    fun resetSession() {
        lastMyTurnMs = 0L
        lastMyClockSec = -1
        lastOppClockSec = -1
        clockTurnOwner = 0
        lastDiscardQ = 0
        pendingDiscardQ = 0
        lastStadiumQ = 0
        pendingStadiumQ = 0
        lastTrainerSeenMs.clear()
        pendingBoardCounts.clear()
    }

    private suspend fun ocrLines(bitmap: Bitmap): List<String> = suspendCoroutine { cont ->
        val image = InputImage.fromBitmap(bitmap, 0)
        recognizer.process(image)
            .addOnSuccessListener { result ->
                val lines = result.textBlocks
                    .flatMap { it.lines }
                    .map { it.text.trim() }
                    .filter { it.isNotEmpty() }
                cont.resume(lines)
            }
            .addOnFailureListener { e ->
                Log.w("PocketOCR", "OCR failed", e)
                cont.resume(emptyList())
            }
    }

    private suspend fun detectIsMyTurn(bitmap: Bitmap): Boolean {
        val crop = ScreenLayoutConfig.cropScaled(bitmap, ScreenLayoutConfig.endTurnButton, 1.5f)
        val lines = ocrLines(crop)
        crop.recycle()
        return lines.any { line ->
            val low = line.lowercase()
            low.contains("zug") || low.contains("beenden")
        }
    }

    private suspend fun readClockSeconds(bitmap: Bitmap, rect: RectF): Int {
        val crop = ScreenLayoutConfig.cropScaled(bitmap, rect, 2.0f)
        val lines = ocrLines(crop)
        crop.recycle()
        val rx = Regex("(\\d{1,2})\\s*[:.]\\s*(\\d{2})")
        for (line in lines) {
            val m = rx.find(line) ?: continue
            val min = m.groupValues[1].toIntOrNull() ?: continue
            val sec = m.groupValues[2].toIntOrNull() ?: continue
            if (min in 0..25 && sec in 0..59) return min * 60 + sec
        }
        return -1
    }

    private suspend fun extractFloatingHp(bitmap: Bitmap, rect: RectF): Int {
        val crop = ScreenLayoutConfig.cropScaled(bitmap, ScreenLayoutConfig.floatingHpOf(rect), 2.0f)
        val lines = ocrLines(crop)
        crop.recycle()
        val rx = Regex("\\b(\\d{2,3})\\b")
        for (line in lines) {
            for (m in rx.findAll(line)) {
                val hp = m.groupValues[1].toIntOrNull() ?: continue
                if (hp in 30..300 && hp % 10 == 0) return hp
            }
        }
        return 0
    }

    private suspend fun scanPokemonSlot(bitmap: Bitmap, rect: RectF): MatchedOcrCard? {
        if (ScreenLayoutConfig.isSlotEmpty(bitmap, rect)) return null
        val hp = extractFloatingHp(bitmap, rect)
        val crop = ScreenLayoutConfig.cropScaled(bitmap, ScreenLayoutConfig.headerOf(rect, 0.34f), 2.5f)
        val lines = ocrLines(crop)
        var best = if (lines.isNotEmpty()) {
            engine.matchOcrLines(lines, filter = "pokemon", hp = hp, preferMeta = true).firstOrNull()
        } else null

        // Full-Art / Immersive Fallback (weißer Text auf hellem/Holo-Hintergrund)
        if (best == null || best.score < 0.72) {
            val hc = ScreenLayoutConfig.extractWhiteTextHighContrast(crop)
            val hcLines = ocrLines(hc)
            hc.recycle()
            if (hcLines.isNotEmpty()) {
                val hcBest = engine.matchOcrLines(hcLines, filter = "pokemon", hp = hp, preferMeta = true).firstOrNull()
                if (hcBest != null && (best == null || hcBest.score > best.score)) {
                    best = hcBest
                }
            }
        }
        crop.recycle()
        return if (best != null && best.score >= 0.72) best else null
    }

    private data class ZoomedCenterInfo(
        val hasPokemonPopup: Boolean = false,
        val hasTrainerPopup: Boolean = false,
        val trainerCard: MatchedOcrCard? = null
    )

    private suspend fun scanZoomedCenter(bitmap: Bitmap, isOppTurnClean: Boolean): ZoomedCenterInfo {
        val crop = ScreenLayoutConfig.cropScaled(bitmap, ScreenLayoutConfig.playedTrainerHeader, 1.5f)
        val lines = ocrLines(crop)
        crop.recycle()
        if (lines.isEmpty()) return ZoomedCenterInfo()

        val joined = lines.joinToString(" ").lowercase()
        val isTrainerHdr = joined.contains("trainer") ||
            joined.contains("unterstützer") ||
            joined.contains("unterstutzer") ||
            joined.contains("item") ||
            joined.contains("stadion") ||
            joined.contains("ausrüstung") ||
            joined.contains("ausrustung")

        val isPokemonHdr = !isTrainerHdr && (
            joined.contains("phase 1") ||
                joined.contains("phase 2") ||
                joined.contains("basis") ||
                Regex("\\bkp\\s*\\d{2,3}\\b").containsMatchIn(joined)
            )

        if (isPokemonHdr) {
            return ZoomedCenterInfo(hasPokemonPopup = true)
        }
        if (isTrainerHdr) {
            val card = if (isOppTurnClean) {
                val matches = engine.matchOcrLines(lines, filter = "trainer", preferMeta = true)
                matches.firstOrNull()?.takeIf { it.score >= 0.76 }
            } else null
            return ZoomedCenterInfo(hasTrainerPopup = true, trainerCard = card)
        }
        return ZoomedCenterInfo()
    }

    private suspend fun scanDiscardTop(bitmap: Bitmap): MatchedOcrCard? {
        val rotated = ScreenLayoutConfig.cropRotatedScaled(bitmap, ScreenLayoutConfig.oppDiscard, 180f, 2.5f)
        val titleHeight = maxOf(1, (rotated.height * 0.50f).toInt())
        val titleCrop = Bitmap.createBitmap(rotated, 0, 0, rotated.width, titleHeight)
        if (titleCrop != rotated) rotated.recycle()
        val lines = ocrLines(titleCrop)
        titleCrop.recycle()
        if (lines.isEmpty()) return null

        val joined = lines.joinToString(" ").lowercase()
        val filter = if (
            joined.contains("trainer") ||
            joined.contains("unterstützer") ||
            joined.contains("unterstutzer") ||
            joined.contains("item") ||
            joined.contains("stadion")
        ) "trainer" else "all"

        val best = engine.matchOcrLines(lines, filter = filter, preferMeta = true).firstOrNull()
        return if (best != null && best.score >= 0.74) best else null
    }

    private suspend fun scanStadiumSlot(bitmap: Bitmap, isOppTurnClean: Boolean): MatchedOcrCard? {
        if (!isOppTurnClean) return null
        val crop = ScreenLayoutConfig.cropScaled(bitmap, ScreenLayoutConfig.stadiumHeader, 2.5f)
        val lines = ocrLines(crop)
        crop.recycle()
        if (lines.isEmpty()) return null
        val best = engine.matchOcrLines(lines, filter = "stadium", preferMeta = false).firstOrNull()
        return if (best != null && best.score >= 0.72) best else null
    }

    /**
     * Analysiert einen Screenshot (funktioniert im eigenen UND im gegnerischen Zug).
     * Verhindert Fehlscans außerhalb des Kampfes, filtert eigene Großansichten/Zug-Animationen
     * und nutzt 2-Scan-Stabilität für Board- und Ablagekarten.
     */
    suspend fun analyzeAndTrack(
        bitmap: Bitmap,
        playedCounts: MutableMap<Int, Int>
    ): TrackerScanResult = coroutineScope {
        if (!ScreenLayoutConfig.isBattleScreen(bitmap)) {
            return@coroutineScope TrackerScanResult(
                inBattle = false,
                statusText = "Kein aktiver Kampf (Menü/Suche)"
            )
        }

        val now = System.currentTimeMillis()
        val isMyTurnDef = async { detectIsMyTurn(bitmap) }
        val myClockDef = async { readClockSeconds(bitmap, ScreenLayoutConfig.myClock) }
        val oppClockDef = async { readClockSeconds(bitmap, ScreenLayoutConfig.oppClock) }

        val isMyTurnButton = isMyTurnDef.await()
        val mySec = myClockDef.await()
        val oppSec = oppClockDef.await()

        if (mySec >= 0) {
            if (lastMyClockSec >= 0 && mySec < lastMyClockSec) clockTurnOwner = 1
            lastMyClockSec = mySec
        }
        if (oppSec >= 0) {
            if (lastOppClockSec >= 0 && oppSec < lastOppClockSec) clockTurnOwner = -1
            lastOppClockSec = oppSec
        }
        if (isMyTurnButton) clockTurnOwner = 1

        val effectiveMyTurn = isMyTurnButton || clockTurnOwner == 1
        if (effectiveMyTurn) lastMyTurnMs = now

        val isOppTurnClean = when {
            clockTurnOwner == -1 && !isMyTurnButton -> true
            clockTurnOwner == 1 || isMyTurnButton -> false
            else -> !isMyTurnButton && (now - lastMyTurnMs > 4500L)
        }

        val oppEnergy = ScreenLayoutConfig.classifyEnergyColor(bitmap, ScreenLayoutConfig.oppEnergyOrb)
        val zoom = scanZoomedCenter(bitmap, isOppTurnClean)

        val oppActive: MatchedOcrCard?
        val oppBench: List<MatchedOcrCard?>
        if (zoom.hasPokemonPopup) {
            oppActive = null
            oppBench = listOf(null, null, null)
        } else {
            val activeDef = if (zoom.hasTrainerPopup) null else async { scanPokemonSlot(bitmap, ScreenLayoutConfig.oppActive) }
            val benchDefs = ScreenLayoutConfig.oppBench.map { rect ->
                async { scanPokemonSlot(bitmap, rect) }
            }
            oppActive = activeDef?.await()
            oppBench = benchDefs.awaitAll()
        }

        val discardDef = async { scanDiscardTop(bitmap) }
        val stadiumDef = async { scanStadiumSlot(bitmap, isOppTurnClean) }
        val discardCard = discardDef.await()
        val stadiumCard = stadiumDef.await()
        val trainerCard = zoom.trainerCard

        val newlyDetected = mutableListOf<String>()

        // 1. Aktives & Bank-Pokémon: 2-Scan-Stabilitätsfilter gegen Animations-Glitches
        val boardCounts = mutableMapOf<Int, Int>()
        val boardNames = mutableMapOf<Int, String>()
        if (oppActive != null) {
            boardCounts[oppActive.q] = (boardCounts[oppActive.q] ?: 0) + 1
            boardNames[oppActive.q] = oppActive.de
        }
        for (b in oppBench) {
            if (b != null) {
                boardCounts[b.q] = (boardCounts[b.q] ?: 0) + 1
                boardNames[b.q] = b.de
            }
        }
        if (!zoom.hasPokemonPopup && !zoom.hasTrainerPopup) {
            for ((q, cnt) in boardCounts) {
                val prev = playedCounts[q] ?: 0
                val prevPending = pendingBoardCounts[q] ?: 0
                val stableCnt = minOf(cnt, prevPending)
                if (stableCnt > prev) {
                    playedCounts[q] = stableCnt
                    newlyDetected.add(boardNames[q] ?: "#$q")
                }
            }
            pendingBoardCounts.clear()
            pendingBoardCounts.putAll(boardCounts)
        }

        // 2. Oberste Karte auf gegnerischem Ablagestapel (2-Scan-Stabilität)
        if (discardCard != null) {
            if (discardCard.q == pendingDiscardQ && discardCard.q != lastDiscardQ) {
                lastDiscardQ = discardCard.q
                val prev = playedCounts[discardCard.q] ?: 0
                if (prev == 0 || !boardCounts.containsKey(discardCard.q)) {
                    playedCounts[discardCard.q] = (prev + 1).coerceAtMost(2)
                    newlyDetected.add("${discardCard.de} (Ablage)")
                }
            }
            pendingDiscardQ = discardCard.q
        } else {
            pendingDiscardQ = 0
        }

        // 3. Gespielte Trainerkarte des Gegners (nur im sauberen Gegnerzug + 6s Entprellung)
        if (trainerCard != null) {
            val lastSeen = lastTrainerSeenMs[trainerCard.q] ?: 0L
            if (now - lastSeen > 6000L) {
                lastTrainerSeenMs[trainerCard.q] = now
                val prev = playedCounts[trainerCard.q] ?: 0
                if (prev < 2) {
                    playedCounts[trainerCard.q] = prev + 1
                    newlyDetected.add("${trainerCard.de} (Trainer)")
                }
            }
        }

        // 4. Stadion-Karte (nur im sauberen Gegnerzug + 2-Scan-Stabilität)
        if (stadiumCard != null) {
            if (stadiumCard.q == pendingStadiumQ && stadiumCard.q != lastStadiumQ) {
                lastStadiumQ = stadiumCard.q
                val prev = playedCounts[stadiumCard.q] ?: 0
                if (prev < 2) {
                    playedCounts[stadiumCard.q] = prev + 1
                    newlyDetected.add("${stadiumCard.de} (Stadion)")
                }
            }
            pendingStadiumQ = stadiumCard.q
        } else {
            pendingStadiumQ = 0
        }

        Log.d(
            "PocketOverlay",
            "OppScan(turn=${if (effectiveMyTurn) "ME" else "OPP"}): active=${oppActive?.de ?: "-"} " +
                "bench=${oppBench.map { it?.de ?: "-" }} discard=${discardCard?.de ?: "-"} " +
                "trainer=${trainerCard?.de ?: "-"} stadium=${stadiumCard?.de ?: "-"} energy=$oppEnergy"
        )

        val summaryParts = mutableListOf<String>()
        if (oppActive != null) summaryParts.add("Aktiv: ${oppActive.de}")
        val benchStr = oppBench.filterNotNull().joinToString(", ") { it.de }
        if (benchStr.isNotEmpty()) summaryParts.add("Bank: $benchStr")
        if (discardCard != null) summaryParts.add("Ablage: ${discardCard.de}")
        if (trainerCard != null) summaryParts.add("Trainer: ${trainerCard.de}")
        if (stadiumCard != null) summaryParts.add("Stadion: ${stadiumCard.de}")

        TrackerScanResult(
            inBattle = true,
            isMyTurn = effectiveMyTurn,
            oppActiveName = oppActive?.de ?: "",
            oppBenchNames = oppBench.filterNotNull().map { it.de },
            oppDiscardName = discardCard?.de ?: "",
            playedTrainerName = trainerCard?.de ?: "",
            stadiumName = stadiumCard?.de ?: "",
            oppEnergy = oppEnergy,
            newlyDetectedNames = newlyDetected,
            statusText = if (summaryParts.isEmpty()) "Im Kampf — noch kein Gegner erkannt" else summaryParts.joinToString(" | ")
        )
    }

    suspend fun detectMatchOutcome(bitmap: Bitmap): String {
        val crop = ScreenLayoutConfig.cropScaled(bitmap, ScreenLayoutConfig.matchResultBanner, 1.5f)
        val lines = ocrLines(crop)
        crop.recycle()
        if (lines.isEmpty()) return "UNKNOWN"
        val joined = lines.joinToString(" ").lowercase()
        return when {
            joined.contains("niederlage") || joined.contains("defeat") -> "LOSS"
            joined.contains("sieg") || joined.contains("victory") -> "WIN"
            joined.contains("unentschieden") || joined.contains("draw") -> "DRAW"
            else -> "UNKNOWN"
        }
    }

    fun close() {
        recognizer.close()
    }
}
