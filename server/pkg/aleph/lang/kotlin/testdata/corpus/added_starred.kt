package shop.added.starred

import org.springframework.data.repository.*
import shop.added.StubRepository

class Starred(private val stubs: StubRepository) {
    fun starred() = stubs.findByIdOrNull(1L)
}
