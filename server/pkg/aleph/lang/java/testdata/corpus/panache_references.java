package shop.panache;

import jakarta.persistence.EntityManager;
import java.util.List;
import io.quarkus.hibernate.orm.panache.PanacheRepository;

class HeroReferences {
    private final HeroRepository heroRepository;
    private HeroRepository heroes;
    private EntityManager entityManager;

    void field(List<Hero> all) {
        all.forEach(heroes::persist);
    }

    void onThis() {
        supply(this.heroRepository::count);
    }

    // What is handed to a member that takes a text is not known here.
    void texted(HeroRepository repository) {
        run(repository::find);
        run(repository::list);
        run(repository::stream);
        run(repository::delete);
        run(repository::update);
    }

    // These are as sure as a call is.
    void sure(List<Long> ids, HeroRepository repository) {
        run(repository::deleteAll);
        run(repository::findAll);
        ids.forEach(repository::findById);
        ids.forEach(repository::deleteById);
        run(repository::flush);
    }

    // Declared by the repository, or by a type of the program above it.
    void declared(VillainRepository villains, FightRepository fights, NamedHeroes named) {
        run(villains::persist);
        run(fights::listAll);
        run(named::findById);
        run(named::streamAll);
    }

    void audit(AuditedNarrations narrations) {
        run(narrations::findAll);
    }

    void untold(
        FromAnyRepository any, BelowHeroRepository below, HeroListing listing, NoteRepository notes,
        StrayRepository strays
    ) {
        run(any::findAll);
        run(below::findAll);
        run(listing::findAll);
        run(notes::findAll);
        run(strays::findAll);
        run(entityManager::persist);
    }

    void noTable(DogRepository dogs) {
        run(dogs::findAll);
    }
}

class BattleReferences {
    void wipe() {
        run(Battle::deleteAll);
    }

    void read(List<Long> ids) {
        ids.forEach(Arena::findById);
    }

    // `persist` by the name of an entity takes any object.
    void handedOn(List<Object> all) {
        all.forEach(Arena::persist);
    }

    void onValue(Battle battle) {
        run(battle::persist);
        run(battle::delete);
    }

    void countedBy() {
        supply(Battle::count);
    }

    void declared() {
        run(Battle::findByIdOptional);
    }

    void untold() {
        run(Duel::deleteAll);
        run(Rumour::deleteAll);
        run(Scroll::deleteAll);
        run(Battle::new);
        supply(Battle.class);
    }
}

// What is above is meant by a call and by a reference alike, inside the repository as from outside.
class AboveHeroes implements PanacheRepository<Hero> {
    void own(List<Hero> all) {
        all.forEach(this::persist);
    }

    void called(Hero hero) {
        PanacheRepository.super.persist(hero);
    }

    void referred(List<Hero> all) {
        all.forEach(PanacheRepository.super::persist);
    }
}
