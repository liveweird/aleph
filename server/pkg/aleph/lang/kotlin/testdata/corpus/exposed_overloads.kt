package shop.data.overloads

import org.jetbrains.exposed.v1.core.Table

object Owners : Table("overload_owners")

object Lines : Table("overload_lines") {
    val owner = reference("owner_id", Owners)
}

// Two of one name, which the arguments do not tell apart: one of them is meant, and neither is
// Exposed's.
abstract class Own(name: String) : Table(name) {
    fun reference(column: String, to: Any) = to

    fun reference(column: String, to: Table) = to

    val kept = reference("CANARY_overload", Owners)
}
