package shop.panache;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import io.quarkus.mongodb.panache.PanacheMongoEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.List;
import org.example.Audited;

// Each of these is its own repository.
@Entity
@Table(name = "battles")
class Battle extends PanacheEntity {
    // Inside the entity: bare calls, and one on `this.`.
    static List<Battle> won() {
        return list("won", true);
    }

    void keep() {
        persist();
    }

    void drop() {
        this.delete();
    }

    // Its own method: no call of the name is told.
    static Battle findByIdOptional(String code) {
        return null;
    }
}

@Entity
@Table(name = "arenas")
class Arena extends PanacheEntityBase implements Serializable {
    @Id
    Long id;
}

// What an unknown interface adds may do something else.
@Entity
@Table(name = "crowds")
class Crowd extends PanacheEntity implements Audited {
}

// None of the next three is a mapped entity with a table that is told.
class Rumour extends PanacheEntity {
}

class Scroll extends PanacheMongoEntity {
}

@Entity
class Duel extends Battle {
}

class BattleService {
    void byId(Long id) {
        Arena.findById(id);
    }

    void byFragment() {
        Battle.find("name", "a");
    }

    void onInstance(Battle battle) {
        battle.persist();
        battle.delete();
        battle.isPersistent();
        battle.flush();
    }

    void counted() {
        Battle.count();
    }

    void purge() {
        Battle.delete("name = ?1", "a");
    }

    void statement() {
        Battle.update("update Arena set name = ?1", "a");
    }

    void removed(Long id) {
        Battle.deleteById(id);
    }

    // What is handed may be another entity.
    void handed(List<Arena> arenas) {
        Arena.persist(arenas);
    }

    void declared() {
        Battle.findByIdOptional("code");
    }

    void audited() {
        Crowd.listAll();
    }

    void untold() {
        Duel.count();
        Rumour.count();
        Scroll.count();
    }
}
