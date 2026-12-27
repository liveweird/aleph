package shop.prices

import shop.base.Money
import shop.base.Rate

// What a thing costs.
class Prices(private val rate: Rate) {
    fun total(net: Money): Money {
        val tax = rate.of(net)
        return net.plus(tax)
    }

    fun label(net: Money) = "gross ${total(net)} of $net"
}
