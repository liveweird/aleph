package shop.queries;

import static org.example.Managers.getEntityManager;

import io.quarkus.hibernate.orm.panache.PanacheRepository;

class PanacheImported implements PanacheRepository<Order> {
    void imported() {
        getEntityManager().createQuery("from Order");
    }

    void importedOnThis() {
        this.getEntityManager().createQuery("from Order");
    }
}
