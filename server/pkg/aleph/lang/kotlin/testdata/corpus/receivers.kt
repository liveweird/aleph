package shop.receivers

import org.outside.Session
import org.outside.transaction

class Order

fun Order.validate() {}

class Tag

val Tag.label: Int get() = 2

fun <T> session(block: Session.() -> T): T = TODO()

fun Session.commit() {}

class Service {
    val label = 1

    fun validate() {}

    fun append(s: String) {}

    fun title(s: String) {}

    fun render() {}

    private fun active() {}

    fun direct(o: Order) {
        with(o) { validate() }
    }

    fun buffered() {
        with(StringBuilder()) { append("x") }
    }

    fun drawn() {
        html { title("x") }
    }

    fun Order.check() {
        validate()
    }

    fun Tag.show() {
        label
    }

    fun guarded() {
        transaction {
            active()
            render()
        }
    }

    fun opened() {
        session {
            commit()
            render()
            active()
        }
    }

    fun plain(xs: List<Order>) {
        xs.forEach { render() }
        repeat(2) { render() }
    }
}
