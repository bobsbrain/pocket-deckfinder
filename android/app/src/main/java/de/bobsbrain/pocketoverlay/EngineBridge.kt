package de.bobsbrain.pocketoverlay

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import kotlin.coroutines.resume
import kotlin.coroutines.suspendCoroutine

class EngineBridge(private val context: Context) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var webView: WebView? = null
    private var readyDeferred = CompletableDeferred<Boolean>()
    private var initStarted = false
    private val metaUpdater = MetaDataUpdater(context)

    @SuppressLint("SetJavaScriptEnabled")
    suspend fun init(): Boolean {
        if (readyDeferred.isCompleted) return readyDeferred.await()
        if (!initStarted) {
            initStarted = true
            withContext(Dispatchers.Main) {
                val assetLoader = WebViewAssetLoader.Builder()
                    .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
                    .build()

                val wv = WebView(context.applicationContext)
                wv.settings.javaScriptEnabled = true
                wv.settings.allowFileAccess = false
                wv.settings.domStorageEnabled = true
                wv.webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView,
                        request: WebResourceRequest
                    ): WebResourceResponse? {
                        val path = request.url.path ?: ""
                        if (path.startsWith("/assets/engine/")) {
                            val name = path.substringAfterLast('/')
                            val overrideFile = metaUpdater.getOverrideFile(name)
                            if (overrideFile != null) {
                                return WebResourceResponse("application/json", "UTF-8", overrideFile.inputStream())
                            }
                        }
                        return assetLoader.shouldInterceptRequest(request.url)
                    }
                }
                val localDeferred = readyDeferred
                wv.addJavascriptInterface(object {
                    @JavascriptInterface
                    fun onReady(status: String) {
                        Log.i("PocketEngine", "Bridge status: $status")
                        localDeferred.complete(status == "ok")
                    }
                }, "AndroidBridge")
                wv.loadUrl("https://appassets.androidplatform.net/assets/engine/overlay_bridge.html")
                webView = wv
            }
        }
        return readyDeferred.await()
    }

    suspend fun reload(): Boolean {
        destroy()
        readyDeferred = CompletableDeferred()
        initStarted = false
        return init()
    }

    private suspend fun evalJs(script: String): String = withContext(Dispatchers.Main) {
        val wv = webView ?: return@withContext ""
        suspendCoroutine { cont ->
            mainHandler.post {
                wv.evaluateJavascript(script) { raw ->
                    cont.resume(unescapeJsString(raw))
                }
            }
        }
    }

    private fun unescapeJsString(raw: String?): String {
        if (raw == null || raw == "null") return ""
        return try {
            JSONObject("{\"v\":$raw}").getString("v")
        } catch (_: Throwable) {
            raw.trim('"')
        }
    }

    suspend fun analyzeOpponent(playedCounts: Map<Int, Int>, oppEnergy: Int = -1): OpponentAnalysis {
        if (!init()) return OpponentAnalysis()
        val arr = JSONArray()
        for ((q, cnt) in playedCounts) {
            if (cnt > 0) {
                arr.put(JSONObject().apply {
                    put("q", q)
                    put("count", cnt)
                })
            }
        }
        val quoted = JSONObject.quote(arr.toString())
        val raw = evalJs("window.Bridge.analyzeOpponent($quoted, $oppEnergy)")
        if (raw.isBlank()) return OpponentAnalysis()
        return parseOpponentAnalysis(raw)
    }

    suspend fun matchOcrLines(
        lines: List<String>,
        filter: String = "all",
        hp: Int = 0,
        preferMeta: Boolean = false
    ): List<MatchedOcrCard> {
        if (lines.isEmpty() || !init()) return emptyList()
        val req = JSONObject().apply {
            put("lines", JSONArray(lines))
            put("filter", filter)
            if (hp > 0) put("hp", hp)
            if (preferMeta) put("preferMeta", true)
        }
        val raw = evalJs("window.Bridge.matchCards(${JSONObject.quote(req.toString())})")
        if (raw.isBlank()) return emptyList()
        val out = mutableListOf<MatchedOcrCard>()
        try {
            val arr = JSONObject(raw).optJSONArray("matches") ?: JSONArray()
            for (i in 0 until arr.length()) {
                val m = arr.getJSONObject(i)
                out.add(
                    MatchedOcrCard(
                        q = m.optInt("q"),
                        de = m.optString("de"),
                        score = m.optDouble("score", 0.0),
                        isTrainer = m.optBoolean("isTrainer", false),
                        hp = m.optInt("hp", 0)
                    )
                )
            }
        } catch (t: Throwable) {
            Log.e("PocketEngine", "matchOcrLines parse error", t)
        }
        return out
    }

    suspend fun searchCards(query: String): List<CardInfo> {
        if (query.isBlank() || !init()) return emptyList()
        val raw = evalJs("window.Bridge.searchCards(${JSONObject.quote(query)})")
        if (raw.isBlank()) return emptyList()
        val list = mutableListOf<CardInfo>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    CardInfo(
                        q = o.optInt("q"),
                        de = o.optString("de"),
                        isTrainer = o.optBoolean("isTrainer", false),
                        trainerSub = o.optString("trainerSub", ""),
                        hp = o.optInt("hp", 0),
                        stage = o.optInt("stage", 0),
                        inMeta = o.optBoolean("inMeta", false)
                    )
                )
            }
        } catch (t: Throwable) {
            Log.e("PocketEngine", "searchCards error", t)
        }
        return list
    }

    private fun parseOpponentAnalysis(raw: String): OpponentAnalysis {
        return try {
            val obj = JSONObject(raw)

            val decksArr = obj.optJSONArray("decks") ?: JSONArray()
            val decks = (0 until decksArr.length()).map { i ->
                val d = decksArr.getJSONObject(i)
                OppDeckGuess(
                    name = d.optString("name"),
                    id = d.optString("id"),
                    energy = d.optInt("energy", -1),
                    count = d.optInt("count", 0),
                    prob = d.optDouble("prob", 0.0)
                )
            }

            fun parsePlayed(arr: JSONArray?): List<PlayedCardEntry> {
                if (arr == null) return emptyList()
                return (0 until arr.length()).map { i ->
                    val p = arr.getJSONObject(i)
                    PlayedCardEntry(
                        q = p.optInt("q"),
                        gegIdx = p.optInt("gegIdx", -1),
                        de = p.optString("de"),
                        playedCount = p.optInt("playedCount", 1),
                        avgTotal = p.optDouble("avgTotal", 0.0),
                        maxCopies = p.optInt("maxCopies", 2),
                        probRemaining = p.optDouble("probRemaining", 0.0),
                        expRemaining = p.optDouble("expRemaining", 0.0),
                        exhausted = p.optBoolean("exhausted", false),
                        isTrainer = p.optBoolean("isTrainer", false),
                        trainerSub = p.optString("trainerSub", ""),
                        group = p.optInt("group", -1),
                        effect = p.optString("effect", "")
                    )
                }
            }

            val threatsArr = obj.optJSONArray("threats") ?: JSONArray()
            val threats = (0 until threatsArr.length()).map { i ->
                val t = threatsArr.getJSONObject(i)
                ThreatEntry(
                    q = t.optInt("q"),
                    de = t.optString("de"),
                    group = t.optInt("group", 0),
                    groupName = t.optString("groupName"),
                    effect = t.optString("effect"),
                    playedCount = t.optInt("playedCount", 0),
                    avgTotal = t.optDouble("avgTotal", 0.0),
                    probRemaining = t.optDouble("probRemaining", 0.0),
                    expRemaining = t.optDouble("expRemaining", 0.0),
                    probInHand = t.optDouble("probInHand", 0.0),
                    usuallyTwo = t.optBoolean("usuallyTwo", false)
                )
            }

            fun parseRem(arr: JSONArray?): List<RemainingCard> {
                if (arr == null) return emptyList()
                return (0 until arr.length()).map { i ->
                    val r = arr.getJSONObject(i)
                    RemainingCard(
                        q = r.optInt("q"),
                        de = r.optString("de"),
                        isTrainer = r.optBoolean("isTrainer", false),
                        trainerSub = r.optString("trainerSub", ""),
                        hp = r.optInt("hp", 0),
                        stage = r.optInt("stage", 0),
                        playedCount = r.optInt("playedCount", 0),
                        avgTotal = r.optDouble("avgTotal", 0.0),
                        probRemaining = r.optDouble("probRemaining", 0.0),
                        expRemaining = r.optDouble("expRemaining", 0.0)
                    )
                }
            }

            OpponentAnalysis(
                totalLists = obj.optInt("totalLists", 0),
                exact = obj.optBoolean("exact", true),
                totalPlayed = obj.optInt("totalPlayed", 0),
                estDeckLeft = obj.optInt("estDeckLeft", 16),
                metaDate = obj.optString("metaDate", ""),
                decks = decks,
                played = parsePlayed(obj.optJSONArray("played")),
                threats = threats,
                remainingPokemon = parseRem(obj.optJSONArray("remainingPokemon")),
                remainingTrainers = parseRem(obj.optJSONArray("remainingTrainers")),
                exhausted = parsePlayed(obj.optJSONArray("exhausted")),
                quickAdd = parseRem(obj.optJSONArray("quickAdd"))
            )
        } catch (t: Throwable) {
            Log.e("PocketEngine", "parseOpponentAnalysis error", t)
            OpponentAnalysis()
        }
    }

    fun destroy() {
        mainHandler.post {
            webView?.destroy()
            webView = null
        }
    }
}
