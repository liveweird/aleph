package shop.data.texts.other

import com.other.transaction
import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable
import org.jetbrains.exposed.v1.jdbc.transactions.*

object Halls : UIntIdTable("text_halls")

fun other() {
    transaction { exec("DELETE FROM text_halls") }
}
