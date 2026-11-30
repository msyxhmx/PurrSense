package dev.twobrain.purrsense.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.drawscope.withTransform
import dev.twobrain.purrsense.data.Grimace

/** A cat's colours, guessed from its description, for the drawing. Port of iOS `Coat`. */
data class Coat(val fur: Color, val marks: Color, val pattern: Pattern) {
    enum class Pattern { PLAIN, TABBY, TUXEDO, CALICO, POINTS }

    companion object {
        val ORANGE = Coat(Color(0xFFEFA863), Color(0xFFC4702B), Pattern.TABBY)

        fun of(appearance: String): Coat {
            val t = appearance.lowercase()
            fun has(vararg w: String) = w.any { t.contains(it) }
            return when {
                has("calico", "tortie", "tortoiseshell") -> Coat(Color(0xFFF8EEE2), Color(0xFFD98743), Pattern.CALICO)
                has("siamese", "point") -> Coat(Color(0xFFF0E2CF), Color(0xFF6B4A36), Pattern.POINTS)
                has("grey", "gray") && has("white") -> Coat(Color(0xFF8B9196), Color(0xFFFAF5EE), Pattern.TUXEDO)
                has("tuxedo") || (has("black") && has("white")) -> Coat(Color(0xFF4A4542), Color(0xFFFAF5EE), Pattern.TUXEDO)
                has("black") -> Coat(Color(0xFF4A4542), Color(0xFF35312F), Pattern.PLAIN)
                has("grey", "gray", "silver", "blue coat") -> Coat(Color(0xFFB9BCBE), Color(0xFF83888B), Pattern.TABBY)
                has("brown") -> Coat(Color(0xFFC9A27C), Color(0xFF7E5A3B), Pattern.TABBY)
                has("orange", "ginger", "marmalade", "oyen", "red tabby") -> ORANGE
                has("white", "cream") -> Coat(Color(0xFFFAF3E8), Color(0xFFE5D3BC), Pattern.PLAIN)
                else -> ORANGE
            }
        }
    }
}

/**
 * A drawn cat whose face follows the five Feline Grimace Scale scores (each 0-2), so a reading can
 * be seen, not only read. It animates between scores. A drawing, not a medical picture.
 * Line-for-line port of ios/PurrSense/Design/CatFace.swift.
 */
@Composable
fun CatFace(g: Grimace = Grimace(), modifier: Modifier = Modifier, coat: Coat = Coat.ORANGE) {
    val spec = tween<Float>(900)
    val ears by animateFloatAsState(g.ears.toFloat(), spec, label = "ears")
    val eyes by animateFloatAsState(g.eyes.toFloat(), spec, label = "eyes")
    val muzzle by animateFloatAsState(g.muzzle.toFloat(), spec, label = "muzzle")
    val whiskers by animateFloatAsState(g.whiskers.toFloat(), spec, label = "whiskers")
    val head by animateFloatAsState(g.head.toFloat(), spec, label = "head")
    Canvas(modifier) {
        val s = minOf(size.width, size.height) / 200f
        withTransform({
            translate((size.width - 200 * s) / 2, size.height - 200 * s) // shoulders on the bottom edge
            scale(s, s, pivot = Offset.Zero)
        }) { drawCat(ears, eyes, muzzle, whiskers, head, coat) }
    }
}

private val INK = Color(0xFF2A211B)
private fun mix(a: Float, b: Float, score: Float) = a + (b - a) * score.coerceIn(0f, 2f) / 2f
private val OUTLINE = Stroke(width = 3f, cap = StrokeCap.Round, join = StrokeJoin.Round)

