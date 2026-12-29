@file:JvmName("Tools")

package shop.across

import kotlin.jvm.JvmName as Called
import kotlin.jvm.JvmStatic as Lifted
import kotlin.jvm.JvmOverloads
import other.marks.JvmSynthetic
import other.marks.Thing as Other
import other.marks.Field as JvmStatic
import other.marks.PublishedApi

annotation class JvmField

@Called("alias")
fun aliased() {}

@JvmName("own")
fun stillCounts() {}

@JvmSynthetic
fun notOurs() {}

@kotlin.jvm.JvmSynthetic
fun full() {}

@JvmOverloads
fun imported(a: Int = 0) {}

@JvmField
val declared = 1

@PublishedApi
internal fun notPublished() {}

@kotlin.PublishedApi
internal fun reallyPublished() {}

object Held {
    @Lifted
    fun aliasedStatic() {}

    @JvmStatic
    fun otherStatic() {}

    @other.marks.JvmName("x")
    fun elsewhere() {}

    @jvm.JvmStatic
    fun qualified() {}

    @property:Lifted
    val wholeStatic = 1
}
