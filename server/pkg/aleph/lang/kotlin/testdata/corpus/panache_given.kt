package shop.panache.given

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity
import io.quarkus.hibernate.orm.panache.kotlin.PanacheRepository
import shop.dsl.*

// Panache has no `list`, `find` or `update` that takes nothing, so the imported ones are what is called.
class Held : PanacheEntity() {
    companion object : PanacheCompanion<Held> {
        fun nothingGiven() {
            list()
            find()
            update()
        }

        fun given() {
            list("x")
            count()
            findAll()
        }
    }
}

class HeldRepository : PanacheRepository<Held> {
    // `entityManager` is a property, called only where its value can be invoked.
    fun property() = entityManager()
}

fun onName() {
    Held.list()
    Held.count()
}
