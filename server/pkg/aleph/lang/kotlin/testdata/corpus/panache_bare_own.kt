package shop.panache.bare.own

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity
import jakarta.persistence.Entity
import jakarta.persistence.Table

fun findAll() = 0

@Entity
@Table(name = "z_drums")
class Drum : PanacheEntity() {
    companion object : PanacheCompanion<Drum> {
        fun shadowed() = findAll()

        fun others() = listAll()
    }
}

@Entity
@Table(name = "z_horns")
class Horn : PanacheEntity() {
    companion object : PanacheCompanion<Horn> {
        fun extended() = streamAll()

        fun onThis() = this.streamAll()
    }

    // The entity has a property of the name, which comes before the program's.
    fun read() = id

    fun readOnThis() = this.id
}

fun onName() = Horn.streamAll()

fun Horn.Companion.streamAll() = 1

val Horn.id: Int get() = 0
