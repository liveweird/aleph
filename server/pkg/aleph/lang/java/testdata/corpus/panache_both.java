package shop.panache.both;

import io.quarkus.hibernate.orm.panache.*;
import io.quarkus.hibernate.reactive.panache.*;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "b_arches")
class Arch {
}

// Both packages declare the name, so the compiler would refuse it.
class ArchRepository implements PanacheRepository<Arch> {
    void use() {
        findAll();
    }
}

class ArchService {
    ArchRepository arches;

    void run() {
        arches.listAll();
    }
}
