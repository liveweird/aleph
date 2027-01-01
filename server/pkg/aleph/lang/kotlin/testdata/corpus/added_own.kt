package shop.added.own

import org.springframework.data.jpa.repository.JpaRepository
import shop.added.Stub
import shop.added.StubRepository

// The program's own of the name: Spring's is not imported.
fun <T> JpaRepository<T, Long>.findByIdOrNull(id: Long): T? = null

class Own(private val stubs: StubRepository) {
    fun own() = stubs.findByIdOrNull(1L)
}
