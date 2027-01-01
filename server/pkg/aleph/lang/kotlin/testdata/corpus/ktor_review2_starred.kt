package shop.web

import io.ktor.http.*
import io.ktor.resources.*
import io.ktor.server.application.*
import io.ktor.server.resources.*
import io.ktor.server.response.*
import io.ktor.server.routing.*

// Nothing is imported by name: the annotation, the verbs and the classes are still all certain.
@Resource("/accounts")
class Accounts {
    @Resource("{id}")
    class Id(val parent: Accounts = Accounts(), val id: Long)
}

fun Application.starred() {
    routing {
        get<Accounts> { }
        delete<Accounts.Id> { }
        get("/p") { }
    }
}
