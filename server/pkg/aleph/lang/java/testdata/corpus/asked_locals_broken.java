package demo;

import jakarta.persistence.EntityManager;

// What the parser cannot take may be a part of a text or an assignment: in such a file no local is read.
class Broken {
    void juxtaposed(EntityManager em) {
        String q = "select a " "where x";
        em.createQuery(q);
    }

    void assigned(EntityManager em) {
        String q = "select assigned";
        q = "b" x;
        em.createQuery(q);
    }

    void whole(EntityManager em) {
        String q = "select whole";
        em.createQuery(q);
        em.createQuery("select direct");
    }
}
