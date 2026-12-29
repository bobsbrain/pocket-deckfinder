package de.bobsbrain.pocketoverlay

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.RectF

/**
 * Normalisierte Bildbereiche (0f..1f) für Pokémon TCG Pocket im Hochformat.
 * Bei Abweichungen je nach Seitenverhältnis können die Rechtecke hier feinjustiert werden.
 */
object ScreenLayoutConfig {
    val oppActive = RectF(0.35f, 0.295f, 0.65f, 0.465f)
    val oppBench = listOf(
        RectF(0.19f, 0.185f, 0.39f, 0.305f),
        RectF(0.40f, 0.185f, 0.60f, 0.305f),
        RectF(0.61f, 0.185f, 0.81f, 0.305f)
    )

    val myActive = RectF(0.35f, 0.470f, 0.65f, 0.650f)
    val myBench = listOf(
        RectF(0.14f, 0.675f, 0.38f, 0.815f),
        RectF(0.38f, 0.675f, 0.62f, 0.815f),
        RectF(0.62f, 0.675f, 0.86f, 0.815f)
    )

    // Gefächerter Titel-Streifen der Handkarten unten (2.5x hochskaliert) + Vollbereich als Fallback
    val myHandTitleBand = RectF(0.18f, 0.818f, 0.82f, 0.865f)
    val myHandFull = RectF(0.14f, 0.805f, 0.84f, 0.90f)

    // Energiezone unten rechts (Feuer/Wasser/etc. Orb) + Zentrum für Verfügbarkeitsprüfung
    val energyZone = RectF(0.81f, 0.810f, 0.97f, 0.890f)
    val energyCenter = RectF(0.84f, 0.822f, 0.93f, 0.865f)

    // Button „Zug beenden“ (nur sichtbar, wenn du am Zug bist)
    val endTurnButton = RectF(0.69f, 0.468f, 0.97f, 0.525f)

    // Gegner-Tracker ROIs: Ablagestapel (links oben, 180° gedreht), Energie-Orb, Trainer-Header, Stadion, Menü-Button
    val oppDiscard = RectF(0.00f, 0.225f, 0.185f, 0.345f)
    val oppEnergyOrb = RectF(0.115f, 0.162f, 0.162f, 0.184f)
    val playedTrainerHeader = RectF(0.16f, 0.270f, 0.84f, 0.360f)
    val stadiumHeader = RectF(0.74f, 0.315f, 0.96f, 0.375f)
    val battleMenuButton = RectF(0.042f, 0.782f, 0.118f, 0.812f)
    val oppClock = RectF(0.78f, 0.080f, 0.94f, 0.108f)
    val myClock = RectF(0.05f, 0.962f, 0.22f, 0.992f)
    val matchResultBanner = RectF(0.15f, 0.20f, 0.85f, 0.29f)

    fun headerOf(slot: RectF, fraction: Float = 0.34f): RectF =
        RectF(slot.left, (slot.top - 0.008f).coerceAtLeast(0f), slot.right, slot.top + slot.height() * fraction)

    fun floatingHpOf(slot: RectF): RectF =
        RectF(
            slot.left + slot.width() * 0.52f,
            (slot.top - 0.034f).coerceAtLeast(0f),
            (slot.right + 0.03f).coerceAtMost(1f),
            slot.top + slot.height() * 0.16f
        )

    fun isEnergyAvailable(bitmap: Bitmap): Boolean {
        val x0 = (energyCenter.left * bitmap.width).toInt().coerceIn(0, bitmap.width - 1)
        val y0 = (energyCenter.top * bitmap.height).toInt().coerceIn(0, bitmap.height - 1)
        val x1 = (energyCenter.right * bitmap.width).toInt().coerceIn(x0 + 1, bitmap.width)
        val y1 = (energyCenter.bottom * bitmap.height).toInt().coerceIn(y0 + 1, bitmap.height)
        val hsv = FloatArray(3)
        var sat = 0
        var tot = 0
        val step = maxOf(1, (x1 - x0) / 14)
        var y = y0
        while (y < y1) {
            var x = x0
            while (x < x1) {
                Color.colorToHSV(bitmap.getPixel(x, y), hsv)
                tot++
                if (hsv[1] > 0.35f) sat++
                x += step
            }
            y += step
        }
        return tot > 0 && (sat.toFloat() / tot) >= 0.22f
    }

