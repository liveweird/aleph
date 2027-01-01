package shop.web

import io.ktor.server.application.Application
import io.ktor.server.routing.*

// No typed routes are imported, so what the class says is not read.
fun Application.unimported() {
    routing {
        get<Users> { }
        route("/v3") {
            delete<Users> { }
        }
    }
}
