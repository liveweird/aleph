package shop.typing

import lib.things.Factory
import lib.things.Product
import lib.things.Receipt
import lib.things.size
import lib.things.topLevel

open class Parent {
    open fun greet(): Product = Product("g")
}

enum class Mode {
    FAST, SLOW;

    fun label(): String = name
}

class Child(private val stock: Map<String, Product>) : Parent() {
    override fun greet(): Product {
        super.greet().ship()
        return this.greet()
    }

    fun paths(mode: Mode, factory: Factory?) {
        Mode.FAST.label()
        mode.label()
        factory?.build()?.ship()
        stock["a"]?.ship()
        for ((key, value) in stock) value.ship()
        stock.values.forEach { it.ship() }
        listOf(Product("x")).first().ship()
        Receipt().size
    }

    fun locals(mode: Mode) {
        fun local(): Receipt = Receipt()
        local().print()
        val made = object {
            fun inner() = Receipt()
        }
        made.inner().print()
        val chosen = if (mode == Mode.FAST) topLevel() else Factory().build()
        chosen.ship()
        run { topLevel() }.ship()
    }

    fun unknown() {
        val thing = nowhere()
        thing.stamp
        thing.size
    }
}
