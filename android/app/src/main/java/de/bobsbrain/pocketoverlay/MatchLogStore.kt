package de.bobsbrain.pocketoverlay

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class MatchLogStore(context: Context) {
    private val file = File(context.applicationContext.filesDir, "match_history.json")
    private val lock = Any()

    fun loadAll(): List<MatchLogEntry> = synchronized(lock) {
        if (!file.exists()) return emptyList()
        return try {
            val arr = JSONArray(file.readText())
            val out = mutableListOf<MatchLogEntry>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val cardsArr = o.optJSONArray("playedCards") ?: JSONArray()
                val cards = (0 until cardsArr.length()).map { idx -> cardsArr.getString(idx) }
                out.add(
                    MatchLogEntry(
                        id = o.optLong("id", 0L),
                        timestampMs = o.optLong("timestampMs", 0L),
                        deckName = o.optString("deckName", "Unbekanntes Deck"),
                        deckProb = o.optDouble("deckProb", 0.0),
                        energy = o.optInt("energy", -1),
                        playedCards = cards,
                        outcome = o.optString("outcome", "UNKNOWN")
                    )
                )
            }
            out.sortedByDescending { it.timestampMs }
        } catch (t: Throwable) {
            Log.e("PocketOverlay", "MatchLogStore load failed", t)
            emptyList()
        }
    }

    private fun writeAll(entries: List<MatchLogEntry>) {
        val capped = if (entries.size > 500) entries.subList(0, 500) else entries
        val arr = JSONArray()
        for (item in capped) {
            arr.put(JSONObject().apply {
                put("id", item.id)
                put("timestampMs", item.timestampMs)
                put("deckName", item.deckName)
                put("deckProb", item.deckProb)
                put("energy", item.energy)
                put("playedCards", JSONArray(item.playedCards))
                put("outcome", item.outcome)
            })
        }
        val tmp = File(file.parentFile, "match_history.json.tmp")
        tmp.writeText(arr.toString())
        if (!tmp.renameTo(file)) {
            file.writeText(arr.toString())
            tmp.delete()
        }
    }

    fun append(entry: MatchLogEntry) = synchronized(lock) {
        val current = loadAll().toMutableList()
        current.add(0, entry)
        writeAll(current)
    }

    fun updateOutcome(entryId: Long, outcome: String) = synchronized(lock) {
        if (entryId <= 0L || outcome == "UNKNOWN") return@synchronized
        val current = loadAll().toMutableList()
        val idx = current.indexOfFirst { it.id == entryId }
        if (idx >= 0 && current[idx].outcome == "UNKNOWN") {
            current[idx] = current[idx].copy(outcome = outcome)
            writeAll(current)
        }
    }

    fun clearAll() = synchronized(lock) {
        if (file.exists()) file.delete()
    }

    fun filterByDays(entries: List<MatchLogEntry>, days: Int): List<MatchLogEntry> {
        if (days <= 0) return entries
        val cutoff = if (days == 1) {
            Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }.timeInMillis
        } else {
            System.currentTimeMillis() - days * 86_400_000L
        }
        return entries.filter { it.timestampMs >= cutoff }
    }

    fun computeDeckStats(entries: List<MatchLogEntry>): List<DeckFrequencyStat> {
        if (entries.isEmpty()) return emptyList()
        val total = entries.size.toDouble()
        return entries
            .groupBy { it.deckName.ifBlank { "Unbekanntes Deck" } }
            .map { (name, list) ->
                DeckFrequencyStat(
                    deckName = name,
                    count = list.size,
                    share = list.size / total,
                    wins = list.count { it.outcome == "WIN" },
                    losses = list.count { it.outcome == "LOSS" },
                    draws = list.count { it.outcome == "DRAW" }
                )
            }
            .sortedWith(compareByDescending<DeckFrequencyStat> { it.count }.thenBy { it.deckName })
    }

    fun exportCsv(entries: List<MatchLogEntry>): String {
        val energyNames = arrayOf("Pflanze", "Feuer", "Wasser", "Elektro", "Psycho", "Kampf", "Finsternis", "Metall")
        val fmt = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.GERMANY)
        val sb = StringBuilder("Datum,Gegner-Deck,Wahrscheinlichkeit,Ergebnis,Energie,Karten\n")
        fun esc(s: String): String = "\"" + s.replace("\"", "\"\"") + "\""
        for (e in entries) {
            val dt = fmt.format(Date(e.timestampMs))
            val pct = "${(e.deckProb * 100).toInt()}%"
            val en = if (e.energy in energyNames.indices) energyNames[e.energy] else "-"
            val res = when (e.outcome) {
                "WIN" -> "Sieg"
                "LOSS" -> "Niederlage"
                "DRAW" -> "Unentschieden"
                else -> "-"
            }
            sb.append(esc(dt)).append(',')
                .append(esc(e.deckName)).append(',')
                .append(esc(pct)).append(',')
                .append(esc(res)).append(',')
                .append(esc(en)).append(',')
                .append(esc(e.playedCards.joinToString(" | ")))
                .append('\n')
        }
        return sb.toString()
    }
}
