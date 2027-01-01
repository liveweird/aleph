package shop.panache.unknown

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity
import io.quarkus.hibernate.orm.panache.kotlin.PanacheRepository

// Nothing declares these names, and no type here is listed to have them.
class Held : PanacheEntity() {
    companion object : PanacheCompanion<Held> {
        fun bare() = helper()

        fun onThis() = this.missing()
    }
}

class HeldRepository : PanacheRepository<Held> {
    fun bare() = assist()
}

fun onName() = Held.absent()
