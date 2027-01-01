package shop.cycle

import io.ktor.server.application.Application
import io.ktor.server.routing.Route
import io.ktor.server.routing.get
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.cycle() {
    routing { route("/r") { ping() } }
}

fun Route.ping() {
    get("/ping") { }
    pong()
}

fun Route.pong() {
    get("/pong") { }
    ping()
}
