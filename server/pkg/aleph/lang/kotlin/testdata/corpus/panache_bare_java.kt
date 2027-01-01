package shop.panache.bare.mixed

import io.quarkus.hibernate.orm.panache.PanacheEntity
import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import jakarta.persistence.Entity
import jakarta.persistence.Table

// The Java type has `find` and the rest as statics, which come in here too.
@Entity
@Table(name = "z_relics")
class Relic : PanacheEntity() {
    companion object : PanacheCompanion<Relic> {
        fun byName() = find("name", "x")

        fun all() = listAll()
    }
}
