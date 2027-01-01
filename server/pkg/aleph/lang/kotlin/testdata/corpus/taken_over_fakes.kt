package shop.taken

abstract class FakeOrders : Orders {
    fun reset() {}
}

fun inTest(orders: Orders) {
    orders.reset()
}
