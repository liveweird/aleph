package demo

import jakarta.persistence.EntityManager

// What the parser cannot take may be a part of a text or an assignment: in such a file no local is read.
class Broken {
    fun juxtaposed(em: EntityManager) {
        val q = "select a " "where x"
        em.createQuery(q)
    }

    fun whole(em: EntityManager) {
        val q = "select whole"
        em.createQuery(q)
        em.createQuery("select direct")
    }

    fun open(em: EntityManager) {
        em.createQuery(("select b" x))
    }
}
