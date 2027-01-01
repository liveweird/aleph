package demo;

import jakarta.persistence.EntityManager;
import org.springframework.data.jpa.repository.Query;

// Constants of the file that a call or an annotation names, and what is no constant.
class Constants {
    static final String QUERY = "select plain";
    static final String BLOCK = """
        select *
        from block
        """;
    private static final String COLUMNS = "id, name";
    private final String own = "select own";
    static final java.lang.String SPELLED = "select spelled";
    static final String UNUSED = "CANARY-unused";
    static final String PART = "part";
    static final String SUM = "select " + PART + " from " + (COLUMNS);
    static final String TABLE = "orders";
    EntityManager em;

    void bare() {
        em.createQuery(QUERY);
        em.createQuery((QUERY));
        em.createNativeQuery(BLOCK);
        em.createQuery(SPELLED);
    }

    void joined() {
        em.createQuery("select " + COLUMNS + " from t");
        em.createQuery(SUM);
    }

    void qualified() {
        em.createQuery(this.own);
        em.createQuery(Constants.QUERY);
        em.createQuery(Sql.ALL);
        em.createQuery(Queries.FIND);
    }

    void declared() {
        String q = "select * from " + TABLE;
        em.createQuery(q);
    }

    static class Sql {
        static final String ALL = "select nested";
    }
}

interface Queries {
    String FIND = "select find";
    String VALUE = "select value";
    String TAIL = " where x";

    @Query(FIND)
    Object find();

    @Query(value = Queries.VALUE, nativeQuery = true)
    Object value();

    @Query("select head" + TAIL)
    Object tail();
}

class Chain {
    static final String FIFTH = "5";
    static final String FOURTH = "4 " + FIFTH;
    static final String THIRD = "3 " + FOURTH;
    static final String SECOND = "2 " + THIRD;
    static final String FIRST = "1 " + SECOND;

    void run(EntityManager em) {
        em.createQuery(FIRST);
    }
}

class Unfixed {
    static String changing = "CANARY-changing";
    final String late;
    static final Object object = "CANARY-object";
    static final String formatted = "CANARY %d".formatted(1);
    static final String made = String.format("CANARY %d", 1);
    static final String numbered = "CANARY" + 1;
    static final String[] array = {"CANARY-array"};
    static final String twice = "CANARY-first";
    static final String twice = "CANARY-second";
    static final String nothing = null;
    EntityManager em;

    Unfixed() {
        late = "CANARY-late";
    }

    void run() {
        em.createQuery(changing);
        em.createQuery(late);
        em.createQuery(object);
        em.createQuery(formatted);
        em.createQuery(made);
        em.createQuery(numbered);
        em.createQuery(array);
        em.createQuery(twice);
        em.createQuery(nothing);
        em.createQuery(elsewhere);
        em.createQuery(twice + " where y");
    }
}

class Shadowed {
    static final String HIDDEN = "CANARY-hidden";
    EntityManager em;

    void local() {
        String HIDDEN = "select local";
        em.createQuery(HIDDEN);
    }

    void parameter(String HIDDEN) {
        em.createQuery(HIDDEN);
        em.createQuery("select " + HIDDEN);
    }

    void lambda(java.util.List<String> list) {
        list.forEach(HIDDEN -> em.createQuery(HIDDEN));
    }

    void computed() {
        String HIDDEN = compute();
        em.createQuery(HIDDEN);
    }
}
