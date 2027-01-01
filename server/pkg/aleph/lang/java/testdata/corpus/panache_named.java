package shop.panache.named;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "w_towers")
class Tower extends PanacheEntity {
    static void purge() {
        deleteAll();
    }

    void keep() {
        persist();
    }
}

@Entity
@Table(name = "w_moats")
class Moat {
}

class MoatRepository implements PanacheRepository<Moat> {
    void use() {
        findAll();
        deleteById(1L);
    }
}

class SiegeService {
    MoatRepository moats;

    void run() {
        moats.listAll();
        Tower.count();
        Tower.findById(1L);
    }
}
