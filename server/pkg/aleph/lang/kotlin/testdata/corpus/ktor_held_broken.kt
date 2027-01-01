package shop.held

import io.ktor.server.application.Application
import io.ktor.server.routing.route
import io.ktor.server.routing.routing

fun Application.broken() {
    routing { route("/broken") { users() } }
}

fun oops( {
