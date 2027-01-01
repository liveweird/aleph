package demo

import jakarta.persistence.EntityManager

// A constructor's parameter that is no property is seen in a type that is written where the class is set
// up, and in a function of an initialiser: the name means the parameter there, not the property of the name.
class Repo(sql: String, val em: EntityManager) {
    private val sql = "select * from wrong"
    val job = object : Runnable {
        override fun run() {
            em.createQuery(sql)
        }
    }

    init {
        fun local() {
            em.createQuery(sql)
        }
    }
}

class Handed(held: String, val em: EntityManager) : Base(object : Runnable {
    override fun run() {
        em.createQuery(held)
    }
}) {
    private val held = "select * from wrong_too"
}

// In a method the name is the property's, also in a type that is written there.
class Read(own: String, val em: EntityManager) {
    private val own = "select own"

    fun method() {
        object : Runnable {
            override fun run() {
                em.createQuery(own)
            }
        }
    }
}
