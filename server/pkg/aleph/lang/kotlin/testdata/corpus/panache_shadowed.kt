package shop.panache.shadowed

import io.quarkus.hibernate.orm.panache.kotlin.*
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "s_keeps")
class Keep : PanacheEntity() {
    companion object : PanacheCompanion<Keep> {
        fun purge() = deleteAll()
    }
}

class KeepRepository : PanacheRepository<Keep> {
    fun use() = findAll()
}

class KeepService(private val keeps: KeepRepository) {
    fun run() {
        keeps.listAll()
        Keep.count()
    }
}
