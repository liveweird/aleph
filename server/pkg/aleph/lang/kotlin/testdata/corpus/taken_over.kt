package shop.taken

import org.springframework.data.jpa.repository.JpaRepository

class Order

interface Orders : JpaRepository<Order, Long>

interface OrderPort {
    fun save(order: Order): Order
}

class OrderAdapter(private val orders: Orders) : OrderPort {
    override fun save(order: Order): Order = orders.save(order)
}

interface Stamped {
    fun stamp()
}

abstract class StampedOrders : Orders, Stamped

interface ArchivedOrders : Orders {
    fun archive()
}

interface Signed {
    fun sign()
}

fun uses(orders: Orders) {
    orders.stamp()
    orders.archive()
    orders.sign()
    orders.purge()
    orders.reset()
    orders.flush()
}
