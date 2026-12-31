package shop.panache

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity
import io.quarkus.hibernate.orm.panache.kotlin.PanacheRepository
import io.quarkus.hibernate.orm.panache.kotlin.PanacheRepositoryBase
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "k_villains")
class KVillain : PanacheEntity() {
    // The static members of Kotlin's entity are its companion's, of which no call is told.
    companion object : PanacheCompanion<KVillain> {
        fun won() = this.list("won", true)
    }

    fun drop() {
        this.delete()
    }
}

class KVillainRepository : PanacheRepositoryBase<KVillain, Long>

class KVillainArchive : PanacheRepository<KVillain>

class KVillainService(private val villains: KVillainRepository) {
    fun save(villain: KVillain) {
        villain.persist()
    }

    fun all() = villains.listAll()

    fun archived(archive: KVillainArchive) {
        archive.deleteAll()
    }

    fun ofCompanion() = KVillain.findById(1L)
}
