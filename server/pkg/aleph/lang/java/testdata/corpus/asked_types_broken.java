package shop.asked;

import jakarta.persistence.EntityManager;

// What the parser cannot take stands beside what is handed over: a part of it says no type.
class AskedBroken {
    private EntityManager em;

    void run(Order order, int x) {
        em.persist(order x);
        em.persist((order x));
        em.find(Order.class x, 1L);
        em.find((Order.class x), 1L);
    }
}
