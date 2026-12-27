/*
 * properties.kt once more: reformatted and commented, and nothing else. Every key stays.
 */
package shop.props

// The base.
sealed class Shape(
    val sides : Int, // how many
) {
    abstract val area: Double
    /** Its name. */
    open val name:String="shape"
    val fixed = 1
    protected var hidden = 0
    internal lateinit var later: String
    var counted: Int = 0
        private set
    val computed: Int
        get() = sides * 2
    var written: Int
        get() = 1
        set(value) {
            counted = value
        }
    val inline: Int get() = 3
    val lazily by lazy { object : Runnable { override fun run() {} } }

    open fun draw() {}
    fun erase( ) {
        // nothing
    }
    private fun secret() {}
    protected abstract fun measure(): Double
}

class Square : Shape(4) {
    override val area = 1.0
    override val name = "square"
    final override fun draw() {}
    override fun measure() = 1.0
}

abstract class Figure {
    open class Frame
}

interface Named {
    val id: Long
    val label: String
        get() = "n$id"
    var alias: String
    fun rename(to: String)
    fun greet() = "hi"
    private fun helper() = 1
}

val String.lastChar: Char
    get() = this[length - 1]

var counter = 0

fun < T > List< T >? . orNothing( ) : List<
    T /* item */
> =
    this ?: emptyList()

fun Int.times(
    text:String,
    vararg more:String, // the rest
    separator: String = ",",
): String = text

fun load(path: String) = path

fun load(path: String, limit: Int) = path

fun load(path: Map< String , List < Int > >) = path

expect fun platform(): String

actual fun current(): String = "x"

fun `a name with spaces`() = 1

private data object Hidden

value class Id(
    val value: Long
)

class Service private constructor(private val store: Store) {
    constructor() : this(Store())
}

enum class Level {
    LOW,
    HIGH,
}

@Generated("tool")
class Stub {
    val id = 1
}
