package shop.added

import jakarta.persistence.Entity
import jakarta.persistence.Table
import org.example.Audited
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.repository.findByIdOrNull
import org.springframework.data.repository.kotlin.CoroutineCrudRepository

@Entity
@Table(name = "k_stubs")
class Stub

interface StubRepository : JpaRepository<Stub, Long> {
    // With nothing before the call, what receives it is not told.
    fun first() = findByIdOrNull(1L)

    fun second() = this.findByIdOrNull(2L)
}

class StubService(private val stubs: StubRepository) {
    val eager = stubs.findByIdOrNull(1L)

    fun byProperty() = stubs.findByIdOrNull(1L)

    fun onThis() = this.stubs.findByIdOrNull(1L)

    fun safe(other: StubRepository?) = other?.findByIdOrNull(1L)

    fun written() {
        val held: StubRepository = stubs
        held.findByIdOrNull(1L)
    }

    fun inferred() {
        val held = stubs
        held.findByIdOrNull(1L)
    }

    fun inLambda() = run { stubs.findByIdOrNull(1L) }

    fun both() {
        stubs.findById(1L)
        stubs.findByIdOrNull(2L)
    }

    fun cast(any: Any) {
        if (any is StubRepository) any.findByIdOrNull(1L)
    }

    // What follows is not told.
    fun withIt() = with(stubs) { findByIdOrNull(1L) }

    fun reference() = listOf(1L).map(stubs::findByIdOrNull)

    fun unknown() = provided().findByIdOrNull(1L)

    fun notOne(other: Stub) = other.findByIdOrNull(1L)
}

@Entity
@Table(name = "k_owns")
class Own

// A member comes before an extension.
interface OwnRepository : JpaRepository<Own, Long> {
    fun findByIdOrNull(id: Long): Own?
}

@Entity
@Table(name = "k_belows")
class Below

interface FindingRepository<T> : JpaRepository<T, Long> {
    fun findByIdOrNull(id: Long): T?
}

interface BelowRepository : FindingRepository<Below>

class OwnService(private val owns: OwnRepository, private val belows: BelowRepository) {
    fun own() = owns.findByIdOrNull(1L)

    fun below() = belows.findByIdOrNull(1L)
}

@Entity
@Table(name = "k_audits")
class Audit

// What an unknown type adds may be what is called.
interface AuditRepository : JpaRepository<Audit, Long>, Audited

// The extension is not one of this one.
interface SuspendedRepository : CoroutineCrudRepository<Stub, Long>

class OtherService(private val audits: AuditRepository, private val suspended: SuspendedRepository) {
    fun audit() = audits.findByIdOrNull(1L)

    fun suspended() = suspended.findByIdOrNull(1L)
}
