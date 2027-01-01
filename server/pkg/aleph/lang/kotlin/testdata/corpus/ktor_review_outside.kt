package shop.web

import io.ktor.server.engine.embeddedServer
import io.ktor.server.netty.Netty
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.routing

// A route that stands in no function is not made, and is counted.
val userRoutes: Route.() -> Unit = { get("/users") { } }

class Held(route: Route) {
    init {
        with(route) { get("/held") { } }
    }
}

val server = embeddedServer(Netty) { routing { get("/top") { } } }
