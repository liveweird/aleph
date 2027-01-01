package shop.queries.use

import jakarta.persistence.EntityManager
import java.sql.Connection
import org.springframework.data.jpa.repository.Query
import shop.queries.other.Elsewhere

private const val STAGING = "staging_orders"
private val CELLS = """
    select * from orders where note = 'CANARY-in-constant'
    """.trimIndent()
private val BOXED = "select * from orders join " + LINES
private const val LINES = "order_lines l on l.order_id = orders.id"
private val EARLY = "select * from " + LATE
private val LATE = "orders"
private const val held = "select * from wrong"

object ConstantTexts {
    const val UPSERT = "insert into stock (id) values (?)"
}

class KotlinQueries(val em: EntityManager) {
    fun block() {
        em.createNativeQuery(CELLS)
    }

    fun boxed() {
        em.createNativeQuery(BOXED)
    }

    fun truncate() {
        em.createNativeQuery("truncate table " + STAGING)
    }

    fun prepare(connection: Connection) {
        connection.prepareStatement(ConstantTexts.UPSERT)
    }

    fun own() {
        em.createNativeQuery(ANIMALS)
    }

    // The compiler gives `EARLY` its value before that of `LATE`.
    fun early() {
        em.createNativeQuery(EARLY)
    }

    fun remote() {
        em.createNativeQuery(Elsewhere.REMOTE)
    }

    companion object {
        const val ANIMALS = "select * from animals"
    }
}

interface KotlinConstantRepository {
    @Query(FIND)
    fun find(): Any

    companion object {
        const val FIND = "select o from Order o"
    }
}

// A member of a receiver comes before a name of the file.
class KotlinHeir : Elsewhere() {
    fun inherited(em: EntityManager) {
        em.createNativeQuery(held)
    }
}

fun Elsewhere.extended(em: EntityManager) {
    em.createNativeQuery(held)
}

fun applied(em: EntityManager) {
    Elsewhere().apply { em.createNativeQuery(held) }
}
