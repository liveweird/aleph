package shop.data.statements

import org.jetbrains.exposed.v1.core.*
import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.r2dbc.*

private const val HIDDEN = "CANARY_table_name"

object Accounts : UIntIdTable("statement_accounts") {
    val name = varchar("name", 80)
}

object Orders : UIntIdTable("statement_orders") {
    val account = uinteger("account")
}

object Lines : UIntIdTable("statement_lines")

// Its name is not read, so it has no table.
object Nameless : UIntIdTable(HIDDEN)

abstract class LogTable(name: String) : UIntIdTable(name) {
    fun replace(entry: String) = entry
}

object Log : LogTable("statement_log")

fun UIntIdTable.upsert(entry: String) = entry

// The package of the statements is imported whole, so the names of the functions are not linked to them.
class Store {
    fun read() {
        Accounts.selectAll().where { Accounts.name eq "CANARY_where" }
        Log.selectAll()
    }

    fun write() {
        Accounts.insert { it[name] = "CANARY_inserted" }
        Accounts.update({ Accounts.name eq "CANARY_old" }) { it[name] = "CANARY_new" }
        Orders.deleteWhere { account eq 1u }
    }

    fun chained() {
        (Orders innerJoin Lines).selectAll()
        Orders.innerJoin(Lines).leftJoin(Accounts).select(Accounts.name).where { Accounts.name eq "CANARY_chain" }
    }

    fun changed() {
        Orders.join(Lines, JoinType.INNER, additionalConstraint = { Orders.id eq Lines.id }).update { }
    }

    fun removed() {
        Orders.innerJoin(Lines).delete(Lines) { Orders.account eq 1u }
    }

    fun nested() {
        fun inner() = Lines.selectAll()
        listOf(1).forEach { Lines.deleteAll() }
    }

    fun held() {
        val table = Accounts
        table.selectAll()
        val joined = Orders innerJoin Lines
        joined.update { }
    }

    // What is not followed: a parameter, an alias, a receiver that is not written, a function of the
    // program, and an object without a table where the name of the function is not linked.
    fun passed(table: UIntIdTable) = table.selectAll()

    fun aliased() {
        val other = Accounts.alias("CANARY_alias")
        other.selectAll()
        other.innerJoin(Orders).selectAll()
    }

    fun implicit() {
        with(Accounts) { selectAll() }
    }

    fun own() {
        Log.replace("CANARY_own")
        Lines.upsert("CANARY_extension")
    }

    fun nameless() {
        Nameless.selectAll()
    }
}
