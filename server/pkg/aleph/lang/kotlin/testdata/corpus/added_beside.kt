package shop.added.beside

import org.springframework.data.repository.findByIdOrNull
import shop.added.StubRepository

// A member extension of the class around comes before an import.
class Beside(private val stubs: StubRepository) {
    fun StubRepository.findByIdOrNull(id: Long): String = "none"

    fun beside() = stubs.findByIdOrNull(1L)
}
