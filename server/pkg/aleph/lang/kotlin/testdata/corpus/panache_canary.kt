package marked.panache

import io.quarkus.hibernate.orm.panache.PanacheRepository
import jakarta.persistence.Entity
import jakarta.persistence.Table

@Entity
@Table(name = "panache_keys")
class PanacheKey

private const val KEPT = "token = 'CANARY-kotlin-constant-fragment'"
private var changing = "select p from CANARY_kotlin_panache_not_final p"
private const val UNNAMED = "select p from CANARY_kotlin_panache_never_named p"
// Read where the file of the reads names it, which is another file.
const val PANACHE_FAR = "select * from CANARY_kotlin_panache_far"

class PanacheKeys : PanacheRepository<PanacheKey> {
    fun kept(service: PanacheKeys) {
        service.find(KEPT)
    }

    fun followed(service: PanacheKeys) {
        service.find(changing)
        service.list(marked.READS_FAR)
    }

    fun marked(service: PanacheKeys, name: String) {
        service.find("token = 'CANARY-kotlin-fragment'")
        service.list("""
            from PanacheKey where token = 'CANARY-kotlin-raw'
        """.trimIndent())
        service.delete("name = '$name' and token = 'CANARY-kotlin-template'")
        service.delete("from " + name + " where token = 'CANARY-kotlin-built-delete'")
        service.update("from PanacheKey set token = 'CANARY-kotlin-update-from'")
    }

    fun typed(kotlin: PanacheKotlinKeys, reactive: PanacheReactiveKeys) {
        kotlin.count("token = 'CANARY-kotlin-type'")
        reactive.update("token = 'CANARY-kotlin-reactive'")
    }

    // Nothing given to these on what is no Panache is a query; the bare `list` is the repository's own.
    fun other(cache: org.example.Cache) {
        cache.find("from PanacheKey where token = 'CANARY-kotlin-cache-find'")
        cache.list("from PanacheKey where token = 'CANARY-kotlin-cache-list'")
        cache.stream("CANARY-kotlin-cache-stream")
        cache.count("CANARY-kotlin-cache-count")
        cache.delete("from PanacheKey where token = 'CANARY-kotlin-cache-delete'")
        cache.update("update PanacheKey set token = 'CANARY-kotlin-cache-update'")
        list("from PanacheKey where token = 'CANARY-kotlin-bare'")
    }
}

class PanacheKotlinKeys : io.quarkus.hibernate.orm.panache.kotlin.PanacheRepository<PanacheKey>

class PanacheReactiveKeys : io.quarkus.hibernate.reactive.panache.kotlin.PanacheRepository<PanacheKey>
