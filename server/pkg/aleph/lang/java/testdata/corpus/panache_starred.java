package shop.panache.starred;

import io.quarkus.hibernate.orm.panache.*;
import jakarta.persistence.Entity;

@Entity
class Star {
}

// Which type the name means is not told under an import of all, so this is no repository.
class StarRepository implements PanacheRepository<Star> {
    void use() {
        findAll();
    }
}
