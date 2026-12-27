package shop.wildly

import com.acme.audit.*
import io.ktor.server.routing.*
import org.jetbrains.exposed.v1.core.*
import org.jetbrains.exposed.v1.datetime.*

fun note() {}

class Repo {
    fun audit() {}
    fun date(name: String) {}

    fun make() {
        val t = object : Table("e") {
            val on = date("on")
        }
    }

    fun Route.mount() {
        get {
            audit()
            note()
        }
        audit()
    }
}
