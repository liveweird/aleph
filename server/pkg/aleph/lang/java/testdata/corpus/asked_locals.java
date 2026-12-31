package demo;

import jakarta.persistence.EntityManager;

// A text that a method first puts in a local is read where the local is passed. The text a row of the test
// shows is the one of the local that the name means there.
class Locals {
    static final String CONSTANT = "select constant";
    String q = "select field";
    EntityManager em;

    void literal() {
        String q = "select literal";
        em.createQuery(q);
    }

    void block() {
        String q = """
            select *
            from block
            """;
        em.createNativeQuery(q, Object.class);
    }

    void joined(String table) {
        String q = "select " + ("three " + "parts"), other = "select other";
        em.createQuery(q);
        em.createQuery(((other)));
        em.createQuery(q).createQuery(other);
    }

    void inferred() {
        var q = "select inferred";
        final String r = "select final";
        final var s = "select final inferred";
        em.createQuery(q);
        em.createQuery(r);
        em.createQuery(s);
    }

    void notALocal(String parameter) {
        em.createQuery(q);
        em.createQuery(CONSTANT);
        em.createQuery(parameter);
        em.createQuery(this.q);
        em.createQuery(Locals.CONSTANT);
    }

    void notAText(String table) {
        String computed = String.format("select %s", table);
        String named = "select " + table;
        String chained = named;
        String nothing = null;
        em.createQuery(computed);
        em.createQuery(named);
        em.createQuery(chained);
        em.createQuery(nothing);
    }

    void notAlone() {
        String q = "select alone";
        em.createQuery((String) q);
        em.createQuery(q + " where x");
        em.createQuery(q.strip());
    }

    void assignedBefore(String table) {
        String q = "select before";
        q = table;
        em.createQuery(q);
    }

    void assignedAfter(boolean more) {
        String q = "select after";
        while (more) {
            em.createQuery(q);
            q = "select again";
        }
    }

    void added(boolean more) {
        String q = "select added";
        if (more) q += " limit 1";
        em.createQuery(q);
    }

    void assignedWithin(Runnable r) {
        String q = "select within lambda";
        String s = "select within class";
        em.createQuery(q);
        em.createQuery(s);
        run(() -> { q = "x"; });
        new Object() { void set() { s = "y"; } };
    }

    void assignedElsewhere() {
        String q = "select elsewhere";
        this.q = "x";
        new Object() { String q; void set() { q = "y"; } };
        em.createQuery(q);
    }

    void assignedOnce() {
        String q;
        q = "select once";
        em.createQuery(q);
    }

    void declaredAfter() {
        em.createQuery(q);
        String q = "select later";
        em.createQuery(q);
    }

    void siblings(String table) {
        {
            String q = "select first";
            em.createQuery(q);
        }
        em.createQuery(q);
        {
            String q = "select second";
            em.createQuery(q);
        }
        {
            String q = table;
            em.createQuery(q);
        }
        {
            String q = "select assigned";
            q = table;
            em.createQuery(q);
        }
        {
            String q = "select untouched";
            em.createQuery(q);
        }
    }

    void inner(boolean more, java.util.List<String> list) {
        String q = "select outer";
        if (more) {
            em.createQuery(q);
        }
        for (String other : list) em.createQuery(q);
        synchronized (this) { em.createQuery(q); }
        list.forEach(x -> em.createQuery(q));
        list.forEach(x -> {
            em.createNativeQuery(q);
        });
        new Object() {
            void anonymous() { em.createQuery(q); }
        };
        class Inside {
            void local() { em.createQuery(q); }
        }
    }

    void hiddenByMember() {
        String q = "select hidden";
        new Object() {
            String q = "select member";
            void anonymousField() { em.createQuery(q); }
        };
        new Object() {
            void anonymousParameter(String q) { em.createQuery(q); }
        };
        new Object() {
            void anonymousLocal(String table) {
                String q = table;
                em.createQuery(q);
            }
        };
        new Object() {
            void anonymousOwnText() {
                String q = "select inside";
                em.createQuery(q);
            }
        };
        class Inside {
            String q;
            void localField() { em.createQuery(q); }
        }
        record Held(String other) {
            void inRecord() { em.createQuery(q); }
        }
        em.createQuery(q);
    }

    // A class written here may inherit a field of the name: only its own locals are read in it.
    void aroundClasses() {
        String q = "select around";
        new Runnable() {
            public void run() { em.createQuery(q); }
        };
        new Runnable() {
            public void run() {
                String own = "select within";
                Runnable later = () -> em.createQuery(own);
                em.createQuery(q);
            }
        };
        new Base(em.createQuery(q)) {};
        em.createQuery(q);
    }

    // The local of the block is gone where the name is bound again.
    void boundAgain(java.util.List<String> list, Object o) {
        { String q = "select gone"; }
        for (String q : list) em.createQuery(q);
        { String q = "select gone"; }
        list.forEach(q -> em.createQuery(q));
        { String q = "select gone"; }
        if (o instanceof String q) em.createQuery(q);
        { String q = "select gone"; }
        if (!(o instanceof String q)) return;
        em.createQuery(q);
    }

    void caught() {
        { String q = "select gone"; }
        try {
            String q = "select tried";
            em.createQuery(q);
        } catch (Exception q) {
            em.createQuery(q);
        }
        em.createQuery(q);
    }

    void looped() {
        for (String q = "select looped"; q != null; ) em.createQuery(q);
        for (String q = "select stepped"; q != null; q = next()) em.createQuery(q);
    }

    void switched(int n) {
        switch (n) {
            case 1:
                String q = "select case";
                em.createQuery(q);
                break;
            default:
                q = "other";
                em.createQuery(q);
        }
        switch (n) {
            case 1 -> {
                String r = "select arrow";
                em.createQuery(r);
            }
            default -> em.createQuery(q);
        }
        switch (n) {
            case 1:
                String s = "select group";
                em.createQuery(s);
            default:
                break;
        }
    }
}
