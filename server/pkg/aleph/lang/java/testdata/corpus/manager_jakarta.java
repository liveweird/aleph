package shop.queries;

import jakarta.persistence.EntityManager;

class Managed {
    private EntityManager em;

    void found() {
        em.find(Order.class, 1L);
    }

    void referred() {
        em.getReference(shop.queries.Customer.class, 1L);
    }

    void saved(Order order) {
        em.persist(order);
    }

    void merged(Customer customer) {
        em.merge(customer);
    }

    void removed(Invoice invoice) {
        em.remove(invoice);
    }

    void refreshed(Stock stock) {
        em.refresh(stock);
    }

    void queried() {
        em.createQuery("from Order");
        em.find((Order.class), 2L);
    }
}
