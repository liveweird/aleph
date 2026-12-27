package sample.shapes

import kotlin.math.PI
import kotlin.math.sqrt as root
import sample.util.*

sealed interface Shape {
    val area: Double
}

data class Circle(val radius: Double) : Shape {
    override val area: Double get() = PI * radius * radius
}

abstract class Polygon<out T : Number>(protected val sides: List<T>) : Shape where T : Comparable<@UnsafeVariance T> {
    init {
        require(sides.size >= 3) { "too few sides" }
    }

    constructor() : this(emptyList())

    enum class Kind(val corners: Int) { TRIANGLE(3), SQUARE(4); }
}

typealias Shapes = Map<String, List<Shape?>>
