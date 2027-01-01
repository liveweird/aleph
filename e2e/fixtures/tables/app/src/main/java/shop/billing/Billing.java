package shop.billing;

import jakarta.persistence.EntityManager;

public class Billing {
    private final EntityManager entities;

    public Billing(EntityManager entities) {
        this.entities = entities;
    }

    public Invoice open(long id) {
        return entities.find(Invoice.class, id);
    }

    public void save(Invoice invoice) {
        entities.persist(invoice);
    }
}
