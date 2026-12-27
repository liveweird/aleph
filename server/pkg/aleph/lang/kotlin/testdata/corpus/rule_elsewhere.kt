package shop.elsewhere

import io.ktor.server.routing.*
import org.jetbrains.exposed.v1.core.dao.id.IntIdTable
import org.jetbrains.exposed.v1.datetime.datetime
import org.koin.ktor.ext.inject

class Repo {
    fun datetime(name: String) {}
    fun inject() {}
    fun other() {}

    fun build() {
        val t = object : IntIdTable("x") {
            val at = datetime("at")

            fun check() {
                other()
            }
        }
    }

    fun Route.mount() {
        get {
            inject()
            other()
        }
    }
}
