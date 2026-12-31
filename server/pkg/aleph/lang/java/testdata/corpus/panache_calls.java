package shop.panache;

import java.util.List;

class HeroService {
    private final HeroRepository heroes;

    HeroService(HeroRepository heroes) {
        this.heroes = heroes;
    }

    void field(Hero hero) {
        heroes.persist(hero);
    }

    void onThis() {
        this.heroes.findById(1L);
    }

    void parameter(HeroRepository repository) {
        repository.deleteById(1L);
        repository.findByIds(List.of());
        repository.persistAndFlush(null);
        repository.flush();
        repository.notAMember();
    }

    void inLambda(List<Hero> all) {
        all.forEach(hero -> heroes.persist(hero));
    }

    void reference(List<Hero> all) {
        all.forEach(heroes::persist);
    }

    // What a member gives is followed no further.
    void chained() {
        heroes.listAll().size();
        heroes.streamAll().map(hero -> hero).count();
    }

    void own() {
        heroes.findByName("name");
        heroes.first();
    }

    void twice() {
        heroes.listAll();
        heroes.findAll();
    }
}

class OtherService {
    void declared(VillainRepository villains, FightRepository fights) {
        villains.persist(new Villain());
        villains.findById(1L);
        fights.listAll();
        fights.findAll();
    }

    void audit(AuditedNarrations narrations) {
        narrations.findAll();
    }

    void untold(
        FromAnyRepository any, BelowHeroRepository below, HeroListing listing, NoteRepository notes,
        StrayRepository strays
    ) {
        any.findAll();
        below.findAll();
        listing.findAll();
        notes.findAll();
        strays.findAll();
    }

    void named(NamedHeroes named) {
        named.findById(1L);
        named.listAll();
    }

    void noTable(DogRepository dogs) {
        dogs.findAll();
    }
}
