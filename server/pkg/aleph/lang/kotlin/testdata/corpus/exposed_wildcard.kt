package shop.data.all

import org.jetbrains.exposed.v1.core.*
import org.jetbrains.exposed.v1.core.dao.id.*

object Audit : Table("audit")

object Stock : IntIdTable("stock")
