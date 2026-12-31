package shop.panache

import io.quarkus.hibernate.reactive.panache.kotlin.PanacheRepository
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "k_sagas")
class KSaga

class KSagaRepository : PanacheRepository<KSaga>

class KSagaService(private val sagas: KSagaRepository) {
    // A first argument that is passed by name is not read.
    fun byName() = sagas.find(query = "from Epic")

    fun byPlace() = sagas.list("from Epic")
}
