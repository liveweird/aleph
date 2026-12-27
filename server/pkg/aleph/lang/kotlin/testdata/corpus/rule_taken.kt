package shop.taken

import java.util.UUID
import org.jetbrains.exposed.v1.core.Table

object Users : Table() {
    val name = 1
}

class User(val n: String)

fun interface Set {
    fun apply()
}

fun Users.takesVararg(vararg rows: User) {}
fun Users.takesIterable(rows: Iterable<User>) {}
fun Users.takesSequence(rows: Sequence<User>) {}
fun Users.takesArray(rows: Array<User>) {}
fun Users.takesId(id: UUID) {}
fun <T : User> Users.takesBound(row: T) {}
fun <T> Users.takesLateBound(row: T) where T : Iterable<User> {}
fun <T : Any> Users.takesAny(row: T) {}
fun Users.takesSet(set: Set) {}

fun use() {
    Users.takesVararg { }
    Users.takesIterable { }
    Users.takesSequence { }
    Users.takesArray { }
    Users.takesId { }
    Users.takesBound { }
    Users.takesLateBound { }
    Users.takesAny { }
    Users.takesSet { }
}
