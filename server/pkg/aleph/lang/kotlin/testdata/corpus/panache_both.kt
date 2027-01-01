package shop.panache.both

import io.quarkus.hibernate.orm.panache.*
import io.quarkus.hibernate.orm.panache.kotlin.*
import jakarta.persistence.Entity
import jakarta.persistence.Table

// Each name is declared by both packages, so the compiler would refuse it.
@Entity
@Table(name = "b_gates")
class Gate : PanacheEntity() {
    companion object : PanacheCompanion<Gate> {
        fun purge() = deleteAll()

        fun tall() = find("height > ?1", 5)
    }
}

class GateRepository : PanacheRepository<Gate> {
    fun use() = findAll()
}

class GateService(private val gates: GateRepository) {
    fun run() {
        gates.listAll()
        Gate.count()
    }
}
