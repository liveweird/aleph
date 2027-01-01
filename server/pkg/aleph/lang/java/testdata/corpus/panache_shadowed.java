package shop.panache.shadowed;

import io.quarkus.hibernate.orm.panache.*;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

// `PanacheRepository` is the one that the package declares.
@Entity
@Table(name = "s_sills")
class Sill {
}

class SillRepository implements PanacheRepository<Sill> {
    void use() {
        findAll();
    }
}
