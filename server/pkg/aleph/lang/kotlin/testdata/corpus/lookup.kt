package shop.lookup

import lib.things.Base
import lib.things.Box
import lib.things.Factory
import lib.things.Product
import lib.things.Registry
import lib.things.describe
import lib.things.overloaded
import lib.things.topLevel
import lib.things.Receipt as Slip
import org.outside.Client

fun shared() {}

class Screen(private val products: List<Product>, private val box: Box<Product>) : Base() {
    fun inheritance() {
        inherited()
        println(common)
    }

    fun members() {
        val made = Factory.make()
        made.build().ship().print()
        Registry.register("a")
        Registry.size
    }

    fun generics() {
        box.held().ship()
        box.item.title
    }

    fun lambdas() {
        products.forEach { it.ship() }
        products.map { product -> product.title }
        for (one in products) one.ship()
        with(topLevel()) { ship() }
        topLevel().let { it.ship() }
        topLevel().apply { title }
        products.firstOrNull()?.ship()
        (products.lastOrNull() ?: topLevel()).ship()
        products[0].ship()
    }

    fun narrowing(x: Any) {
        if (x is Product) x.ship()
        when (x) {
            is Slip -> x.print()
            else -> {}
        }
        (x as Product).ship()
    }

    fun names(client: Client) {
        shared()
        overloaded(1)
        topLevel().describe()
        Slip().describe()
        client.send()
        client.ship()
        hidden()
        nowhere()
    }

    fun unknown() {
        val thing = nowhere()
        thing.ship()
        thing.describe()
        thing.size
    }
}
