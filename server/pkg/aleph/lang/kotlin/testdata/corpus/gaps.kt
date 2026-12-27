package shop.gaps

interface Left {
    fun hop() {}
}

interface Right {
    fun hop() {}
}

class Both : Left, Right {
    override fun hop() {
        super<Right>.hop()
        super<Left>.hop()
    }
}

open class Root {
    open fun dig() {}
}

class Branch : Root() {
    inner class Leaf : Left {
        fun go() {
            super@Branch.dig()
        }
    }
}

class Motor {
    fun start() {}
}

class Truck {
    fun start() {}
}

class Kit {
    fun assemble(): Motor = Motor()
}

fun assemble(): Truck = Truck()

fun make(kit: Kit) = with(kit) { assemble() }

fun drive(kit: Kit) {
    make(kit).start()
}

class Good {
    fun show() {}
}

class Bad {
    fun show() {}
}

fun load(onGood: (Good) -> Unit, onBad: (Bad) -> Unit) {}

fun loaded() {
    load(onBad = { it.show() }, onGood = { it.show() })
}

class Sum {
    fun print() {}
}

class Cash {
    operator fun minus(other: Cash): Sum = Sum()

    fun print() {}
}

fun spend(a: Cash, b: Cash) {
    (a - b).print()
}

open class Page<T>

class NamedPage<N, T> : Page<T>()

fun <T> Page<T>.head(): T = TODO()

fun first(page: NamedPage<Bad, Good>) {
    page.head().show()
}

enum class Op {
    PLUS {
        override fun sym() = "+"

        fun twice() {
            sym()
        }
    };

    open fun sym() = "?"
}

class Runner {
    operator fun invoke() {}
}

fun task() {}

class Holder {
    val task = Runner()

    fun go() {
        task()
    }
}

class Flag {
    operator fun not(): Sum = Sum()

    operator fun unaryMinus(): Sum = Sum()

    fun print() {}
}

fun negate(flag: Flag) {
    (!flag).print()
    (-flag).print()
}

class Span {
    val start = Good()
}

class Version {
    operator fun rangeTo(other: Version): Span = Span()
}

fun between(a: Version, b: Version) {
    (a..b).start.show()
}

typealias Action = () -> Unit

fun report() {}

class Desk {
    val report: Action = {}

    fun go() {
        report()
    }
}

open class Shape {
    open fun area() {}
}

class Square : Shape() {
    fun side() {}
}

fun side() {}

fun Shape.describe() {
    if (this is Square) {
        side()
    }
}
