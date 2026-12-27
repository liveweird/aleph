package shop.unsure

import com.acme.dsl.*

object Users
class User

fun Users.takesList(rows: List<User>) {}
fun Users.takesArray(rows: Array<User>) {}

fun use() {
    Users.takesList { }
    Users.takesArray { }
}
