package shop.prices

import shop.base.Money
import shop.base.Rate

// What a thing costs.
class Prices(private val rate: Rate) {
    fun gross(net: Money): Money {
        val added = rate.of(net)
        return added.plus(net).plus(net)
    }

    fun label(net: Money) = "gross ${gross(net)} of $net"
}
