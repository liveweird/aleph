package shop.data

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable

object Users : UIntIdTable("users") {
    val name = varchar("name", 50)
}

object Orders : UIntIdTable("orders") {
    val buyer = reference("buyer_id", Users)
}

object Archive : UIntIdTable("archive")
