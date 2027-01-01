package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.RoutingContext
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

// A function of the program that has the name of a verb takes more than Ktor's does.
fun Route.get(path: String, role: Role, body: suspend RoutingContext.() -> Unit) {
    route("/secured") { get(path, body) }
}

fun Application.own(a: String, b: String) {
    routing {
        get("/x", Role.Admin) { }
        delete("/z", a, b)
    }
}
