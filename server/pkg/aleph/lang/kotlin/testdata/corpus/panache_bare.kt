package shop.panache.bare

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanionBase
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntityBase
import io.quarkus.hibernate.orm.panache.kotlin.PanacheRepository
import jakarta.persistence.Entity
import jakarta.persistence.Table

private const val TALL = "height > ?1"

@Entity
@Table(name = "z_heroes")
class Hero : PanacheEntity() {
    companion object : PanacheCompanion<Hero> {
        fun byName(name: String) = find("name", name)

        fun tall() = list(TALL, 1)

        fun villains() = list("from Villain")

        fun counted() = count()

        fun one() = findById(1L)

        fun gone() = deleteById(2L)

        fun purge() = deleteAll()

        fun rename() = update("name = ?1", "x")

        // The entity has these too, so which is meant is not claimed.
        fun save(hero: Hero) = persist(listOf(hero))

        fun drop() = delete("name", "x")

        class Helper {
            fun helped() = listAll()
        }
    }

    // Kotlin reaches the companion from here too, but two values may have the name.
    fun ofInstance() = find("name", "x")
}

@Entity
@Table(name = "z_villains")
class Villain : PanacheEntity() {
    companion object : PanacheCompanion<Villain> {
        fun find(name: String) = name

        fun own() = find("x")

        fun others() = listAll()
    }
}

@Entity
@Table(name = "z_coins")
class Coin : Stored() {
    companion object : PanacheCompanion<Coin> {
        fun spend() = deleteAll()
    }
}

abstract class Stored : PanacheEntity()

@Entity
@Table(name = "z_pearls")
class Pearl : PanacheEntityBase {
    companion object : PanacheCompanionBase<Pearl, String> {
        fun white() = find("colour", "white")
    }
}

// What is above it is not all listed, so it may bring the name in.
@Entity
@Table(name = "z_tags")
class Tag : PanacheEntity(), Comparable<Tag> {
    companion object : PanacheCompanion<Tag> {
        fun unsure() = findAll()
    }
}

// Both companions may have the name.
@Entity
@Table(name = "z_crates")
class Crate : PanacheEntity() {
    companion object : PanacheCompanion<Crate>

    @Entity
    @Table(name = "z_lids")
    class Lid : PanacheEntity() {
        companion object : PanacheCompanion<Lid> {
            fun deeper() = findAll()
        }
    }
}

// What is static of the repository around may include the name.
class HeroRepository : PanacheRepository<Hero> {
    @Entity
    @Table(name = "z_notes")
    class Note : PanacheEntity() {
        companion object : PanacheCompanion<Note> {
            fun within() = findAll()
        }
    }
}
