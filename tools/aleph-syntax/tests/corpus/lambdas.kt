package sample

fun totals(orders: List<Order>): Map<String, Int> {
    val sums = mutableMapOf<String, Int>()
    orders
        .filter { it.open }
        .forEach { (customer, amount) ->
            sums.merge(customer, amount, Int::plus)
        }
    val label: (Int) -> String = fun(n: Int): String { return "#$n" }
    run outer@{
        orders.forEach {
            if (it.amount == 0) return@outer
        }
    }
    val names = orders.map(Order::customer).map(String::trim)
    val length = names.firstOrNull()?.length ?: 0
    val (first, second) = names.partition { name -> name.startsWith("a") }
    val typed = first as? List<*> ?: second!!
    val checked = typed !is MutableList<*> && length !in 1..10
    with(sums) {
        put(label(length), if (checked) 1 else 0)
    }
    return sums.toMap()
}
