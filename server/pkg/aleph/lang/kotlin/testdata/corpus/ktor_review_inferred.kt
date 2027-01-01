package shop.web

import io.ktor.server.application.Application
import io.ktor.server.resources.get
import io.ktor.server.routing.*

fun Application.inferred() {
    routing {
        route("/v2") { get { users: Users -> } }
        route("/v3") { get { } }
    }
}
