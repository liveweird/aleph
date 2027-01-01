package shop.queries.use;

import static shop.queries.other.Elsewhere.Q;
import static shop.queries.other.Elsewhere.QUERY;
import static shop.queries.other.Elsewhere.REMOTE;

import com.lib.Unseen;
import jakarta.persistence.EntityManager;
import java.sql.Connection;
import java.sql.SQLException;
import org.springframework.data.jpa.repository.Query;
import org.springframework.jdbc.core.JdbcTemplate;
import shop.queries.other.Elsewhere;

class ConstantQueries {
    private static final String CELLS = """
        select * from orders where note = 'CANARY-in-constant'
        """;
    private static final String IN_BOX = "join order_lines l on l.order_id = orders.id\n";
    private static final String BOXED = CELLS + IN_BOX + "limit 1";
    private static final String STAGING = "staging_orders";
    private static final String UPSERT = "insert into stock (id) values (?)";
    private static final String SQL = "select * from animals";
    private static final String QUERY = "select * from animals";
    private static final String TABLE = "stock";
    EntityManager em;
    JdbcTemplate template;

    void block() {
        em.createNativeQuery(CELLS);
    }

    void boxed() {
        em.createNativeQuery(BOXED, Object.class);
    }

    void truncate() {
        em.createNativeQuery("truncate table " + STAGING);
    }

    void prepare(Connection connection) throws SQLException {
        connection.prepareStatement(UPSERT);
    }

    void template() {
        template.query(SQL, null);
    }

    void own() {
        em.createNativeQuery(QUERY);
    }

    void local() {
        String q = "select * from " + TABLE;
        em.createNativeQuery(q);
    }
}

class Base {
    static final String INHERITED = "select * from order_lines";
}

class Child extends Base {
    void inherited(EntityManager em) {
        em.createNativeQuery(INHERITED);
    }
}

interface Texts {
    String FIND = "select o from Order o";
}

interface ConstantRepository {
    @Query(Texts.FIND)
    Object find();
}

class Remote {
    void imported(EntityManager em) {
        em.createNativeQuery(REMOTE);
    }

    void qualified(EntityManager em) {
        em.createNativeQuery(Elsewhere.REMOTE);
    }
}

class Heir extends Elsewhere {
    void fromAbove(EntityManager em) {
        em.createNativeQuery(REMOTE);
    }
}

// The name stands for a constant of another file, whatever a class beside it holds.
class Trap {
    static final String Q = "select * from wrong";
}

class Taken {
    void trapped(EntityManager em) {
        em.createNativeQuery(Q);
    }
}

// A member that is taken over comes before one of a class around.
class Around {
    static final String Q = "select * from wrong";

    static class Nested extends Elsewhere {
        void nested(EntityManager em) {
            em.createNativeQuery(Q);
        }
    }

    static class Unknown extends Unseen {
        void unseen(EntityManager em) {
            em.createNativeQuery(Q);
        }
    }

    void anonymous(EntityManager em) {
        new Elsewhere() {
            void inAnonymous() {
                em.createNativeQuery(Q);
            }
        };
    }
}
