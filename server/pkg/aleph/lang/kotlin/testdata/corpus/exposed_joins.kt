package shop.data.joins

import org.jetbrains.exposed.v1.core.*
import org.jetbrains.exposed.v1.core.dao.id.IdTable
import org.jetbrains.exposed.v1.core.dao.id.IntIdTable
import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.forms.Form
import shop.data.base.EventLogTable

private const val SHARED = "CANARY_join_name"

object Users : UIntIdTable("users") {
    val login = varchar("login", 80)
}

object Sessions : UIntIdTable("sessions") {
    val userId = reference("user_id", Users)
    val ownerId = optReference("owner_id", Users, onDelete = ReferenceOption.CASCADE)
    val userLogin = reference("user_login", Users.login)
    val userNumber = reference("CANARY_column", Users.id).nullable()
    val parent = reference("parent_id", Sessions).nullable()
}

class Schema {
    object Areas : IntIdTable("areas")

    object Places : IntIdTable("places") {
        val area = reference("area_id", Schema.Areas)
    }
}

// An object whose name is not read has no table to lead to.
object Unnamed : IntIdTable(SHARED)

object Dangling : IntIdTable("dangling") {
    val lost = reference("lost_id", Unnamed)
    val gone = reference("gone_id", Unnamed.id)
}

// What joins nothing: a parameter is no table, an alias is not followed, a column that a class of the
// program declares may hold a table of its own, and a function of the program is none of Exposed's.
// Before `references` stands a column whose type is not known, so that one is only likely.
abstract class Owned(name: String, owners: IdTable<Int>) : IntIdTable(name) {
    val owner = reference("owner_id", owners)
}

object Audit : EventLogTable("audit", "actor_id", Users)

object Aliased : IntIdTable("aliased") {
    val other = reference("other_id", Users.alias("CANARY_alias"))
    val actor = reference("actor_id", Audit.ownerId)
    val login = varchar("login", 80).references(Users.login)
}

// The import would do, but what the receiver has of the name comes first.
fun Form.author() = reference("CANARY_author", Users)

class Graph {
    fun reference(name: String, to: Any) = to

    val drawn = reference("CANARY_edge", Users)
}
