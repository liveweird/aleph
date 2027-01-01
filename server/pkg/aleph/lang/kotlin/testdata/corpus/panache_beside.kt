package shop.panache.beside

import com.acme.web.*
import io.quarkus.hibernate.orm.panache.kotlin.*
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "n_wells")
class Well : PanacheEntity() {
    companion object : PanacheCompanion<Well> {
        fun purge() = deleteAll()
    }
}

class WellRepository : PanacheRepository<Well> {
    fun use() = findAll()
}

class WellService(private val wells: WellRepository) {
    fun run() {
        wells.listAll()
        Well.count()
    }
}
