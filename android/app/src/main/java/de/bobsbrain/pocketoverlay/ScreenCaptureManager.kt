package de.bobsbrain.pocketoverlay

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.util.DisplayMetrics
import android.util.Log
import android.view.WindowManager
import kotlinx.coroutines.delay

class ScreenCaptureManager(context: Context) {
    private val appContext = context.applicationContext
    private val projectionManager =
        appContext.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
    private val windowManager =
        appContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager

    private var projection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var captureThread: HandlerThread? = null
    private var captureHandler: Handler? = null

    private val frameLock = Any()
    private var latestBitmap: Bitmap? = null

    @Volatile
    var frameCount: Long = 0
        private set

    @Volatile
    var isRunning: Boolean = false
        private set

    fun start(resultCode: Int, data: Intent, onStopped: () -> Unit) {
        stop()
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        windowManager.defaultDisplay.getRealMetrics(metrics)
        val width = metrics.widthPixels
        val height = metrics.heightPixels
        val density = metrics.densityDpi

        val thread = HandlerThread("PocketCapture").apply { start() }
        val handler = Handler(thread.looper)
        captureThread = thread
        captureHandler = handler

        val mp = projectionManager.getMediaProjection(resultCode, data)
        mp.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                isRunning = false
                onStopped()
            }
        }, Handler(Looper.getMainLooper()))

        val reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)
        reader.setOnImageAvailableListener({ r ->
            val img = try {
                r.acquireLatestImage()
            } catch (_: Exception) {
                null
            } ?: return@setOnImageAvailableListener

            try {
                val plane = img.planes[0]
                val buffer = plane.buffer
                val pixelStride = plane.pixelStride
                val rowStride = plane.rowStride
                val rowPadding = rowStride - pixelStride * img.width
                val full = Bitmap.createBitmap(
                    img.width + rowPadding / pixelStride,
                    img.height,
                    Bitmap.Config.ARGB_8888
                )
                full.copyPixelsFromBuffer(buffer)
                val cropped = if (rowPadding == 0) full else {
                    val c = Bitmap.createBitmap(full, 0, 0, img.width, img.height)
                    full.recycle()
                    c
                }
                synchronized(frameLock) {
                    latestBitmap?.recycle()
                    latestBitmap = cropped
                    frameCount++
                }
            } catch (e: Exception) {
                Log.w("PocketOverlay", "Image-Konvertierung fehlgeschlagen: ${e.message}")
            } finally {
                img.close()
            }
        }, handler)

        val vd = mp.createVirtualDisplay(
            "PocketOverlayCapture",
            width,
            height,
            density,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            reader.surface,
            null,
            handler
        )

        projection = mp
        imageReader = reader
        virtualDisplay = vd
        isRunning = true
        Log.d("PocketOverlay", "VirtualDisplay gestartet: ${width}x$height @ $density dpi")
    }

    suspend fun captureFreshFrame(afterFrame: Long, timeoutMs: Long = 400): Bitmap? {
        val steps = (timeoutMs / 25).toInt().coerceAtLeast(1)
        for (i in 0 until steps) {
            if (frameCount > afterFrame) break
            delay(25)
        }
        return synchronized(frameLock) {
            val bmp = latestBitmap
            if (bmp != null && !bmp.isRecycled) {
                bmp.copy(Bitmap.Config.ARGB_8888, false)
            } else {
                null
            }
        }
    }

    fun stop() {
        isRunning = false
        virtualDisplay?.release()
        virtualDisplay = null
        imageReader?.setOnImageAvailableListener(null, null)
        imageReader?.close()
        imageReader = null
        projection?.stop()
        projection = null
        captureThread?.quitSafely()
        captureThread = null
        captureHandler = null
        synchronized(frameLock) {
            latestBitmap?.recycle()
            latestBitmap = null
        }
    }
}
