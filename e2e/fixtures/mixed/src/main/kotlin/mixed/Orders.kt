package mixed

data class Order(val id: Int, val total: Int)

fun largest(orders: List<Order>): Order? = orders.maxByOrNull { it.total }
