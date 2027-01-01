package shop.panache.names

import io.quarkus.hibernate.orm.panache.kotlin.PanacheCompanion
import io.quarkus.hibernate.orm.panache.kotlin.PanacheEntity

fun helper() = 0

fun count() = 1

class Listed : PanacheEntity() {
    companion object : PanacheCompanion<Listed> {
        fun run() {
            helper()
            count()
        }
    }

    fun run() {
        helper()
        persist()
        unknown()
    }
}
