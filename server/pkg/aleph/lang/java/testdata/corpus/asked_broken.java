package demo;

import org.springframework.data.jpa.repository.Query;

// What the parser cannot take stands beside what is asked for: no shorter text may come of it.
interface Broken {
    @Query("select a " "where x")
    void juxtaposed();

    @Query(("select a " "where x"))
    void parenthesized();

    @Query(value = "select a " "where x", nativeQuery = true)
    void named();

    @Query({"select a " "where x", "select b"})
    void listed();

    default void run(Object em) {
        em.createQuery("select a from B " "where x");
        em.createQuery(("select a from B " "where x"));
        em.createQuery("select a from B" x);
        em.createQuery(("select a from B" x));
        em.createQuery(x, "select a " "where x");
    }
}
