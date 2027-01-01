package demo

import jakarta.persistence.EntityManager
import org.springframework.data.jpa.repository.Query

// Constants of the file that a call or an annotation names, and what is no constant.
const val TOP = "select top"
private val INDENTED = """
    select *
    from indented
    """.trimIndent()
val MARGINED = """
    |select margined
    """.trimMargin()
const val UNUSED = "CANARY-unused"
const val TABLE = "orders"

object Sql {
    const val ALL = "select nested"
    val COLUMNS = "id, name"
    const val SUM = "select " + PART + " from " + (TABLE)
    const val PART = "part"
}

class Constants(val em: EntityManager) {
    private val own = "select own"

    fun bare() {
        em.createQuery(TOP)
        em.createQuery((TOP))
        em.createNativeQuery(INDENTED)
        em.createQuery(MARGINED)
    }

    fun joined() {
        em.createQuery("select " + Sql.COLUMNS + " from t")
        em.createQuery(Sql.SUM)
    }

    fun qualified() {
        em.createQuery(this.own)
        em.createQuery(Sql.ALL)
        em.createQuery(FROM_COMPANION)
        em.createQuery(Constants.IN_COMPANION)
    }

    fun declared() {
        val q = "select * from " + TABLE
        em.createQuery(q)
    }

    companion object {
        const val FROM_COMPANION = "select companion"
        const val IN_COMPANION = "select in companion"
    }
}

interface Queries {
    @Query(FIND)
    fun find(): Any

    @Query(value = Queries.VALUE, nativeQuery = true)
    fun value(): Any

    @Query("select head" + TAIL)
    fun tail(): Any

    companion object {
        const val FIND = "select find"
        const val VALUE = "select value"
        const val TAIL = " where x"
    }
}

object Chain {
    const val FIFTH = "5"
    const val FOURTH = "4 " + FIFTH
    const val THIRD = "3 " + FOURTH
    const val SECOND = "2 " + THIRD
    const val FIRST = "1 " + SECOND

    fun run(em: EntityManager) {
        em.createQuery(FIRST)
    }
}

class Unfixed(val em: EntityManager) : Base() {
    var changing = "CANARY-changing"
    val computed: String get() = "CANARY-getter"
    val accessed = "CANARY-accessed"
        get() = field + "x"
    val delegated by lazy { "CANARY-lazy" }
    open val opened = "CANARY-open"
    override val overridden = "CANARY-override"
    lateinit var late: String
    val String.extended = "CANARY-extension"
    val template = "CANARY $TOP"
    val formatted = "CANARY %d".format(1)
    val numbered = "CANARY" + 1
    val twice = "CANARY-first"
    val twice = "CANARY-second"
    val nothing = null

    fun run() {
        em.createQuery(changing)
        em.createQuery(computed)
        em.createQuery(accessed)
        em.createQuery(delegated)
        em.createQuery(opened)
        em.createQuery(overridden)
        em.createQuery(late)
        em.createQuery(extended)
        em.createQuery(template)
        em.createQuery(formatted)
        em.createQuery(numbered)
        em.createQuery(twice)
        em.createQuery(nothing)
        em.createQuery(elsewhere)
        em.createQuery(TOP.trimIndent())
    }
}

const val HIDDEN = "CANARY-hidden"

class Shadowed(val em: EntityManager) {
    fun local() {
        val HIDDEN = "select local"
        em.createQuery(HIDDEN)
    }

    fun parameter(HIDDEN: String) {
        em.createQuery(HIDDEN)
        em.createQuery("select " + HIDDEN)
    }

    fun lambda(list: List<String>) {
        list.forEach { HIDDEN -> em.createQuery(HIDDEN) }
    }

    fun computed() {
        val HIDDEN = compute()
        em.createQuery(HIDDEN)
    }
}
