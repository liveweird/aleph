package shop.across

@JvmName("renamed")
fun plain(a: Int) = a

@kotlin.jvm.JvmName(name = "fully")
fun fullName() {}

@jvm.JvmName("""short""")
fun shortName() {}

@JvmName(WIRE)
fun constant() {}

@JvmName("with$WIRE")
fun template() {}

@JvmName("")
fun nameless() {}

@JvmName("x${WIRE}")
fun braced() {}

@JvmName("a\u0062")
fun escaped() {}

@JvmName("a" + "b")
fun added() {}

@JvmSynthetic
fun hidden() {}

@JvmName("both")
@JvmSynthetic
fun both() {}

fun defaults(a: Int, b: Int = 0) {}

@JvmOverloads
fun overloaded(a: Int, b: Int = 0) {}

@JvmName("sum") @JvmOverloads
fun summed(a: Int = 0): Int = a

fun unmarked(a: Int) {}

const val WIRE = "wire"

@JvmField
val field = 1

@field:JvmField
val targeted = 1

lateinit var late: String

lateinit var lateNarrow: String
    private set

internal lateinit var lateInside: String

var narrow: Int = 0
    private set

var narrowInside: Int = 0
    internal set

var wide: Int = 0
    public set

private var kept: Int = 0
    private set

var guarded: Int = 0
    set(value) { field = value }

@get:JvmName("first")
@set:JvmName("assign")
var renamed: Int = 0

var onAccessors: Int = 0
    @JvmName("look") get
    @JvmName("put") set

var onBodies: Int = 0
    @JvmName("peek")
    get() = field
    @JvmName("poke")
    set(value) { field = value }

val ownLine: Int
    @JvmName("given")
    get() = 1

val sameLine: Int @JvmName("inline") get() = 1

val plainOwnLine: Int
    @Suppress("unused")
    get() = WIRE.length

val computed: String = WIRE.trim()
    @JvmName("after") get

var beside: Int = 0; private set

@get:JvmSynthetic
@set:JvmSynthetic
var silent = 0

var silentAccessors = 0
    @JvmSynthetic get
    @JvmSynthetic set

@JvmSynthetic
val silentField = 1

@JvmSynthetic
const val SILENT = 1

@set:[JvmName("many") JvmSynthetic]
var many = 0

@get:[JvmName("some") Suppress("unused")]
val some = 0

@property:JvmName("ignored")
val untargeted = 0

@get:JvmName("unseen")
@get:JvmSynthetic
val both2 = 0

internal var assigned = 0
    @JvmName("assignInside") internal set

var assignedInside = 0
    @JvmName("assignNarrow") internal set

@set:JvmName("assignNever")
var assignedPrivately = 0
    private set

open class Base {
    protected var guardedToo = 0
        protected set

    var lowered = 0
        protected set
}

annotation class Tag(val level: Int = 1, val isOn: Boolean = true)

@JvmRecord
data class Span(val from: Int, @get:JvmName("upTo") val to: Int) {
    val width: Int get() = to - from
}

class Vault {
    @PublishedApi
    internal fun published() {}

    @PublishedApi @JvmName("other")
    internal fun publishedOther() {}

    @PublishedApi
    fun shown() {}

    internal fun hiddenAlone() {}

    @PublishedApi
    internal var key = 0

    @PublishedApi
    internal val isOpen = true

    @PublishedApi
    internal var isShut = true

    @PublishedApi
    internal var island = 0

    @PublishedApi
    internal var sealedKey = 0
        private set

    @PublishedApi
    internal var openKey = 0
        internal set

    @PublishedApi
    internal lateinit var lateKey: String
}

@kotlin.PublishedApi
internal const val CODE = 1

class Bare()

class Made(a: Int = 0, val b: String = "")

class Partly(a: Int, b: Int = 0)

class Overloaded @JvmOverloads constructor(
    a: Int = 0,
    @get:JvmName("size") var b: Int = 0,
    @JvmField val c: Int = 0,
    @set:JvmSynthetic var d: Int = 0,
    @JvmSynthetic val e: Int = 0,
)

class Second {
    constructor(a: Int = 0)

    @JvmOverloads
    constructor(a: String, b: Int = 0)

    constructor(a: Long)
}

object Only {
    @JvmStatic
    fun stat() {}

    @JvmStatic
    var whole = 0

    @get:JvmStatic
    var onlyRead = 0

    var onlyWrite = 0
        @JvmStatic set

    @JvmStatic
    var lowered = 0
        private set

    const val ONE = 1

    @JvmField
    val two = 2

    lateinit var three: String
}

class Holding {
    companion object {
        @JvmStatic fun create(a: Int = 0) = a

        const val TWO = 2
        lateinit var late: String
    }
}

interface Port {
    companion object {
        lateinit var late: String
        const val ID = 1
        @JvmStatic fun open() {}
    }
}

value class Id(val value: Long)

@JvmInline
value class Code(val value: String)

inline class Old(val value: Int)

fun takes(id: Id, code: Code) {}

class Outer {
    inner class Inner(a: Int = 0)

    class Shut private constructor(a: Int = 0)

    class Guarded protected constructor(a: Int = 0)

    class Written(a: Int = 0) {
        val held = 1

        constructor() : this(1)
    }
}

enum class Level(val at: Int = 0) { LOW }

class After(a: Int = 0) {
    constructor(a: String) : this(1)
}
