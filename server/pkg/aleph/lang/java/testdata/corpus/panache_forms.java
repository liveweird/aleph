package shop.panache;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.stream.Stream;
import org.example.Handler;

@Entity
@Table(name = "sagas")
class Saga {
}

@Entity
@Table(name = "epics")
class Epic extends PanacheEntity {
    static void many(Epic a, Epic b) {
        Epic.persist(a, b);
    }
}

@Entity
@Table(name = "legends")
class Legend extends PanacheEntity {
    // `super.persist()` says nothing: the name is the entity's own.
    @Override
    public void persist() {
        super.persist();
    }
}

class SagaRepository implements PanacheRepository<Saga> {
    class Inner {
        void innerBare() {
            find("x");
        }
    }

    void outside() {
        // What the class outside adds may be what is called.
        new Handler() {
            void anonymousBare() {
                find("x");
            }
        };
    }

    void two(Saga a, Saga b) {
        persist(a, b);
    }

    void streamed(Stream<Saga> all) {
        persist(all);
    }
}

// Its override says nothing by the name, and the call inside it leaves no row.
class SagaOverride implements PanacheRepository<Saga> {
    @Override
    public void persist(Saga saga) {
        PanacheRepository.super.persist(saga);
    }
}

// Below a repository there is none, but a call on the repository's own type keeps its row.
class SagaBelow extends SagaRepository {
    @Override
    public void deleteAll() {
    }
}

class SagaService {
    void byWritten(SagaRepository sagas) {
        sagas.deleteAll();
    }

    void byBelow(SagaBelow below) {
        below.deleteAll();
    }
}
