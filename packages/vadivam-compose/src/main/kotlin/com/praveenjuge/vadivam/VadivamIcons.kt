package com.praveenjuge.vadivam

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathBuilder
import androidx.compose.ui.graphics.vector.VectorGroup
import androidx.compose.ui.graphics.vector.VectorPath
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

// scripts/generators/compose.mjs writes icons that call these by name.

/**
 * Every Vadivam icon, as an extension property such as `VadivamIcons.Activity`.
 *
 * Icons are 24 by 24 [ImageVector]s with a black 2-unit stroke. Draw them with
 * `Icon(VadivamIcons.Activity, contentDescription = null)`, which tints the
 * stroke, or with `Image` and a `ColorFilter`.
 */
public object VadivamIcons

/**
 * The solid twin of every Vadivam icon, as an extension property such as
 * `VadivamSolidIcons.Activity` from `com.praveenjuge.vadivam.icons.solid`.
 *
 * Solid icons are 24 by 24 [ImageVector]s filled black by the even-odd rule,
 * with no stroke. `Icon` tints the fill like any other vector.
 */
public object VadivamSolidIcons

/**
 * The duotone twin of every Vadivam icon, as an extension property such as
 * `VadivamDuotoneIcons.Activity` from `com.praveenjuge.vadivam.icons.duotone`.
 *
 * Duotone icons draw the outline over a softer second tone. `Icon` tints both,
 * and keeps the second tone's opacity. Change the second tone with
 * [withSecondTone].
 */
public object VadivamDuotoneIcons

private fun iconBuilder(name: String) = ImageVector.Builder(
    name = name,
    defaultWidth = 24.dp,
    defaultHeight = 24.dp,
    viewportWidth = 24f,
    viewportHeight = 24f,
)

private fun ImageVector.Builder.lines(
    alpha: Float = 1f,
    name: String = "",
    pathBuilder: PathBuilder.() -> Unit,
) = path(
    name = name,
    stroke = SolidColor(Color.Black),
    strokeAlpha = alpha,
    strokeLineWidth = 2f,
    strokeLineCap = StrokeCap.Round,
    strokeLineJoin = StrokeJoin.Round,
    pathBuilder = pathBuilder,
)

/** Builds one icon. Used by the generated `VadivamIcons` properties. */
public fun vadivamIcon(name: String, pathBuilder: PathBuilder.() -> Unit): ImageVector =
    iconBuilder("Vadivam.$name").lines(pathBuilder = pathBuilder).build()

/** Builds one solid icon. Used by the generated `VadivamSolidIcons` properties. */
public fun vadivamSolidIcon(name: String, pathBuilder: PathBuilder.() -> Unit): ImageVector =
    iconBuilder("Vadivam.Solid.$name").path(
        fill = SolidColor(Color.Black),
        pathFillType = PathFillType.EvenOdd,
        pathBuilder = pathBuilder,
    ).build()

private const val SECOND_TONE = "VadivamSecondTone"

/**
 * Builds one duotone icon: the lines over a filled second tone, or over some of
 * its lines drawn softer. Used by the generated `VadivamDuotoneIcons` properties.
 */
public fun vadivamDuotoneIcon(
    name: String,
    toneFill: (PathBuilder.() -> Unit)? = null,
    toneLines: (PathBuilder.() -> Unit)? = null,
    pathBuilder: PathBuilder.() -> Unit,
): ImageVector {
    val builder = iconBuilder("Vadivam.Duotone.$name")
    if (toneFill != null) {
        builder.path(
            name = SECOND_TONE,
            fill = SolidColor(Color.Black),
            fillAlpha = 0.25f,
            pathBuilder = toneFill,
        )
    }
    if (toneLines != null) builder.lines(0.4f, SECOND_TONE, toneLines)
    return builder.lines(pathBuilder = pathBuilder).build()
}

/**
 * Returns a copy of a Vadivam icon with a different stroke width in view-box
 * units. Wrap the call in `remember` inside composables.
 *
 * Set [absoluteSize] to the size the icon is drawn at to keep the stroke
 * [strokeWidth] dp wide at any size, like `absoluteStrokeWidth` on the web.
 */
public fun ImageVector.withStrokeWidth(
    strokeWidth: Float,
    absoluteSize: Dp? = null,
): ImageVector {
    val width = if (absoluteSize != null && absoluteSize.value > 0f) {
        strokeWidth * viewportWidth / absoluteSize.value
    } else {
        strokeWidth
    }
    return mapPaths { _, path -> path.painted(strokeLineWidth = width) }
}

/**
 * Returns a copy of a duotone icon with a different second tone. Wrap the call
 * in `remember` inside composables.
 *
 * `Icon` tints every part of a vector in one color, so give it
 * `tint = Color.Unspecified` to see [color], and set [mainColor] for the lines.
 */
public fun ImageVector.withSecondTone(
    color: Color? = null,
    opacity: Float? = null,
    mainColor: Color? = null,
): ImageVector = mapPaths { isSecondTone, path ->
    val brush = (if (isSecondTone) color ?: mainColor else mainColor)?.let(::SolidColor)
    val alpha = opacity.takeIf { isSecondTone }
    path.painted(
        fill = path.fill?.let { brush ?: it },
        fillAlpha = alpha ?: path.fillAlpha,
        stroke = path.stroke?.let { brush ?: it },
        strokeAlpha = alpha ?: path.strokeAlpha,
    )
}

private class PathPaint(
    val fill: Brush?,
    val fillAlpha: Float,
    val stroke: Brush?,
    val strokeAlpha: Float,
    val strokeLineWidth: Float,
)

private fun VectorPath.painted(
    fill: Brush? = this.fill,
    fillAlpha: Float = this.fillAlpha,
    stroke: Brush? = this.stroke,
    strokeAlpha: Float = this.strokeAlpha,
    strokeLineWidth: Float = this.strokeLineWidth,
) = PathPaint(fill, fillAlpha, stroke, strokeAlpha, strokeLineWidth)

private fun ImageVector.mapPaths(paint: (isSecondTone: Boolean, path: VectorPath) -> PathPaint): ImageVector {
    val builder = ImageVector.Builder(
        name = name,
        defaultWidth = defaultWidth,
        defaultHeight = defaultHeight,
        viewportWidth = viewportWidth,
        viewportHeight = viewportHeight,
        tintColor = tintColor,
        tintBlendMode = tintBlendMode,
        autoMirror = autoMirror,
    )
    fun copy(group: VectorGroup) {
        for (node in group) {
            when (node) {
                is VectorPath -> {
                    val painted = paint(node.name == SECOND_TONE, node)
                    builder.addPath(
                        pathData = node.pathData,
                        pathFillType = node.pathFillType,
                        name = node.name,
                        fill = painted.fill,
                        fillAlpha = painted.fillAlpha,
                        stroke = painted.stroke,
                        strokeAlpha = painted.strokeAlpha,
                        strokeLineWidth = painted.strokeLineWidth,
                        strokeLineCap = node.strokeLineCap,
                        strokeLineJoin = node.strokeLineJoin,
                        strokeLineMiter = node.strokeLineMiter,
                    )
                }
                is VectorGroup -> {
                    builder.addGroup(
                        name = node.name,
                        rotate = node.rotation,
                        pivotX = node.pivotX,
                        pivotY = node.pivotY,
                        scaleX = node.scaleX,
                        scaleY = node.scaleY,
                        translationX = node.translationX,
                        translationY = node.translationY,
                        clipPathData = node.clipPathData,
                    )
                    copy(node)
                    builder.clearGroup()
                }
            }
        }
    }
    copy(root)
    return builder.build()
}
