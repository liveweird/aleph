package demo;

import jakarta.persistence.EntityManager;

class Broken {
    static final String QUERY = "select broken";
    EntityManager em;

    void run() {
        em.createQuery(QUERY);
    }

    void other( {
    }
}
