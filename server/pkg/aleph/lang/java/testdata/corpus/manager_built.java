package shop.queries;

import jakarta.persistence.Entity;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Table;
import lombok.Builder;

@Entity
@Table(name = "receipts")
@Builder
class Receipt {
    private Long id;
    private String note;
}

class Built {
    private EntityManager em;

    void built() {
        em.persist(Receipt.builder().note("CANARY-note").build());
    }
}
