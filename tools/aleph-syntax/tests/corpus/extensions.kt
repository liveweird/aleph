package sample

val String.lastChar: Char
    get() = this[length - 1]

fun <T> List<T>?.orNothing(): List<T> = this ?: emptyList()

infix fun Int.times(text: String): String = text.repeat(this)

operator fun Point.plus(other: Point) = Point(x + other.x, y + other.y)

suspend fun <reified T> Channel<T>.drain(vararg sinks: (T) -> Unit) {
    for (item in this) sinks.forEach { it(item) }
}

private tailrec fun gcd(a: Long, b: Long): Long = if (b == 0L) a else gcd(b, a % b)

fun main() {
    println(3 times "ab")
    println(listOf("x").orNothing().joinToString(separator = ", "))
}
