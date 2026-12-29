package shop.inside

import io.ktor.server.application.Application
import io.ktor.server.application.ApplicationCall
import io.ktor.server.routing.get
import io.ktor.server.routing.routing

class Order {
    fun total() {}
}

class Tag {
    fun label() {}
}

fun Order.mark() {}

fun Tag.mark() {}

fun Order.late() {}

fun direct(o: Order, t: Tag) {
    fun Order.check(): Tag = Tag()
    fun Tag.check(): Order = Order()
    fun Order.total() {}
    fun Order.mark() {}
    infix fun Order.joins(other: Tag) {}
    o.check().label()
    t.check().total()
    o.total()
    o.mark()
    t.mark()
    o joins t
    listOf(o).forEach { it.check() }
    val named = o::check
}

fun blocks(o: Order) {
    if (true) {
        fun Order.mark() {}
        o.mark()
    }
    o.mark()
    o.late()
    fun Order.late() {}
    o.late()
}

fun hidden(o: Order) {
    fun Order.check() {}
    val check = 1
    o.check()
    fun deeper() {
        o.check()
    }
}

fun Application.cookies() {
    fun ApplicationCall.remember(value: String) {}
    routing {
        get("/start") {
            call.remember("x")
        }
    }
}

fun Order.check() {}

fun elsewhere(o: Order, x: Boolean) {
    fun Tag.check() {}
    if (x) {
        fun Order.check() {}
    }
    o.check()
}

fun outer(o: Order) {
    fun Order.near() {}
    fun inner() {
        o.near()
        fun Order.near() {}
        o.near()
    }
}

fun twice(o: Order) {
    fun Order.near() {}
    run {
        fun Order.near() {}
        o.near()
    }
}
