package com.nequi.nativeapp
import android.content.Context
import android.graphics.*
import android.widget.ImageView
import com.caverock.androidsvg.SVG
object AssetLoader {
    fun load(ctx: Context, path: String, iv: ImageView, tint: Int? = null, sizePx: Int = 192) {
        try {
            if (path.endsWith(".svg")) {
                val svg = ctx.assets.open(path).use { SVG.getFromInputStream(it) }
                val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
                svg.documentWidth = sizePxf; svg.documentHeight = sizePxf
                svg.renderToCanvas(Canvas(bmp))
                iv.setImageBitmap(bmp)
            } else {
                ctx.assets.open(path).use { iv.setImageBitmap(BitmapFactory.decodeStream(it)) }
            }
            if (tint != null) iv.setColorFilter(tint, PorterDuff.Mode.SRC_IN)
        } catch (_: Exception) {}
    }
}
