package demo

import jakarta.persistence.EntityManager

const val QUERY = "select broken"

class Broken(val em: EntityManager) {
    fun run() {
        em.createQuery(QUERY)
    }

    fun other( {
    }
}
