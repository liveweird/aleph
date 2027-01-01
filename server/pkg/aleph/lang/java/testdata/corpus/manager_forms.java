package shop.queries;

import jakarta.persistence.Entity;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.Table;
import java.util.List;
import java.util.Map;

interface Shaped {
}

class Plain {
}

// It has members of the names and is no EntityManager.
class Em {
    void persist(Object any) {
    }
}

@Entity
@Table(name = "notes")
class Note {
    void save(EntityManager em) {
        em.persist(this);
    }
}

class Forms {
    private EntityManager em;
    private OrderLine held;

    void parameter(Order order) {
        em.persist(order);
    }

    void local() {
        Order one = new Order();
        em.persist(one);
        var two = new Invoice();
        em.merge(two);
    }

    void field() {
        em.remove(held);
    }

    void created() {
        em.persist(new Stock());
    }

    void result() {
        em.persist(make());
    }

    Parcel make() {
        return null;
    }

    void cast(Object any) {
        em.remove((Animal) any);
    }

    void lambda(List<Order> orders) {
        orders.forEach(one -> em.remove(one));
    }

    // Of two classes of one simple name, the one of this package is meant.
    void twin(ServerConfig config) {
        em.persist(config);
    }

    // One way of the choice is not known, so the type is a guess.
    void guessed(boolean flag, Order order) {
        em.persist(flag ? order : Missing.order());
    }
}

class Untyped {
    private EntityManager em;

    void dog(Dog dog) {
        em.persist(dog);
        em.find(Dog.class, 1L);
    }

    void object(Object any) {
        em.persist(any);
    }

    void shaped(Shaped any) {
        em.merge(any);
        em.find(Shaped.class, 1L);
    }

    <T> void generic(T any) {
        em.remove(any);
    }

    void many(List<Order> orders) {
        em.persist(orders);
    }

    void plain(Plain plain) {
        em.persist(plain);
        em.find(Plain.class, 1L);
    }

    void crossed(Class<Order> type, Order order) {
        em.find(type, 1L);
        em.find(order.getClass(), 1L);
        em.find(order, 1L);
        em.persist(Order.class);
    }

    void found() {
        em.remove(em.find(Invoice.class, 1L));
    }

    // Two classes with nothing of ours above both: the first, which one way hands over, is a guess.
    void either(boolean flag) {
        em.persist(flag ? new Order() : new Invoice());
    }
}

class Unsaid {
    private EntityManager em;

    void context(Order order) {
        em.lock(order, LockModeType.PESSIMISTIC_WRITE);
        em.contains(order);
        em.detach(order);
    }

    void others(List<Order> orders, Map<String, Order> map, Order order, Em mine) {
        orders.remove(order);
        map.merge("k", order, (a, b) -> a);
        mine.persist(order);
    }
}
