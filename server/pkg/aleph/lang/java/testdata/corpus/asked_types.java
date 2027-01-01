package shop.asked;

import jakarta.persistence.EntityManager;

class Asked {
    private EntityManager em;

    void classes(Class<Order> type) {
        em.find(Order.class, 1L);
        em.find((Order.class), 1L);
        em.find(shop.asked.Order.class, 1L);
        em.find(type, 1L);
        em.find(Order[].class, 1L);
        em.find(int.class, 1L);
    }

    void values(Order order) {
        em.persist(order);
        em.persist((order));
        em.persist(new Order());
        em.persist();
        em.other(order);
    }

    void texts() {
        em.remove("CANARY-key");
        String k = "CANARY-local";
        em.remove(k);
    }
}
