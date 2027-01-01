package shop.panache.named

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity
import io.quarkus.hibernate.orm.panache.kotlin.PanacheRepository
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "w_towers")
class Tower : PanacheEntity() {
    companion object : PanacheCompanion<Tower> {
        fun purge() = deleteAll()

        fun tall() = find("height > ?1", 5)
    }

    fun keep() = persist()
}

@Entity
@Table(name = "w_moats")
class Moat

class MoatRepository : PanacheRepository<Moat> {
    fun use() {
        findAll()
        deleteById(1L)
    }
}

class SiegeService(private val moats: MoatRepository) {
    fun run() {
        moats.listAll()
        Tower.count()
        Tower.findById(1L)
    }
}
