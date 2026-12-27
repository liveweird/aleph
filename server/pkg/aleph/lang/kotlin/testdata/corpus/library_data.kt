package shop.data

class Id {
    val value = 1
}

class Order {
    val size = 1
    val price = 2
    val value = 3
}

class Holder(val byId: Map<Id, Order>, val orders: List<Order>) {
    val later = lazy { Order() }

    fun entries() {
        byId.forEach { k, v -> k.value }
    }

    fun parts() {
        orders.chunked(10) { batch -> batch.size }
    }

    fun held() {
        later.value
        println(listOf(1))
    }
}
