package shop.data

import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.selectAll

object UserStore {
    fun count(): Long = Users.selectAll().count()

    fun add(name: String) {
        Users.insert { it[Users.name] = name }
    }

    fun seed() {
        if (Users.selectAll().empty()) {
            Users.insert { it[name] = "first" }
        }
    }
}
