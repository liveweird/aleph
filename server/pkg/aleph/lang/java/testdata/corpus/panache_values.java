package shop.panache.values;

import static com.acme.Db.entityManager;
import static com.acme.Db.id;
import static com.acme.Db.session;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;

// Java has no `session` or `entityManager` of the repository to call: Kotlin alone reads a getter so.
class Values implements PanacheRepository<Value> {
    void run() {
        session();
        entityManager();
    }
}

// `id` is a field of the entity, and no method.
class Kept extends PanacheEntity {
    static void run() {
        id();
    }
}

class Outer {
    static void id() {
    }

    static class Inner extends PanacheEntity {
        static void run() {
            id();
        }
    }
}
