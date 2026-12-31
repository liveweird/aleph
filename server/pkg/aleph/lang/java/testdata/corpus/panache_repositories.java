package shop.panache;

import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import io.quarkus.mongodb.panache.PanacheMongoRepository;
import java.util.List;
import org.example.Audited;

class HeroRepository implements PanacheRepository<Hero> {
    Runnable later = () -> streamAll();

    // With nothing before it, on `this.`, and in a function written in place.
    Hero first() {
        return findById(1L);
    }

    void clear() {
        this.deleteAll();
    }

    void each(List<Hero> all) {
        all.forEach(hero -> persist(hero));
    }

    void quiet() {
        flush();
        isPersistent(null);
        getEntityManager();
        getSession();
        notAMember();
    }

    // Its own method: the name says nothing, and what its body calls does.
    Hero findByName(String name) {
        return findByIdOptional(2L).orElse(null);
    }
}

class VillainRepository implements PanacheRepositoryBase<Villain, Long> {
    // It takes another thing than the member of the same name: no call of `persist` is told.
    void persist(String name) {
    }

    void both() {
        persist("name");
        persist(new Villain());
        findAll();
    }
}

abstract class FightRepository implements PanacheRepository<Fight> {
    // A declared method has no row by its name, and no call of it has one.
    public abstract List<Fight> listAll();

    void use() {
        listAll();
        deleteById(1L);
    }
}

// What an unknown class adds may do something else.
class AuditedNarrations extends Audited implements PanacheRepository<Narration> {
}

// None of the next four is a repository that is told.
abstract class AnyRepository<T> implements PanacheRepository<T> {
}

class FromAnyRepository extends AnyRepository<Hero> {
}

class BelowHeroRepository extends HeroRepository {
}

interface HeroListing extends PanacheRepository<Hero> {
}

// What a type of the program above declares may be what a call of the name runs.
interface Named {
    default Hero findById(Long id) {
        return null;
    }
}

class NamedHeroes implements Named, PanacheRepository<Hero> {
}

// `Note` is not mapped, and a document of Mongo has no table.
class NoteRepository implements PanacheRepository<Note> {
}

class StrayRepository implements PanacheMongoRepository<Hero> {
}

// Mapped, with no table of its own.
class DogRepository implements PanacheRepository<Dog> {
}
