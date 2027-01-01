package shop.panache

import io.quarkus.hibernate.orm.panache.PanacheRepository
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "k_heroes")
class KHero

class KHeroRepository : PanacheRepository<KHero> {
    fun clear() {
        this.deleteAll()
    }

    // With nothing before it, the call is still the repository's own.
    fun bare() {
        deleteById(1L)
    }
}

object KArchive : PanacheRepository<KHero>

class KHeroService(private val heroes: KHeroRepository) {
    val all = heroes.listAll()

    fun add(hero: KHero) {
        heroes.persist(hero)
    }

    fun parameter(repository: KHeroRepository) {
        repository.findByIdOptional(1L)
    }

    fun archived() {
        KArchive.streamAll()
    }

    fun ofJava(villains: VillainRepository) {
        villains.findAll()
    }
}
