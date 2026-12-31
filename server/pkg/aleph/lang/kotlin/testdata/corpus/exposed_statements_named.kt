package shop.data.statements.named

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.upsert
import shop.data.statements.Accounts
import shop.data.statements.Nameless

object Carts : UIntIdTable("statement_carts")

abstract class Audit(name: String) : UIntIdTable(name) {
    fun insert(entry: String) = entry
}

object Trail : Audit("statement_trail")

// A function of the program of a name that Exposed has too.
fun UIntIdTable.batchInsert(entry: Int) = entry

class Till {
    fun load() {
        Carts.selectAll()
        Accounts.selectAll()
    }

    fun save() {
        Carts.insert { }
        Carts.upsert { }
    }

    fun queried() {
        Carts.joinQuery(on = { true }, joinPart = { Accounts.selectAll() }).selectAll()
    }

    fun own() {
        Trail.insert("CANARY_entry")
        Carts.batchInsert(1)
    }

    fun unimported() {
        Carts.deleteAll()
    }

    fun lost() {
        Nameless.selectAll()
    }
}
