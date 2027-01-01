package shop.web

import io.ktor.http.*
import io.ktor.resources.*
import io.ktor.resources.Resource
import io.ktor.server.application.*
import io.ktor.server.auth.*
import io.ktor.server.request.*
import io.ktor.server.resources.*
import io.ktor.server.response.*
import io.ktor.server.routing.*

@Resource("/users")
class Users

// Of the eight packages only two declare these verbs: the shape says which is meant.
fun Application.stars() {
    routing {
        get<Users> { }
        delete<Users> { }
        get("/plain") { }
        written()
    }
}

// Before a written receiver the platform names a verb by that type alone.
fun Route.written() {
    this.get<Users> { }
    this.get("/dotted") { }
}
