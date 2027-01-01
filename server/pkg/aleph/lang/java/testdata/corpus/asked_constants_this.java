package demo;

import jakarta.persistence.EntityManager;

// A name that goes through `this` or `super` is no name of a constant expression (JLS 15.29): what is put
// together with one is not followed. A call is given what such a name reads.
class ThisNamed {
    static final String BODY = "select body";
    final String HEAD = this.BODY + " head";
    final String BELOW = "select " + super.BODY;
    final String OUTER = ThisNamed.this.BODY;
    EntityManager em;

    void inside() {
        em.createQuery(HEAD);
        em.createQuery(BELOW);
        em.createQuery(OUTER);
    }

    void called() {
        em.createQuery(this.BODY);
        em.createQuery("select " + this.BODY);
    }
}
