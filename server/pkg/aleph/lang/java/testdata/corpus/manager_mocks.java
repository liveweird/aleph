package shop.queries;

import jakarta.persistence.EntityManager;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class Mocks {
    private EntityManager em;

    void matched() {
        when(em.getReference(eq(Order.class), any())).thenReturn(null);
        verify(em).persist(any());
        em.persist(any(Order.class));
        em.persist(any());
    }

    void stubbed() {
        when(em.find(Order.class, 1L)).thenReturn(null);
    }
}
