package shop.panache.reactive;

import io.quarkus.hibernate.reactive.panache.PanacheEntity;
import io.quarkus.hibernate.reactive.panache.PanacheRepository;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "r_heroes")
class ReactiveHero extends PanacheEntity {
}

class ReactiveHeroes implements PanacheRepository<ReactiveHero> {
}

class ReactiveService {
    void read(ReactiveHeroes heroes) {
        heroes.listAll();
        ReactiveHero.findById(1L);
    }

    void write(ReactiveHeroes heroes, ReactiveHero hero) {
        heroes.persist(hero);
        hero.delete();
    }
}
