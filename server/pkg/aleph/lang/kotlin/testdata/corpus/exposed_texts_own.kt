package shop.data.texts.own

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.jdbc.transactions.*

object Rooms : UIntIdTable("text_rooms")

// It goes before what a star import brings.
fun transaction(block: Client.() -> Unit) = block

fun own() {
    transaction { exec("DELETE FROM text_rooms") }
}

fun starred() {
    inTopLevelTransaction { exec("DELETE FROM text_rooms") }
}
