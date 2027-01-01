package shop.panache.beside;

import com.acme.web.*;
import io.quarkus.hibernate.orm.panache.*;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "n_springs")
class Spring {
}

class SpringRepository implements PanacheRepository<Spring> {
    void use() {
        findAll();
    }
}
