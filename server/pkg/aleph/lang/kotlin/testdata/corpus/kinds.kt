/** Every element kind of the table, each at the places it can be written. */
package shop.orders

import kotlin.math.PI
import kotlin.math.sqrt as root
import shop.util.*

const val LIMIT = 10

annotation class Audited(val level: Int = 0)

interface Port {
    fun send(line: String)
}

fun interface Check {
    fun passes(value: Int): Boolean
}

object Registry : Port by NoopPort {
    private var count = 0

    override fun send(line: String) {
        count++
    }
}

class Order(val id: Long, var note: String = "", quantity: Int = 1) : Entity(object : Marker {}), Port by object : Port {
    override fun send(line: String) = Unit
} {
    init {
        require(quantity > 0)
    }

    constructor(id: Long) : this(id, "", 1)

    typealias Lines = List<String>

    companion object Factory {
        fun empty(): Order = Order(0)
    }

    inner class Line(val text: String = object { val dash = "-" }.dash)

    val listener = object : Runnable {
        override fun run() {
            fun log(message: String) = println(message)
            class Local(val at: Long)
            log("run")
        }
    }

    fun total(): Int {
        val once = object : Check {
            override fun passes(value: Int) = value > 0
        }
        val sum = listOf(1).sumOf { n ->
            fun doubled() = n * 2
            doubled()
        }
        return sum
    }
}

enum class Kind(val corners: Int) {
    TRIANGLE(3),
    SQUARE(4) {
        init {
            println("square")
        }

        val half = 2

        override fun area(side: Int) = side * side
    },
    OTHER(object : Check {
        override fun passes(value: Int) = true
    }.hashCode());

    open fun area(side: Int) = 0

    companion object
}

class Empty

class Parenthesised()

typealias Orders = Map<String, List<Order?>>

fun top(handler: suspend (Int) -> Unit = {}): Unit = Unit
