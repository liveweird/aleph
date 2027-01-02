package shop.data

import org.jetbrains.exposed.v1.jdbc.selectAll

interface OrderSource {
    fun latest(): Long
}

class StoredOrders : OrderSource {
    override fun latest(): Long = Orders.selectAll().count()
}

class ArchivedOrders : OrderSource {
    override fun latest(): Long = Archive.selectAll().count()
}
