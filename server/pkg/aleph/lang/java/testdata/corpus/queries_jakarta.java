package shop.queries.use;

import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaQuery;
import java.util.List;

class EntityQueries {
    private EntityManager em;

    void all() {
        em.createQuery("select o from Order o");
    }

    void byEntityName() {
        em.createQuery("select c from Client c join fetch c.orders");
    }

    void qualified() {
        em.createQuery("from shop.queries.Invoice");
    }

    void block() {
        em.createNativeQuery("""
            select *
              from order_lines l
              join Orders o on o.id = l.order_id
             where o.note = 'CANARY-in-block' -- from CANARY_comment
            """);
    }

    void copy() {
        em.createNativeQuery("insert into orders (id) " + "select id from staging_orders");
    }

    void change() {
        em.createQuery("update Order o set o.total = 0");
        em.createQuery("delete from Order o where o.id = 1");
    }

    void twice() {
        em.createQuery("from Order");
        em.createNativeQuery("select * from orders");
    }

    void twins() {
        em.createQuery("from ServerConfig");
    }

    void shared() {
        em.createQuery("from Dog");
    }

    void constantName() {
        em.createQuery("from Parcel");
    }

    void schema() {
        em.createNativeQuery("select * from sales.clients");
    }

    void noSchema() {
        em.createNativeQuery("select * from clients");
    }

    void secondary() {
        em.createNativeQuery("select * from stock_detail");
    }

    void lambda(List<String> ids) {
        ids.forEach(id -> em.createNativeQuery("delete from order_lines"));
    }

    void legacy(javax.persistence.EntityManager old) {
        old.createNativeQuery("select * from animals");
    }

    void notRead(String table, CriteriaQuery<String> criteria) {
        em.createNativeQuery("select * from " + table);
        em.createNativeQuery(String.format("select * from orders %s", table));
        em.createNativeQuery(Names.QUERY);
        em.createNativeQuery(table);
        em.createNativeQuery("delete from orders; delete from stock");
        em.createNativeQuery("alter table orders add note int");
        em.createQuery(criteria);
        em.find(Order.class, "select o from Order o");
    }
}

interface Store {
    void createQuery(String text);

    void createNativeQuery(String text);
}

class OwnStore {
    void run(Store store) {
        store.createQuery("from Order");
        store.createNativeQuery("select * from orders");
    }
}

class UnknownReceiver {
    void run() {
        mystery().createNativeQuery("select * from orders");
    }
}

// A call through a type of the program's own is linked to that type, and no member from outside.
interface Reporting extends EntityManager {
}

class Reports {
    void run(Reporting reporting) {
        reporting.createNativeQuery("select * from animals");
    }
}
