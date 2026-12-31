package marked.panache

import io.quarkus.hibernate.orm.panache.PanacheRepository
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "panache_keys")
class PanacheKey

class PanacheKeys : PanacheRepository<PanacheKey> {
    fun marked(service: PanacheKeys, name: String) {
        service.find("token = 'CANARY-kotlin-fragment'")
        service.list("""
            from PanacheKey where token = 'CANARY-kotlin-raw'
        """.trimIndent())
        service.delete("name = '$name' and token = 'CANARY-kotlin-template'")
    }
}