    fun isSlotEmpty(bitmap: Bitmap, slot: RectF): Boolean {
        val dx = slot.width() * 0.20f
        val dy = slot.height() * 0.20f
        val x0 = ((slot.left + dx) * bitmap.width).toInt().coerceIn(0, bitmap.width - 1)
        val y0 = ((slot.top + dy) * bitmap.height).toInt().coerceIn(0, bitmap.height - 1)
        val x1 = ((slot.right - dx) * bitmap.width).toInt().coerceIn(x0 + 1, bitmap.width)
        val y1 = ((slot.bottom - dy) * bitmap.height).toInt().coerceIn(y0 + 1, bitmap.height)
        val hsv = FloatArray(3)
        var tot = 0
        var dark = 0
        var sumV = 0.0
        var sumV2 = 0.0
        val step = maxOf(2, (x1 - x0) / 14)
        var y = y0
        while (y < y1) {
            var x = x0
            while (x < x1) {
                Color.colorToHSV(bitmap.getPixel(x, y), hsv)
                val v = hsv[2].toDouble()
                tot++
                sumV += v
                sumV2 += v * v
                if (v < 0.55f) dark++
                x += step
            }
            y += step
        }
        if (tot == 0) return true
        val meanV = sumV / tot
        val stdV = kotlin.math.sqrt((sumV2 / tot - meanV * meanV).coerceAtLeast(0.0))
        val darkPct = dark.toFloat() / tot
        return darkPct < 0.03f && stdV < 0.075
    }

    fun crop(bitmap: Bitmap, norm: RectF): Bitmap {
        val x = (norm.left * bitmap.width).toInt().coerceIn(0, bitmap.width - 1)
        val y = (norm.top * bitmap.height).toInt().coerceIn(0, bitmap.height - 1)
        val w = ((norm.width() * bitmap.width).toInt()).coerceIn(1, bitmap.width - x)
        val h = ((norm.height() * bitmap.height).toInt()).coerceIn(1, bitmap.height - y)
        return Bitmap.createBitmap(bitmap, x, y, w, h)
    }

    fun cropScaled(bitmap: Bitmap, norm: RectF, scale: Float = 2f): Bitmap {
        val cropped = crop(bitmap, norm)
        if (scale == 1f) return cropped
        val sw = maxOf(1, (cropped.width * scale).toInt())
        val sh = maxOf(1, (cropped.height * scale).toInt())
        val scaled = Bitmap.createScaledBitmap(cropped, sw, sh, true)
        if (scaled != cropped) cropped.recycle()
        return scaled
    }

    fun cropRotatedScaled(bitmap: Bitmap, norm: RectF, degrees: Float, scale: Float = 2.5f): Bitmap {
        val cropped = crop(bitmap, norm)
        val m = Matrix().apply {
            postRotate(degrees)
            if (scale != 1f) postScale(scale, scale)
        }
        val rotated = Bitmap.createBitmap(cropped, 0, 0, cropped.width, cropped.height, m, true)
        if (rotated != cropped) cropped.recycle()
        return rotated
    }

    /**
     * Erkennt anhand des grauen runden Menü-Buttons unten links (≡), ob ein Kampf aktiv ist.
     */
    fun isBattleScreen(bitmap: Bitmap): Boolean {
        val x0 = (battleMenuButton.left * bitmap.width).toInt().coerceIn(0, bitmap.width - 1)
        val y0 = (battleMenuButton.top * bitmap.height).toInt().coerceIn(0, bitmap.height - 1)
        val x1 = (battleMenuButton.right * bitmap.width).toInt().coerceIn(x0 + 1, bitmap.width)
        val y1 = (battleMenuButton.bottom * bitmap.height).toInt().coerceIn(y0 + 1, bitmap.height)
        val hsv = FloatArray(3)
        var darkNeutral = 0
        var tot = 0
        val step = maxOf(1, (x1 - x0) / 10)
        var y = y0
        while (y < y1) {
            var x = x0
            while (x < x1) {
                Color.colorToHSV(bitmap.getPixel(x, y), hsv)
                tot++
                if (hsv[2] in 0.18f..0.52f && hsv[1] < 0.35f) darkNeutral++
                x += step
            }
            y += step
        }
        return tot > 0 && (darkNeutral.toFloat() / tot) >= 0.35f
    }

