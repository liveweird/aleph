package demo

import org.springframework.data.jpa.repository.Query

// What the parser cannot take stands beside what is asked for: no shorter text may come of it.
interface Broken {
    @Query("select a " "where x")
    fun juxtaposed()

    @Query(("select a " "where x"))
    fun parenthesized()

    @Query(value = "select a " "where x", nativeQuery = true)
    fun named()

    @Query(["select a " "where x", "select b"])
    fun listed()

    @Query("select a from B" x)
    fun trailed()

    @Query(["select a from B" x, "select b"])
    fun arrayed()

    @Query(["select a from B" 1, "select b"])
    fun numbered()

    fun run(em: Any) {
        em.createQuery("select a from B " "where x")
        em.createQuery(("select a from B " "where x"))
        em.createQuery("select a from B " "where x", c)
        em.createQuery("select a from B" x)
        em.createQuery(x "select a from B")
        em.createQuery("select a from B" +)
    }
}
