package shop.companions

import io.quarkus.hibernate.reactive.panache.kotlin.PanacheCompanionBase
import io.quarkus.hibernate.reactive.panache.kotlin.PanacheEntityBase
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "c_heroes")
class KHero : PanacheEntityBase {
    companion object : PanacheCompanionBase<KHero, Long> {
        fun strong() = find("level > ?1", 5)
    }
}

@Entity
@Table(name = "c_sidekicks")
class KSidekick : PanacheEntityBase {
    companion object : PanacheCompanionBase<KSidekick, Long> {
        fun findById(id: Long) = id
    }
}

class KCompanionService {
    fun add(hero: KHero) = KHero.persist(listOf(hero))

    fun wipe() = KHero.deleteAll()

    fun one() = KSidekick.findById(1L)

    fun all() = KSidekick.listAll()
}
