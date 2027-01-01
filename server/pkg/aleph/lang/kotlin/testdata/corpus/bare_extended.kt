package shop.bare.extended

import jakarta.persistence.Entity
import jakarta.persistence.Table
import org.jetbrains.exposed.v1.core.Column
import org.springframework.data.jpa.repository.JpaRepository

@Entity
@Table(name = "extended_orders")
class Order

interface Orders : JpaRepository<Order, Long>

abstract class Audited(name: String) : org.jetbrains.exposed.v1.core.Table(name) {
    fun org.jetbrains.exposed.v1.core.Table.stamp(column: String): Column<String> = varchar(column, 8)
}

object Stamped : Audited("stamped") {
    val at = stamp("at")
}

class Report(private val orders: Orders) {
    private fun JpaRepository<Order, Long>.delete(id: Long, why: String) {}

    fun clean() = with(orders) { delete(1L, "x") }

    fun clear() = with(orders) { deleteAll() }
}

object Reports {
    fun Orders.summary() = 1
}

class Summary(private val orders: Orders) {
    fun run() = with(Reports) { with(orders) { summary() } }
}

// An extension of the package refuses also where it is certainly for another receiver.
fun Order.shout(times: Int) = times

class Loud : lib.Outside() {
    fun f() = shout(2)
}
