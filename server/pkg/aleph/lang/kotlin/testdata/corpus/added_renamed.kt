package shop.added.renamed

import org.springframework.data.repository.findByIdOrNull as orNull
import shop.added.StubRepository

class Renamed(private val stubs: StubRepository) {
    fun renamed() = stubs.orNull(1L)
}
