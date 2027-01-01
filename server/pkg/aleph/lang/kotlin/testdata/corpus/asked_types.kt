package shop.asked

import jakarta.persistence.EntityManager

class Asked(private val em: EntityManager) {
    fun classes() {
        em.find(Order::class.java, 1L)
        em.find((Order::class.java), 1L)
        em.find(shop.asked.Order::class.java, 1L)
        em.getReference(Order::class.java, 1L)
    }

    fun values(order: Order) {
        em.persist(order)
        em.persist((order))
        em.persist(Order())
        em.persist()
        em.other(order)
    }

    fun none(o: Order, os: Array<Order>, type: Class<Order>) {
        em.persist(entity = o)
        em.persist(*os)
        em.find(o::class.java, 1)
        em.find(Order::class, 1)
        em.find(type, 1)
    }

    inline fun <reified T> generic(id: Long) {
        em.find(T::class.java, id)
    }

    fun texts() {
        em.remove("CANARY-key")
        val k = "CANARY-local"
        em.remove(k)
    }
}
