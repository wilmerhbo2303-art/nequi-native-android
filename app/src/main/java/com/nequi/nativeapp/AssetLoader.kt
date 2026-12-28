package com.nequi.nativeapp
import android.content.Context
import android.graphics.*
import android.widget.ImageView
import com.caverock.androidsvg.SVG
object AssetLoader {
    fun load(ctx: Context, path: String, iv: ImageView, tint: Int? = null) {
        try {
            if (path.endsWith(".svg")) {
                val svg = ctx.assets.open(path).use { SVG.getFromInputStream(it) }
                val bmp = Bitmap.createBitmap(128, 128, Bitmap.Config.ARGB_8888)
                svg.documentWidth = 128f; svg.documentHeight = 128f
                svg.renderToCanvas(Canvas(bmp))
                iv.setImageBitmap(bmp)
            } else {
                ctx.assets.open(path).use { iv.setImageBitmap(BitmapFactory.decodeStream(it)) }
            }
            if (tint != null) iv.setColorFilter(tint, PorterDuff.Mode.SRC_IN)
        } catch (_: Exception) {}
    }
}
