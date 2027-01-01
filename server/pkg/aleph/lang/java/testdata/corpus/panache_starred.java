package shop.panache.starred;

import io.quarkus.hibernate.orm.panache.*;
import jakarta.persistence.Entity;

@Entity
class Star {
}

// The types of the package are listed, so an import of all of it names them too.
class StarRepository implements PanacheRepository<Star> {
    void use() {
        findAll();
    }
}
