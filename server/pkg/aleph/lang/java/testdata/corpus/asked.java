package demo;

import demo.Constants;
import jakarta.persistence.EntityManager;
import org.springframework.data.jpa.repository.Query;

interface Asked {
    @Query("select u from User u")
    void literal();

    @Query(value = "select * " + "from users "
        // between the parts
        + "where id = ?1", nativeQuery = true)
    void joined();

    @Query(value = """
            select *
              from "Order" \
            where name = 'a\tb'\s
            """, nativeQuery = false)
    void block();

    @Query((("select ") + ("x")) + " from y")
    void parenthesized();

    @Query("select " + Constants.TABLE)
    void constantPart();

    @Query(Constants.QUERY)
    void constant();

    @org.springframework.data.jpa.repository.Query("from A" + 1)
    void number();

    @SuppressWarnings("a" + "b")
    int other = 0;

    @SuppressWarnings("""
        x""")
    int otherBlock = 0;

    @SuppressWarnings(value = true)
    int otherTruth = 0;
}

class Calls {
    void run(EntityManager em, String table) {
        em.createQuery("select o from Order o");
        em.createNativeQuery("select * from orders where id = " + "1 " + "limit 1", Object.class);
        em.createNativeQuery("""
            select *
            from orders
            """);
        em.createNativeQuery("select * from " + table);
        em.createNativeQuery(String.format("select * from %s", table));
        em.createNativeQuery(table);
        em.createNativeQuery(table == null ? "a" : "b");
        em.createNativeQuery("a" - "b");
        em.createQuery();
        em.find("not asked");
        createQuery("unqualified");
        em.createQuery("one").createQuery("two");
    }
}
