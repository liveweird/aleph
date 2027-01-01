package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.*

fun Application.integration() {
    routing {
        route("/integration/{path...}") {
            handle { }
        }
        get("/direct") { }
    }
}
