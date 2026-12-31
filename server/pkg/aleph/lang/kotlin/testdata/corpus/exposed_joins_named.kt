package shop.data.named

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.core.Table
import org.forms.Form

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

    val Form.lender get() = reference("CANARY_form", Owners)

    // A value that is a function has a receiver of its own, which the written type names.
    val later: Form.() -> Unit = { reference("CANARY_later", Owners) }

    // The places say nothing of arguments that are passed by name.
    val swapped = reference(foreign = Owners, name = Owners.login)
}

// Below a class of the program, which is below a type of Exposed.
object Collars : Kept("collars") {
    val petId = reference("pet_id", Pets)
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
