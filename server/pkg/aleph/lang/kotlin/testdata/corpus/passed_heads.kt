// The constructor a function is passed to, where a class has several, and type arguments of which one
// says nothing.
package shop.chains

import java.util.function.BiConsumer
import java.util.function.Consumer

class Scope {
    fun ship() {}
}

class Build(block: Scope.() -> Unit) {
    constructor(runnable: Runnable) : this({ runnable.run() })
}

class Task {
    constructor(step: Consumer<Order>) {}
    constructor(step: Consumer<Refund>, count: Int) {}
}

class Plan(val step: Consumer<Order>)

class Outer {
    fun ship() {}

    fun pairs(consumer: BiConsumer<*, Order>) {}

    fun use() {
        Build { ship() }
        Task({ it.ship() }, 1)
        Task { it.ship() }
        Plan { it.ship() }
        pairs { a, b -> a.hashCode() }
        pairs { a, b -> b.ship() }
        HashMap<Gone, Order>().keys.first().ship()
        HashMap<Gone, Order>().values.first().ship()
    }
}

class Timed(clock: () -> Order, name: String, wait: Int = 0) {
    constructor(clock: () -> Order, count: Int) : this(clock, "$count")
}

class Clock {
    fun order(): Order = Order()
    fun timed() = Timed({ order() }, 1)
}

class Twice {
    constructor(runnable: Runnable)
    constructor(block: Scope.() -> Unit)
}

class Around {
    fun ship() {}

    fun use() {
        Twice { ship() }
    }

    fun show(one: Any): Refund = Refund()
    fun show(one: List<*>): Order = Order()

    fun shown(items: List<Order>) {
        show(items).ship()
    }
}
