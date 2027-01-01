package shop.asked

import jakarta.persistence.EntityManager

// What the parser cannot take stands beside what is handed over: a part of it says no type.
class AskedBroken(private val em: EntityManager) {
    fun run(order: Order, x: Int) {
        em.persist(order x)
        em.persist((order x))
        em.find((Order::class.java x), 1)
    }
}
