package shop.added.unsure

import org.example.Other
import org.springframework.data.repository.findByIdOrNull
import shop.added.StubRepository

// In each the type of what receives the call is not sure: after a cast or a test the value may be of a
// narrower type, and what is assigned again or computed is only guessed.
fun narrowed(stubs: StubRepository) {
    stubs as Other
    stubs.findByIdOrNull(1L)
}

fun tested(stubs: StubRepository) {
    if (stubs !is Other) return
    stubs.findByIdOrNull(2L)
}

fun guessed(stubs: StubRepository) {
    with(stubs - 1) {
        this.findByIdOrNull(3L)
    }
}

operator fun StubRepository.minus(other: Int): StubRepository = this

class Job(private val stubs: StubRepository) {
    fun assigned() {
        var held = stubs
        held = provided()
        held.findByIdOrNull(4L)
    }
}