private fun DrawScope.drawCat(ears: Float, eyes: Float, muzzle: Float, whiskers: Float, head: Float, coat: Coat) {
    val drop = mix(0f, 20f, head)

    // Body: the shoulder line the head drops towards.
    val body = Path().apply {
        moveTo(36f, 204f); cubicTo(44f, 140f, 156f, 140f, 164f, 204f)
    }
    drawPath(body, if (coat.pattern == Coat.Pattern.CALICO) coat.marks else coat.fur)
    drawPath(body, INK, style = OUTLINE)
    if (coat.pattern == Coat.Pattern.TUXEDO) drawOval(coat.marks, Offset(80f, 160f), Size(40f, 60f))

    translate(0f, drop) {
        // Ears: forward and upright at 0, flat and turned out at 2.
        for (side in listOf(-1f, 1f)) {
            fun pt(dx: Float, y: Float) = Offset(100 + side * dx, y)
            val tip = pt(mix(50f, 84f, ears), mix(20f, 62f, ears))
            val outer = pt(62f, 92f)
            val inner = pt(16f, 62f)
            val c1 = pt(mix(62f, 80f, ears), mix(52f, 78f, ears))
            val c2 = pt(mix(30f, 46f, ears), mix(32f, 52f, ears))
            val ear = Path().apply {
                moveTo(outer.x, outer.y); quadraticTo(c1.x, c1.y, tip.x, tip.y); quadraticTo(c2.x, c2.y, inner.x, inner.y)
            }
            val earFill = if (coat.pattern == Coat.Pattern.POINTS || (coat.pattern == Coat.Pattern.CALICO && side > 0)) coat.marks else coat.fur
            drawPath(ear, earFill)
            drawPath(ear, INK, style = OUTLINE)
            val mid = Offset((outer.x + inner.x) / 2, (outer.y + inner.y) / 2)
            fun toward(p: Offset, k: Float) = Offset(mid.x + (p.x - mid.x) * k, mid.y + (p.y - mid.y) * k)
            val a = toward(outer, 0.5f); val b = toward(tip, 0.72f); val c = toward(inner, 0.5f)
            val pink = Path().apply { moveTo(a.x, a.y); lineTo(b.x, b.y); lineTo(c.x, c.y); close() }
            drawPath(pink, Color(0xFFE9A99A).copy(alpha = if (coat.pattern == Coat.Pattern.POINTS) 0.5f else 0.8f))
        }

        // Head.
        val headShape = Path().apply {
            moveTo(100f, 58f)
            cubicTo(146f, 58f, 168f, 84f, 168f, 114f)
            cubicTo(168f, 146f, 138f, 164f, 100f, 164f)
            cubicTo(62f, 164f, 32f, 146f, 32f, 114f)
            cubicTo(32f, 84f, 54f, 58f, 100f, 58f)
            close()
        }
        drawPath(headShape, coat.fur)
        clipPath(headShape) {
            when (coat.pattern) {
                Coat.Pattern.TABBY -> {
                    for ((x, h) in listOf(84f to 20f, 100f to 26f, 116f to 20f)) {
                        drawLine(coat.marks, Offset(x, 60f), Offset(100 + (x - 100) * 0.7f, 60 + h), 6f, StrokeCap.Round)
                    }
                    for (side in listOf(-1f, 1f)) for (y in listOf(112f, 126f)) {
                        drawLine(coat.marks, Offset(100 + side * 70, y), Offset(100 + side * 52, y + 2), 4f, StrokeCap.Round)
                    }
                }
                Coat.Pattern.TUXEDO -> {
                    val p = Path().apply {
                        moveTo(100f, 84f); quadraticTo(116f, 132f, 152f, 172f); lineTo(48f, 172f); quadraticTo(84f, 132f, 100f, 84f); close()
                    }
                    drawPath(p, coat.marks)
                }
                Coat.Pattern.CALICO -> {
                    drawOval(coat.marks, Offset(104f, 44f), Size(76f, 64f))
                    drawOval(Color(0xFF5A504A), Offset(18f, 62f), Size(48f, 48f))
                }
                Coat.Pattern.POINTS -> drawOval(coat.marks.copy(alpha = 0.75f), Offset(66f, 96f), Size(68f, 68f))
                Coat.Pattern.PLAIN -> Unit
            }
        }
        drawPath(headShape, INK, style = OUTLINE)

        // Eyes: open and round at 0, squeezed to a line at 2.
        val darkFur = coat.pattern == Coat.Pattern.TUXEDO || coat == Coat.of("black")
        for (side in listOf(-1f, 1f)) {
            val cx = 100 + side * 28f
            val cy = 106f
            val h = mix(12f, 2f, eyes)
            val w = 14f
            val eye = Path().apply {
                moveTo(cx - w, cy - side)
                quadraticTo(cx, cy - h * 1.9f, cx + w, cy + side)
                quadraticTo(cx, cy + h * 1.7f, cx - w, cy - side)
                close()
            }
            drawPath(eye, Color(0xFFE9D36A))
            drawPath(eye, if (darkFur) Color(0xFF171210) else INK, style = OUTLINE)
            clipPath(eye) {
                drawOval(INK, Offset(cx - 5, cy - 12), Size(10f, 24f))
                if (eyes < 1.4f) drawOval(Color.White, Offset(cx - 3, cy - 7), Size(4f, 4f))
            }
        }

        // Muzzle: round and soft at 0, flat and wide at 2.
        val mw = mix(22f, 30f, muzzle)
        val mh = mix(17f, 10f, muzzle)
        val lightMuzzle = if (coat.pattern == Coat.Pattern.POINTS) Color(0xFF8A6750)
            else Color.White.copy(alpha = if (coat.pattern == Coat.Pattern.TUXEDO) 1f else 0.6f)
        for (side in listOf(-1f, 1f)) {
            drawOval(lightMuzzle, Offset(100 + side * mw * 0.62f - mw * 0.76f, 138 - mh), Size(mw * 1.52f, mh * 2))
        }
        val nose = Path().apply {
            moveTo(91f, 122f); quadraticTo(100f, 118f, 109f, 122f); quadraticTo(107f, 130f, 100f, 132f); quadraticTo(93f, 130f, 91f, 122f); close()
        }
        drawPath(nose, Color(0xFFC8695A))
        for (side in listOf(-1f, 1f)) {
            val mouth = Path().apply {
                moveTo(100f, 132f); lineTo(100f, 138f)
                quadraticTo(100 + side * 10, mix(152f, 140f, muzzle), 100 + side * mix(16f, 22f, muzzle), mix(140f, 142f, muzzle))
            }
            drawPath(mouth, INK, style = OUTLINE)
        }

        // Whiskers: loose and drooping at 0, straight and pulled forward at 2.
        val whisker = if (coat.pattern == Coat.Pattern.TUXEDO) Color(0xFF8B837B) else INK
        for (side in listOf(-1f, 1f)) {
            listOf(-6f, 0f, 6f).forEachIndexed { i, dy ->
                val start = Offset(100 + side * 30, 136 + dy * 0.7f)
                val spread = listOf(mix(-4f, -6f, whiskers), mix(8f, 0f, whiskers), mix(20f, 6f, whiskers))[i]
                val end = Offset(100 + side * mix(88f, 92f, whiskers), 136 + spread + mix(8f, -10f, whiskers))
                val bow = mix(-12f, 0f, whiskers)
                val p = Path().apply {
                    moveTo(start.x, start.y); quadraticTo((start.x + end.x) / 2, (start.y + end.y) / 2 + bow, end.x, end.y)
                }
                drawPath(p, whisker, style = Stroke(2.4f, cap = StrokeCap.Round))
            }
        }
    }
}
