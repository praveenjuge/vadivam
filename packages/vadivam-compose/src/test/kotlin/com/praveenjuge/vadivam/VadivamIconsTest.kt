package com.praveenjuge.vadivam

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.PathNode
import androidx.compose.ui.graphics.vector.VectorPath
import androidx.compose.ui.unit.dp
import com.praveenjuge.vadivam.icons.Activity
import com.praveenjuge.vadivam.icons.byName
import com.praveenjuge.vadivam.icons.duotone.House as DuotoneHouse
import com.praveenjuge.vadivam.icons.duotone.Minus as DuotoneMinus
import com.praveenjuge.vadivam.icons.duotone.byName as duotoneByName
import com.praveenjuge.vadivam.icons.duotone.names as duotoneNames
import com.praveenjuge.vadivam.icons.names
import com.praveenjuge.vadivam.icons.solid.Activity as SolidActivity
import com.praveenjuge.vadivam.icons.solid.byName as solidByName
import com.praveenjuge.vadivam.icons.solid.names as solidNames
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class VadivamIconsTest {
    @Test
    fun everyIconIsAStroked24pxVector() {
        assertTrue(VadivamIcons.names.size > 1000)
        for (name in VadivamIcons.names) {
            val icon = VadivamIcons.byName(name)!!
            assertEquals(name, 24.dp, icon.defaultWidth)
            assertEquals(name, 24f, icon.viewportWidth)
            val path = icon.root.single() as VectorPath
            assertEquals(name, 2f, path.strokeLineWidth)
            assertEquals(name, StrokeCap.Round, path.strokeLineCap)
            assertEquals(name, StrokeJoin.Round, path.strokeLineJoin)
            assertTrue(name, path.pathData.first() is PathNode.MoveTo)
        }
    }

    @Test
    fun iconsAreCachedAndLookedUpByName() {
        assertSame(VadivamIcons.Activity, VadivamIcons.Activity)
        assertSame(VadivamIcons.Activity, VadivamIcons.byName("activity"))
        assertNull(VadivamIcons.byName("not-an-icon"))
    }

    @Test
    fun withStrokeWidthCopiesGeometry() {
        val original = VadivamIcons.Activity.root.single() as VectorPath
        val thin = VadivamIcons.Activity.withStrokeWidth(1.5f).root.single() as VectorPath
        assertEquals(1.5f, thin.strokeLineWidth)
        assertEquals(original.pathData, thin.pathData)
        val absolute = VadivamIcons.Activity.withStrokeWidth(2f, absoluteSize = 48.dp).root.single() as VectorPath
        assertEquals(1f, absolute.strokeLineWidth)
    }

    @Test
    fun everyIconHasAFilledSolidTwin() {
        assertEquals(VadivamIcons.names, VadivamSolidIcons.solidNames)
        for (name in VadivamSolidIcons.solidNames) {
            val icon = VadivamSolidIcons.solidByName(name)!!
            assertEquals(name, 24.dp, icon.defaultWidth)
            assertEquals(name, 24f, icon.viewportWidth)
            val path = icon.root.single() as VectorPath
            assertNotNull(name, path.fill)
            assertNull(name, path.stroke)
            assertEquals(name, PathFillType.EvenOdd, path.pathFillType)
            assertTrue(name, path.pathData.first() is PathNode.MoveTo)
        }
        assertSame(VadivamSolidIcons.SolidActivity, VadivamSolidIcons.solidByName("activity"))
    }

    @Test
    fun everyIconHasADuotoneTwin() {
        assertEquals(VadivamIcons.names, VadivamDuotoneIcons.duotoneNames)
        for (name in VadivamDuotoneIcons.duotoneNames) {
            val paths = VadivamDuotoneIcons.duotoneByName(name)!!.root.map { it as VectorPath }
            assertTrue(name, paths.size in 1..2)
            assertEquals(name, 1f, paths.last().strokeAlpha)
            assertEquals(name, 2f, paths.last().strokeLineWidth)
            if (paths.size == 1) continue
            val tone = paths.first()
            if (tone.fill == null) assertEquals(name, 0.3f, tone.strokeAlpha) else assertEquals(name, 0.15f, tone.fillAlpha)
        }
        assertEquals(1, VadivamDuotoneIcons.DuotoneMinus.root.count())
    }

    @Test
    fun withSecondToneChangesOnlyTheSecondTone() {
        val original = VadivamDuotoneIcons.DuotoneHouse.root.map { it as VectorPath }
        val (tone, lines) = VadivamDuotoneIcons.DuotoneHouse
            .withStrokeWidth(1.5f)
            .withSecondTone(Color.Yellow, opacity = 1f)
            .root.map { it as VectorPath }
        assertEquals(SolidColor(Color.Yellow), tone.fill)
        assertEquals(1f, tone.fillAlpha)
        assertNull(tone.stroke)
        assertEquals(original[1].stroke, lines.stroke)
        assertEquals(1.5f, lines.strokeLineWidth)
        val (_, painted) = VadivamDuotoneIcons.DuotoneHouse
            .withSecondTone(mainColor = Color.Blue)
            .root.map { it as VectorPath }
        assertEquals(SolidColor(Color.Blue), painted.stroke)
    }
}
