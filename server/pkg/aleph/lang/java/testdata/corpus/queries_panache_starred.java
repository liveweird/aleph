package shop.queries;

import static org.example.Matchers.*;

import io.quarkus.hibernate.orm.panache.PanacheRepository;

class PanacheStarred implements PanacheRepository<Order> {
    void starred() {
        getEntityManager().createQuery("from Order");
    }

    void starredOnThis() {
        this.getEntityManager().createQuery("from Order");
    }
}
