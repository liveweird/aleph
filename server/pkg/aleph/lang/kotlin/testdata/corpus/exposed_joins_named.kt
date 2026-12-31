package shop.data.named

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.core.Table

object Owners : UIntIdTable("owners") {
    val login = varchar("login", 80)
}

// No package of Exposed is imported whole, so the names lead nowhere. They are what the object takes
// over from its supertype.
object Pets : UIntIdTable("pets") {
    val ownerId = reference("owner_id", Owners)
    val keeperId = optReference("keeper_id", Owners).nullable()
    val login = varchar("login", 80).references(Owners.login)

    // Another receiver may stand between: in what is run on a value, and in a function.
    val lent = run { reference("CANARY_lent", Owners) }

    fun more() = reference("CANARY_more", Owners)
}

// What the object declares itself comes first.
object Toys : UIntIdTable("toys") {
    val owner = reference("CANARY_own", Owners)

    fun reference(name: String, to: Any) = to
}

// No table object is around.
class Shelf {
    val owner = reference("CANARY_shelf", Owners)
}

// A class for table objects, whose columns are those of each.
abstract class Kept(name: String) : Table(name) {
    val owner = reference("CANARY_kept", Owners)
}
