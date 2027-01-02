package shop.data

import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.selectAll

object UserStore {
    fun count(): Long = Users.selectAll().count()

    fun add(name: String) {
        Users.insert { it[Users.name] = name }
    }
}

object VisitLog {
    fun note(page: String) {
        Visits.insert { it[Visits.page] = page }
    }
}
