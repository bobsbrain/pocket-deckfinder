package de.bobsbrain.pocketoverlay

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

class MetaDataUpdater(private val context: Context) {
    companion object {
        private const val BASE_URL = "https://raw.githubusercontent.com/bobsbrain/pocket-deckfinder/main/app/"
        private val FILES = listOf("cards.json", "texts.json", "gegner.json", "decks.json")
    }

    private val updateDir = File(context.applicationContext.filesDir, "engine_updates")

    fun getOverrideFile(fileName: String): File? {
        if (fileName !in FILES) return null
        val f = File(updateDir, fileName)
        return if (f.exists() && f.length() > 10L) f else null
    }

    fun readMetaSummary(): String {
        return try {
            val overrideGeg = getOverrideFile("gegner.json")
            val raw = if (overrideGeg != null) {
                overrideGeg.readText()
            } else {
                context.assets.open("engine/gegner.json").bufferedReader().use { it.readText() }
            }
            val obj = JSONObject(raw)
            val bis = obj.optString("bis", "").ifBlank { "?" }
            val n = obj.optInt("n", 0)
            val tag = if (overrideGeg != null) "Aktualisiert" else "Lokal"
            "Stand: $bis · $n Turnierlisten ($tag)"
        } catch (t: Throwable) {
            Log.w("PocketEngine", "readMetaSummary error", t)
            "Meta-Stand unbekannt"
        }
    }

    suspend fun updateFromGitHub(): Result<String> = withContext(Dispatchers.IO) {
        try {
            if (!updateDir.exists()) updateDir.mkdirs()
            val tmpFiles = mutableListOf<Pair<File, File>>()

            for (name in FILES) {
                val url = URL("$BASE_URL$name")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 12000
                    readTimeout = 20000
                    requestMethod = "GET"
                }
                val code = conn.responseCode
                if (code !in 200..299) {
                    conn.disconnect()
                    throw IllegalStateException("HTTP $code für $name")
                }
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                conn.disconnect()

                val trimmed = body.trim()
                if (trimmed.isEmpty() || (trimmed[0] != '{' && trimmed[0] != '[')) {
                    throw IllegalStateException("Ungültiges JSON in $name")
                }
                if (name == "gegner.json") {
                    val obj = JSONObject(trimmed)
                    if (!obj.has("d") || !obj.has("k") || !obj.has("l")) {
                        throw IllegalStateException("gegner.json unvollständig")
                    }
                } else if (trimmed[0] == '[') {
                    JSONArray(trimmed)
                } else {
                    JSONObject(trimmed)
                }

                val tmp = File(updateDir, "$name.tmp")
                tmp.writeText(body)
                tmpFiles.add(tmp to File(updateDir, name))
            }

            for ((tmp, target) in tmpFiles) {
                if (!tmp.renameTo(target)) {
                    target.writeText(tmp.readText())
                    tmp.delete()
                }
            }
            Result.success(readMetaSummary())
        } catch (t: Throwable) {
            Log.e("PocketEngine", "Meta-Update fehlgeschlagen", t)
            Result.failure(t)
        }
    }
}
