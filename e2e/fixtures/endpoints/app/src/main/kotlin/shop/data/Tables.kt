package shop.data

import org.jetbrains.exposed.v1.core.dao.id.UIntIdTable

object Users : UIntIdTable("users") {
    val name = varchar("name", 50)
}

object Visits : UIntIdTable("visits") {
    val page = varchar("page", 50)
}

object Orders : UIntIdTable("orders")

object Archive : UIntIdTable("archive")

// No endpoint comes to this one.
object Carts : UIntIdTable("carts")