    /**
     * Adaptiver Graustufen-Kontrast (invertiert) für hellen/silbernen Text auf dunklem
     * Immersive-/Full-Art-Hintergrund (z. B. Lugia ex, Suicune ex).
     */
    fun extractWhiteTextHighContrast(src: Bitmap): Bitmap {
        val w = src.width
        val h = src.height
        val pixels = IntArray(w * h)
        src.getPixels(pixels, 0, w, 0, 0, w, h)
        val lums = FloatArray(pixels.size)
        var sum = 0f
        for (i in pixels.indices) {
            val p = pixels[i]
            val r = Color.red(p)
            val g = Color.green(p)
            val b = Color.blue(p)
            val lum = (0.299f * r + 0.587f * g + 0.114f * b) / 255f
            lums[i] = lum
            sum += lum
        }
        val meanLum = if (lums.isNotEmpty()) sum / lums.size else 0.5f
        val low = if (meanLum < 0.55f) (meanLum + 0.08f).coerceIn(0.18f, 0.48f) else 0.56f
        val high = (low + 0.34f).coerceAtMost(0.92f)
        val span = (high - low).coerceAtLeast(0.12f)
        for (i in pixels.indices) {
            val norm = ((lums[i] - low) / span).coerceIn(0f, 1f)
            val gray = ((1f - norm) * 255f).toInt().coerceIn(0, 255)
            pixels[i] = Color.rgb(gray, gray, gray)
        }
        return Bitmap.createBitmap(pixels, w, h, Bitmap.Config.ARGB_8888)
    }

    /**
     * Erkennt den Energietyp (0..7) anhand der dominanten HSV-Farbe im Energie-Orb.
     * Gibt -1 zurück, wenn kein eindeutiger Energie-Orb erkannt wird.
     */
    fun classifyEnergyColor(bitmap: Bitmap, norm: RectF): Int {
        val x0 = (norm.left * bitmap.width).toInt().coerceIn(0, bitmap.width - 1)
        val y0 = (norm.top * bitmap.height).toInt().coerceIn(0, bitmap.height - 1)
        val x1 = (norm.right * bitmap.width).toInt().coerceIn(x0 + 1, bitmap.width)
        val y1 = (norm.bottom * bitmap.height).toInt().coerceIn(y0 + 1, bitmap.height)

        val counts = IntArray(8)
        val hsv = FloatArray(3)
        val step = maxOf(1, (x1 - x0) / 14)

        var y = y0
        while (y < y1) {
            var x = x0
            while (x < x1) {
                val px = bitmap.getPixel(x, y)
                Color.colorToHSV(px, hsv)
                val h = hsv[0]
                val s = hsv[1]
                val v = hsv[2]
                if (s > 0.35f && v > 0.22f) {
                    when {
                        h in 85f..155f -> counts[0]++                      // Pflanze (Grün)
                        h < 22f || h > 342f -> counts[1]++                 // Feuer (Rot)
                        h in 155f..215f && v < 0.74f -> counts[6]++        // Finsternis (Dunkel-Petrol)
                        h in 190f..240f && v >= 0.74f -> counts[2]++       // Wasser (Helles Blau)
                        h in 42f..68f -> counts[3]++                       // Elektro (Gelb)
                        h in 265f..325f -> counts[4]++                     // Psycho (Lila)
                        h in 22f..42f -> counts[5]++                       // Kampf (Braun/Orange)
                    }
                } else if (s < 0.22f && v in 0.55f..0.85f) {
                    counts[7]++ // Metall (Silber/Grau)
                }
                x += step
            }
            y += step
        }

        var bestIdx = -1
        var bestVal = 18
        for (i in 0 until 8) {
            if (counts[i] > bestVal) {
                bestVal = counts[i]
                bestIdx = i
            }
        }
        return bestIdx
    }
}
