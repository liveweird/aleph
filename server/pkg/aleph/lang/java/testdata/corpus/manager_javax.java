package shop.queries;

import io.quarkus.hibernate.orm.panache.PanacheRepository;
import javax.persistence.EntityManager;

class Legacy {
    private EntityManager em;

    void old(Order order) {
        em.persist(order);
        em.find(Order.class, 1L);
    }
}

class OrderStore implements PanacheRepository<Order> {
    void kept(Order order) {
        getEntityManager().persist(order);
    }
}
