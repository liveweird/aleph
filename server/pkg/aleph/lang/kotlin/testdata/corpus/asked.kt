package demo

import demo.Constants
import jakarta.persistence.EntityManager
import org.springframework.data.jpa.repository.Query
import org.springframework.data.jpa.repository.Query as Jpql

interface Asked {
    @Query("select u from User u")
    fun literal()

    @Query(value = "select * " + "from users " +
        // between the parts
        "where id = ?1", nativeQuery = true)
    fun joined()

    @Query("""
        select *
        from "Order"
        """, nativeQuery = false)
    fun raw()

    @Jpql("from " + "Aliased")
    fun aliased()

    @Query("select * from ${Constants.TABLE}")
    fun templated()

    @Query(Constants.QUERY)
    fun constant()

    @Suppress("a" + "b")
    fun other()

    @Suppress(names = true)
    fun otherTruth()
}

class Calls(val em: EntityManager) {
    fun run(table: String, parts: Array<String>) {
        em.createQuery("select o from Order o")
        em.createNativeQuery("select * " + "from orders", Any::class.java)
        em.createNativeQuery(
            """
                select *
                  from orders
            """.trimIndent(),
        )
        em.createNativeQuery(
            """
                |select *
                |  from orders
            """.trimMargin() + " limit 1",
        )
        em.createNativeQuery("""
            select * from user""".trimIndent() + "_roles")
        em.createNativeQuery("select * from $table")
        em.createNativeQuery("select * from " + table)
        em.createNativeQuery(table)
        em.createNativeQuery("""x""".trimMargin(">"))
        em.createNativeQuery("x".trimIndent())
        em.createNativeQuery("""x""".lowercase())
        em.createNativeQuery("a" - "b")
        em.createQuery(query = "passed by name")
        em.createQuery(*parts)
        em.createQuery()
        em.createQuery { "written after" }
        createQuery("unqualified")
        em.createQuery("one").createQuery("two")
        em.find("not asked")
        em.createQuery(("a" + "b"))
    }
}
