package shop.unsure

open class Shape {
    companion object
}

class Circle : Shape() {
    val radius = 1
    fun roll() {}
}

open class Failure : RuntimeException()

class Missing : Failure() {
    val id = 1
}

data class Point(val x: Int)

enum class Mode { ON }

fun Enum<*>.label() = 1

fun Shape.Companion.parse(text: String): Shape = Shape()

fun checked(s: Shape, f: Failure, g: Failure): Int {
    when {
        s is Circle -> s.roll()
        f is Missing -> f.id
    }
    g.printStackTrace()
    if (s !is Circle) return 0
    return s.radius
}

fun written(p: Point, m: Mode) {
    p.copy()
    p.component1()
    p.javaClass
    m.name
    m.label()
    Mode.valueOf("ON")
    Shape.parse("x")
    p.absent()
}
