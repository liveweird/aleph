package shop.queries;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import org.example.Audited;

class PanacheOrders implements PanacheRepository<Order> {
    Runnable later = () -> getEntityManager().createQuery("from Order");

    static Runnable never = () -> getEntityManager().createQuery("from Order");

    static {
        getEntityManager().createQuery("from Order");
    }

    {
        getEntityManager().createQuery("from Order");
    }

    void bare() {
        getEntityManager().createQuery("from Order");
    }

    void onThis() {
        this.getEntityManager().createNativeQuery("select * from order_lines");
    }

    void onAnother(PanacheOrders orders) {
        orders.getEntityManager().createNativeQuery("select * from stock");
    }

    void ofType() {
        getEntityManager(Order.class).createQuery("from Order");
    }

    void kept() {
        var manager = getEntityManager();
        manager.createQuery("from Order");
    }

    void inLambda() {
        start(() -> getEntityManager().createQuery("from Order"));
    }

    static void still() {
        getEntityManager().createQuery("from Order");
    }

    static void stillLambda() {
        start(() -> getEntityManager().createQuery("from Order"));
    }

    static void start(Runnable work) {
    }

    void anonymous() {
        new Runnable() {
            public void run() {
                getEntityManager().createQuery("from Order");
            }
        };
    }

    static void anonymousRepository() {
        new PanacheRepository<Order>() {
            void inAnonymous() {
                getEntityManager().createQuery("from Order");
            }
        };
    }

    void local() {
        class Helper {
            void inLocal() {
                getEntityManager().createQuery("from Order");
            }
        }
    }

    class Cursor {
        void inner() {
            getEntityManager().createQuery("from Order");
        }
    }

    static class Archive implements PanacheRepository<Order> {
        void nested() {
            getEntityManager().createQuery("from Order");
        }
    }
}

class PanacheBelow extends PanacheOrders {
    void below() {
        getEntityManager().createQuery("from Order");
    }
}

class PanacheKeyed implements PanacheRepositoryBase<Order, Long> {
    void keyed() {
        getEntityManager().createQuery("from Order");
    }
}

interface PanacheListing extends PanacheRepository<Order> {
    default void listed() {
        getEntityManager().createQuery("from Order");
    }

    static void listedStatically() {
        getEntityManager().createQuery("from Order");
    }
}

class PanacheAudited extends Audited implements PanacheRepository<Order> {
    void audited() {
        getEntityManager().createQuery("from Order");
    }

    void auditedOnThis() {
        this.getEntityManager().createQuery("from Order");
    }
}

class PanacheOwn implements PanacheRepository<Order> {
    public Object getEntityManager() {
        return null;
    }

    void own() {
        getEntityManager().createQuery("from Order");
    }
}

class PanacheBelowOwn extends PanacheOwn {
    void belowOwn() {
        getEntityManager().createQuery("from Order");
    }
}

class PanacheNone {
    void none() {
        getEntityManager().createQuery("from Order");
    }
}

class PanacheElsewhere extends Audited {
    void elsewhere() {
        getEntityManager().createQuery("from Order");
    }
}

class PanacheRecord extends PanacheEntityBase {
    void record() {
        getEntityManager().createQuery("from Order");
    }
}
